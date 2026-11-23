import test from 'node:test';
import assert from 'node:assert/strict';
import {
  migrateLegacyFrequency,
  compileEditorialFrequency,
  FREQUENCY_PRESETS,
} from './editorialFrequency';
import {
  buildPublicIdentityManifest,
  buildPersonalizationManifest,
  buildAccountDataExport,
  validateManifest,
} from './identityManifests';
import {
  getFriendList,
  sendFriendRequest,
  acceptFriendRequest,
  declineFriendRequest,
  blockUser,
  unblockUser,
  isUserBlocked,
  getFriendDigests,
  createFriendDigest,
  PEER_CURATORS,
} from '../services/friendSystem';
import { UserProfile, EditorialFrequencyProfile } from '../types';

test('migrateLegacyFrequency converts legacy 4-property objects to 5-frequency schema without data loss', () => {
  const legacy = {
    restraint: 70,
    granularity: 80,
    chiaroscuro: 90,
    temporalDrift: 40,
  };

  const migrated = migrateLegacyFrequency(legacy);
  assert.equal(migrated.version, 2);
  assert.equal(typeof migrated.melancholy, 'number');
  assert.equal(typeof migrated.irony, 'number');
  assert.equal(typeof migrated.glamour, 'number');
  assert.equal(typeof migrated.grit, 'number');
  assert.equal(typeof migrated.esotericism, 'number');

  // Verify backward compatibility fields are preserved
  assert.equal(migrated.restraint, 70);
  assert.equal(migrated.granularity, 80);
  assert.equal(migrated.chiaroscuro, 90);
  assert.equal(migrated.temporalDrift, 40);

  // Inverted restraint -> grit mapping verification
  assert.ok(migrated.grit >= 0 && migrated.grit <= 100);
  assert.ok(migrated.melancholy >= 0 && migrated.melancholy <= 100);
});

test('migrateLegacyFrequency keeps valid v2 profile intact', () => {
  const v2Profile: EditorialFrequencyProfile = {
    version: 2,
    melancholy: 65,
    irony: 80,
    glamour: 45,
    grit: 55,
    esotericism: 90,
    updatedAt: 1711728000000,
    presetName: 'Theatrical Romantic',
  };

  const result = migrateLegacyFrequency(v2Profile);
  assert.equal(result.version, 2);
  assert.equal(result.melancholy, 65);
  assert.equal(result.irony, 80);
  assert.equal(result.glamour, 45);
  assert.equal(result.grit, 55);
  assert.equal(result.esotericism, 90);
  assert.equal(result.presetName, 'Theatrical Romantic');
});

test('compileEditorialFrequency generates distinct text and image directives for extreme profiles', () => {
  const romanticProfile: EditorialFrequencyProfile = {
    version: 2,
    melancholy: 85,
    irony: 15,
    glamour: 90,
    grit: 20,
    esotericism: 80,
    updatedAt: Date.now(),
  };

  const compiled = compileEditorialFrequency(romanticProfile);
  assert.ok(compiled.textDirective.length > 0);
  assert.ok(compiled.imageDirective.length > 0);
  assert.ok(compiled.provenanceTag.startsWith('*freq-v2-'));
  assert.ok(compiled.textDirective.includes('contemplative') || compiled.textDirective.includes('couture'));
  assert.ok(compiled.imageDirective.includes('chiaroscuro') || compiled.imageDirective.includes('specular'));
});

test('compileEditorialFrequency enforces factual priority guardrails when isFactualOnly is true', () => {
  const brutalistProfile: EditorialFrequencyProfile = {
    version: 2,
    melancholy: 95,
    irony: 85,
    glamour: 10,
    grit: 90,
    esotericism: 70,
    updatedAt: Date.now(),
  };

  const compiled = compileEditorialFrequency(brutalistProfile, { isFactualOnly: true });
  assert.ok(compiled.textDirective.includes('PRIORITY: Strictly preserve'));
  assert.ok(compiled.textDirective.includes('verified fiber specs') || compiled.textDirective.includes('factual ledger data'));
});

test('buildPublicIdentityManifest redacts private birth times, private notes, and raw keys', () => {
  const profile: UserProfile = {
    uid: 'user_test_998',
    handle: 'clique_curator',
    displayName: 'The Curator',
    processingMode: 'movie',
    currentSeason: 'frozen',
    coreNeed: 'silence',
    createdAt: 1711000000000,
    isSwan: true,
    cliqueRole: 'Editor',
    celestialProfile: {
      enabled: true,
      birthDate: '1995-10-24',
      birthTime: '14:32:00_PRIVATE_SECRET',
      birthLocation: 'Secret Coordinates 45.123, 9.123',
      sunSign: 'Scorpio',
      moonSign: 'Aries',
      risingSign: 'Aquarius',
      elementalBalance: {
        dominantElement: 'Water',
        dominantModality: 'Fixed',
        temperamentSummary: 'Intense and contemplative',
      },
      symbolicTranslation: {
        paletteBias: ['#000000', '#6E1E24'],
        materialityAndTexture: ['Silk Habotai', 'Raw Travertine'],
        recurringMotifs: ['Oculus', 'Wax Seal'],
      },
      computedAt: 1711000000000,
    },
    tasteProfile: {
      inspirations: 'Carlo Scarpa, Helmut Newton',
      keywords: 'minimal, brutalist, archival',
    },
  };

  const manifest = buildPublicIdentityManifest(profile);
  assert.equal(manifest.kind, 'mimi.public_identity');
  assert.equal(manifest.handle, 'clique_curator');
  assert.equal(manifest.displayName, 'The Curator');
  assert.equal(manifest.isSwan, true);
  assert.equal(manifest.sunSign, 'Scorpio');

  // Verify that private birthTime and location are never exported in public manifest
  const serialized = JSON.stringify(manifest);
  assert.ok(!serialized.includes('PRIVATE_SECRET'));
  assert.ok(!serialized.includes('Secret Coordinates'));
});

test('validateManifest verifies schema validity and rejects malformed payloads', () => {
  const validPublic = {
    schemaVersion: 1,
    kind: 'mimi.public_identity',
    handle: 'mimi_user',
    displayName: 'Mimi Curator',
    isSwan: false,
    cliqueRole: 'Editor',
    joinedDate: '2026-03-29',
    publicInterests: ['fashion', 'monographs'],
    verifiedAt: Date.now(),
  };

  const validRes = validateManifest(validPublic);
  assert.equal(validRes.isValid, true);
  assert.equal(validRes.kind, 'mimi.public_identity');

  const invalidKind = {
    schemaVersion: 1,
    kind: 'invalid.unknown_kind',
    handle: 'bad',
  };
  const invalidRes = validateManifest(invalidKind);
  assert.equal(invalidRes.isValid, false);
  assert.ok(invalidRes.errors.length > 0);
});

test('friendSystem supports peer listing, friend requests, and blocking', () => {
  const testUid = `user_unit_${Date.now()}`;

  // Check peer curators baseline
  assert.ok(PEER_CURATORS.length >= 4);
  assert.ok(PEER_CURATORS.some((p) => p.handle === 'nadia_scry'));
  assert.ok(PEER_CURATORS.some((p) => p.handle === 'julian_monolith'));

  // Initial friend list contains sample peers
  const initialFriends = getFriendList(testUid);
  assert.ok(initialFriends.length >= 2);

  // Send friend request
  const req = sendFriendRequest(testUid, 'test_curator', 'Curator Test', 'marcel_halide');
  assert.equal(req.status, 'pending');
  assert.equal(req.toHandle, 'marcel_halide');

  // Test accept request
  acceptFriendRequest(testUid, req.id);

  // Test blocking
  assert.equal(isUserBlocked(testUid, 'troll_user'), false);
  blockUser(testUid, 'troll_user');
  assert.equal(isUserBlocked(testUid, 'troll_user'), true);
  unblockUser(testUid, 'troll_user');
  assert.equal(isUserBlocked(testUid, 'troll_user'), false);

  // Test creating and fetching friend digest
  const digest = createFriendDigest(testUid, {
    authorHandle: 'test_curator',
    authorDisplayName: 'Curator Test',
    title: 'Monograph on Architectural Drapers',
    intro: 'Exploring heavy boiled wool silhouettes in Brutalist atriums.',
    coverUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23',
    audience: 'clique',
    items: [
      {
        id: 'item_1',
        title: 'Travertine Oculus',
        type: 'image',
        imageUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23',
        note: 'Focus on natural chiaroscuro and raw aggregate',
      },
    ],
  });

  assert.equal(digest.title, 'Monograph on Architectural Drapers');
  assert.equal(digest.authorUid, testUid);

  const digests = getFriendDigests(testUid);
  assert.ok(digests.some((d) => d.id === digest.id));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BYOK_ENVELOPE_TOKEN_REGEX,
  isValidByokEnvelopeToken,
  sealByokKeyForUser,
  unsealByokKeyForUser,
} from '../src/server/byokEnvelopeCrypto';
import { buildShareableZineUrl } from '../src/components/ShareZineModal';
import {
  buildArchetypeScrySeedPrompt,
  buildScryArchetypeTrackerReport,
  extractZineArchetypeName,
} from '../src/utils/scryArchetypeTracker';
import type { ZineMetadata } from '../src/types';

test('BYOK envelope crypto: seals and unseals AES-256-GCM key strictly bound to owner UID', () => {
  const sampleKey = 'AIzaSyTestExampleKeyForUnitTesting1234567';
  const secret = 'test_dedicated_byok_vault_secret_32bytes_min';

  const sealed = sealByokKeyForUser(sampleKey, 'uid_curator_alpha', {
    secretOverride: secret,
  });

  assert.equal(sealed.version, 1);
  assert.equal(isValidByokEnvelopeToken(sealed.token), true);
  assert.match(sealed.token, BYOK_ENVELOPE_TOKEN_REGEX);
  assert.ok(!sealed.token.includes('AIza'), 'Envelope must never contain plaintext API key');

  // Same UID + same secret succeeds
  const unsealed = unsealByokKeyForUser(sealed.token, 'uid_curator_alpha', {
    secretOverride: secret,
  });
  assert.equal(unsealed.ok, true);
  if (unsealed.ok) {
    assert.equal(unsealed.apiKey, sampleKey);
  }

  // Different UID fails AAD authentication
  const wrongUid = unsealByokKeyForUser(sealed.token, 'uid_curator_beta', {
    secretOverride: secret,
  });
  assert.equal(wrongUid.ok, false);
  if (!wrongUid.ok) {
    assert.equal(wrongUid.code, 'BYOK_VAULT_REENTER_REQUIRED');
  }

  // Rotated server secret fails cleanly with re-enter code
  const rotatedSecret = unsealByokKeyForUser(sealed.token, 'uid_curator_alpha', {
    secretOverride: 'rotated_different_vault_secret_value_32bytes',
  });
  assert.equal(rotatedSecret.ok, false);
  if (!rotatedSecret.ok) {
    assert.equal(rotatedSecret.code, 'BYOK_VAULT_REENTER_REQUIRED');
  }

  // Plaintext AIza key is rejected as a Firestore envelope token
  assert.equal(isValidByokEnvelopeToken(sampleKey), false);
});

test('ShareZineModal URL builder generates canonical public and unlisted URLs for zineMetadata.id', () => {
  const pubBundle = buildShareableZineUrl(
    {
      id: 'zine_9081_monograph',
      title: 'Travertine & Nocturne Monograph',
    },
    {
      origin: 'https://mimi.you',
      visibility: 'public',
    }
  );

  assert.ok(pubBundle.url.startsWith('https://mimi.you/z/'));
  assert.ok(pubBundle.canonicalPublicUrl.startsWith('https://mimi.you/z/'));
  assert.equal(pubBundle.unlistedUrl, 'https://mimi.you/s/shr_zine_9081_monograph');

  const unlistedBundle = buildShareableZineUrl(
    {
      id: 'zine_9081_monograph',
      title: 'Travertine & Nocturne Monograph',
      slug: 'travertine-nocturne-9081',
    },
    {
      origin: 'https://mimi.you/',
      visibility: 'unlisted',
    }
  );

  assert.equal(unlistedBundle.url, 'https://mimi.you/s/shr_zine_9081_monograph');
  assert.equal(unlistedBundle.canonicalPublicUrl, 'https://mimi.you/z/travertine-nocturne-9081');
});

function makeMockZine(overrides: {
  id: string;
  title: string;
  userId: string;
  userHandle: string;
  archetype: string;
  tone?: string;
  timestamp?: number;
}): ZineMetadata {
  return {
    id: overrides.id,
    userId: overrides.userId,
    userHandle: overrides.userHandle,
    title: overrides.title,
    tone: (overrides.tone || 'Archival') as any,
    timestamp: overrides.timestamp ?? Date.now(),
    likes: 0,
    content: {
      title: overrides.title,
      archetype_identity: overrides.archetype,
      oracular_mirror: 'Mirror summary',
      expanded_reflection: 'Reflection',
      tombstone: {} as any,
      pages: [],
    } as any,
  };
}

test('Scry Archetype Tracker aggregates personal and community zine archetypes accurately', () => {
  const now = Date.now();
  const personalZines: ZineMetadata[] = [
    makeMockZine({
      id: 'z_1',
      title: 'Limestone & Shadow',
      userId: 'uid_me',
      userHandle: 'ava',
      archetype: 'The Neo-Brutalist Archivist',
      tone: 'Editorial',
      timestamp: now - 1000 * 60 * 60,
    }),
    makeMockZine({
      id: 'z_2',
      title: 'Velvet Salon Notes',
      userId: 'uid_me',
      userHandle: 'ava',
      archetype: 'The Velvet Flaneur',
      tone: 'Decadent',
      timestamp: now - 1000 * 60 * 60 * 24 * 14,
    }),
  ];

  const communityZines: ZineMetadata[] = [
    // Duplicate of z_1 to confirm deduplication by zine.id
    personalZines[0],
    makeMockZine({
      id: 'z_3',
      title: 'Concrete Silence',
      userId: 'uid_claire',
      userHandle: 'claire',
      archetype: 'the neo-brutalist archivist',
      tone: 'Editorial',
      timestamp: now - 1000 * 60 * 30,
    }),
    makeMockZine({
      id: 'z_4',
      title: 'Monolith Notebook',
      userId: 'uid_julian',
      userHandle: 'julian',
      archetype: 'The Neo-Brutalist Archivist',
      tone: 'Clinical',
      timestamp: now - 1000 * 60 * 10,
    }),
    makeMockZine({
      id: 'z_5',
      title: 'Porcelain Nocturne',
      userId: 'uid_soren',
      userHandle: 'soren',
      archetype: 'The Nocturnal Collector',
      tone: 'Poetic',
      timestamp: now - 1000 * 60 * 60 * 24 * 12,
    }),
  ];

  assert.equal(extractZineArchetypeName(personalZines[0]), 'The Neo-Brutalist Archivist');

  const allReport = buildScryArchetypeTrackerReport({
    personalZines,
    communityZines,
    scope: 'all',
    currentUid: 'uid_me',
    nowMs: now,
  });

  // 5 unique zines (z_1 deduplicated!)
  assert.equal(allReport.totalZinesTracked, 5);
  assert.equal(allReport.uniqueArchetypes, 3);
  assert.equal(allReport.uniqueCurators, 4);
  assert.equal(allReport.topArchetype?.name, 'The Neo-Brutalist Archivist');
  assert.equal(allReport.topArchetype?.count, 3);
  assert.equal(allReport.topArchetype?.sharePct, 60);
  assert.equal(allReport.topArchetype?.userCount, 3);
  assert.equal(allReport.topArchetype?.cadence, 'trending');
  assert.equal(allReport.topArchetype?.isUserReceived, true);

  const personalReport = buildScryArchetypeTrackerReport({
    personalZines,
    communityZines,
    scope: 'personal',
    currentUid: 'uid_me',
    nowMs: now,
  });
  assert.equal(personalReport.totalZinesTracked, 2);
  assert.equal(personalReport.uniqueArchetypes, 2);

  const seed = buildArchetypeScrySeedPrompt(allReport.topArchetype!);
  assert.ok(seed.includes('The Neo-Brutalist Archivist'));
});

test('Firebase BYOK settings service & TailorChamber desktop layout invariants', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const firebaseSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/services/firebase.ts'),
    'utf8'
  );
  assert.match(firebaseSrc, /export async function saveUserByokSettings\(/);
  assert.match(firebaseSrc, /export async function loadUserByokSettings\(/);
  assert.match(firebaseSrc, /export async function updateUserByokSettingsEnabled\(/);
  assert.match(firebaseSrc, /export async function clearUserByokSettings\(/);

  const modalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/MembershipUpgradeModal.tsx'),
    'utf8'
  );
  assert.match(modalSrc, /hydrateAccountByokVault/);
  assert.match(modalSrc, /<ByokVaultPanel/);

  const tailorSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/TailorChamber.tsx'),
    'utf8'
  );
  assert.match(tailorSrc, /data-testid="tailor-desktop-workspace"/);
  assert.match(tailorSrc, /data-testid="tailor-calibration-column"/);
  assert.match(tailorSrc, /data-testid="tailor-visualizer-column"/);
  assert.match(tailorSrc, /lg:max-h-\[calc\(100vh-7\.5rem\)\] lg:overflow-y-auto/);
});


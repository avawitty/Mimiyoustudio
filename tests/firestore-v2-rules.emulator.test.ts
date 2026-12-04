import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn, ChildProcess } from 'node:child_process';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  writeBatch,
  serverTimestamp,
  Timestamp,
  setLogLevel,
} from 'firebase/firestore';
import {
  createFirestoreRestClient,
  generateHighEntropyShareToken,
  hashShareTokenSha256,
} from '../src/services/firestoreV2AuthPoC';

const TEST_PROJECT_ID = 'mimiyou-v2-rules-test';
const SHA_SAMPLE = 'a'.repeat(64);

let emulatorProcess: ChildProcess | null = null;
let emulatorHost = '127.0.0.1';
let emulatorPort = 0;
let testEnv: RulesTestEnvironment;

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (addr && typeof addr === 'object') {
        const port = addr.port;
        srv.close(() => resolve(port));
      } else {
        srv.close(() => reject(new Error('Could not allocate free TCP port')));
      }
    });
    srv.on('error', reject);
  });
}

function findCachedFirestoreEmulatorJar(): string {
  const cacheDir = path.join(os.homedir(), '.cache', 'firebase', 'emulators');
  if (!fs.existsSync(cacheDir)) {
    throw new Error(`Firestore emulator cache directory not found at ${cacheDir}`);
  }
  const jars = fs
    .readdirSync(cacheDir)
    .filter((f) => f.startsWith('cloud-firestore-emulator-') && f.endsWith('.jar'))
    .sort()
    .reverse();
  if (jars.length === 0) {
    throw new Error(`No cloud-firestore-emulator-*.jar found in ${cacheDir}`);
  }
  return path.join(cacheDir, jars[0]);
}

async function waitForPortOpen(host: string, port: number, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const connected = await new Promise<boolean>((resolve) => {
      const sock = net.connect({ host, port });
      sock.once('connect', () => {
        sock.destroy();
        resolve(true);
      });
      sock.once('error', () => {
        sock.destroy();
        resolve(false);
      });
    });
    if (connected) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for Firestore Emulator on ${host}:${port}`);
}

function makeUnsecuredEmulatorJwt(
  uid: string,
  claims: { email?: string; email_verified?: boolean; admin?: boolean; role?: string } = {}
): string {
  const b64 = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj))
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  const header = b64({ alg: 'none', typ: 'JWT' });
  const now = Math.floor(Date.now() / 1000);
  const payload = b64({
    iss: `https://securetoken.google.com/${TEST_PROJECT_ID}`,
    aud: TEST_PROJECT_ID,
    sub: uid,
    user_id: uid,
    iat: now - 30,
    auth_time: now - 30,
    exp: now + 3600,
    email: claims.email ?? `${uid}@mimi.you`,
    email_verified: claims.email_verified ?? true,
    ...(claims.admin !== undefined ? { admin: claims.admin } : {}),
    ...(claims.role !== undefined ? { role: claims.role } : {}),
  });
  return `${header}.${payload}.`;
}

before(async () => {
  setLogLevel('silent');
  const existingHostEnv = process.env.FIRESTORE_EMULATOR_HOST;
  if (existingHostEnv) {
    const [h, p] = existingHostEnv.split(':');
    emulatorHost = h;
    emulatorPort = Number.parseInt(p, 10);
  } else {
    emulatorPort = await findFreePort();
    const jarPath = findCachedFirestoreEmulatorJar();
    let emulatorStderr = '';
    emulatorProcess = spawn(
      'java',
      ['-jar', jarPath, '--host', emulatorHost, '--port', String(emulatorPort)],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );
    emulatorProcess.stderr?.on('data', (chunk) => {
      emulatorStderr += chunk.toString();
    });
    emulatorProcess.once('exit', (code) => {
      if (code !== null && code !== 0 && code !== 143) {
        console.error('[Firestore Emulator exited early]', code, emulatorStderr);
      }
    });
    await waitForPortOpen(emulatorHost, emulatorPort, 25_000);
  }

  const rulesSource = fs.readFileSync(
    path.resolve(process.cwd(), 'DRAFT_firestore.rules'),
    'utf8'
  );

  testEnv = await initializeTestEnvironment({
    projectId: TEST_PROJECT_ID,
    firestore: {
      host: emulatorHost,
      port: emulatorPort,
      rules: rulesSource,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
  if (emulatorProcess) {
    emulatorProcess.kill('SIGTERM');
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        emulatorProcess?.kill('SIGKILL');
        resolve();
      }, 3000);
      emulatorProcess?.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
    emulatorProcess = null;
  }
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

function authedDb(
  uid: string,
  extraTokenClaims: Record<string, unknown> = { email_verified: true }
) {
  return testEnv
    .authenticatedContext(uid, {
      email: `${uid}@mimi.you`,
      email_verified: true,
      ...extraTokenClaims,
    })
    .firestore();
}

function unauthedDb() {
  return testEnv.unauthenticatedContext().firestore();
}

function makeValidZineV2Payload(zineId: string, ownerId: string, overrides: Record<string, unknown> = {}) {
  return {
    id: zineId,
    ownerId,
    authorHandle: 'atelier_curator',
    authorAvatarUrl: 'https://www.mimi.you/avatar.png',
    title: 'Limestone & Silence',
    subtitle: 'Architectural Notes on Restraint',
    tone: 'Chic',
    schemaVersion: 2,
    lifecycleState: 'composing',
    visibility: 'private',
    plateCount: 5,
    activeRevisionId: 'rev_0001',
    revisionNumber: 1,
    canonicalSlug: '',
    coverAssetId: '',
    coverImageUrl: 'https://www.mimi.you/cover.jpg',
    celestialAuthorized: false,
    editorialSummary: {
      oracularMirror: 'Silence holds the corridor.',
      archetypeIdentity: 'The Archivist',
      centralMetaphor: 'Cut stone against velocity.',
      conclusionThesis: 'Form endures where ornament recedes.',
    },
    celestial: { mode: 'omitted' },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeValidPlateV2Payload(
  zineId: string,
  plateId: string,
  ownerId: string,
  overrides: Record<string, unknown> = {}
) {
  const surfaceKind = (overrides.surfaceKind as string) || 'act_1';
  return {
    id: plateId,
    zineId,
    ownerId,
    surfaceKind,
    sequenceIndex: 0,
    layoutType: 'editorial-essay',
    headline: 'Act I — The Limestone Threshold',
    subhead: 'Material restraint against feed velocity',
    bodyCopy: 'In the quiet gallery of quarried stone, every surface refuses ornamentation.',
    imagePrompt: 'Minimalist limestone atrium in diffused morning light',
    mediaAssetId: 'asset_01',
    mediaUrl: 'https://firebasestorage.googleapis.com/v0/b/mimiyou.firebasestorage.app/o/img.jpg',
    groundingUrls: ['https://example.org/archival-source'],
    structuredPayload: {
      section: surfaceKind,
      caption: 'Figure 01',
      pullQuote: 'Architecture begins in restraint.',
    },
    celestial: { mode: 'omitted' },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeValidRevisionV2Payload(
  zineId: string,
  revisionId: string,
  ownerId: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    id: revisionId,
    zineId,
    ownerId,
    revisionNumber: 1,
    checkpointName: 'Initial Studio Proof',
    summaryNote: 'Locked 5 carousel plates and 4 editorial acts.',
    lifecycleState: 'proof',
    plateIds: ['plate_act_1', 'plate_carousel_1'],
    manifest: {
      title: 'Limestone & Silence',
      subtitle: 'Architectural Notes on Restraint',
      tone: 'Chic',
      activeSurfaces: ['cover', 'act_1', 'conclusion', 'carousel_plate'],
      proseDigest: '{"actCount":4,"carouselCount":5}',
      celestial: { mode: 'omitted' },
    },
    payloadSha256: SHA_SAMPLE,
    createdAt: serverTimestamp(),
    ...overrides,
  };
}

function makeValidReaderProjection(overrides: Record<string, unknown> = {}) {
  return {
    oracularMirror: 'Silence holds the corridor.',
    expandedReflection: 'Substantive architectural reflection free of personal telemetry.',
    conclusionThesis: 'Form endures where ornament recedes.',
    platesBodyJson: JSON.stringify([{ section: 'act_1', headline: 'Act I' }]),
    celestial: { mode: 'omitted' },
    ...overrides,
  };
}

function makeValidPublicationV2Payload(
  publicationId: string,
  zineId: string,
  slug: string,
  ownerId: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    id: publicationId,
    zineId,
    revisionId: 'rev_0001',
    ownerId,
    authorHandle: 'atelier_curator',
    slug,
    visibility: 'public',
    status: 'published',
    shareTokenHash: '',
    shareTokenVersion: 0,
    title: 'Limestone & Silence',
    subtitle: 'Architectural Notes on Restraint',
    tone: 'Chic',
    coverAssetId: '',
    coverImageUrl: 'https://www.mimi.you/cover.jpg',
    activeSurfaces: ['cover', 'act_1', 'conclusion', 'carousel_plate'],
    readerProjection: makeValidReaderProjection(),
    payloadSha256: SHA_SAMPLE,
    publishedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeValidPublicProjectionV2Payload(
  publicationId: string,
  zineId: string,
  slug: string,
  ownerId: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    id: publicationId,
    zineId,
    revisionId: 'rev_0001',
    ownerId,
    authorHandle: 'atelier_curator',
    slug,
    visibility: 'public',
    status: 'published',
    title: 'Limestone & Silence',
    subtitle: 'Architectural Notes on Restraint',
    tone: 'Chic',
    coverImageUrl: 'https://www.mimi.you/cover.jpg',
    activeSurfaces: ['cover', 'act_1', 'conclusion', 'carousel_plate'],
    readerProjection: makeValidReaderProjection(),
    payloadSha256: SHA_SAMPLE,
    publishedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeValidSlugIndexV2Payload(
  slug: string,
  publicationId: string,
  zineId: string,
  ownerId: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    slug,
    publicationId,
    zineId,
    ownerId,
    visibility: 'public',
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeValidShareTokenV2Payload(
  tokenHash: string,
  publicationId: string,
  zineId: string,
  ownerId: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    tokenHash,
    publicationId,
    zineId,
    ownerId,
    tokenVersion: 1,
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

test('Emulator 1 — V1 Backward Compatibility: existing V1 clients retain authorized read/write operations across V1 collections', async () => {
  const aliceDb = authedDb('alice_v1');
  const bobDb = authedDb('bob_v1');
  const anon = unauthedDb();

  // 1. /test/connection
  await assertSucceeds(getDoc(doc(aliceDb, 'test', 'connection')));
  await assertFails(getDoc(doc(anon, 'test', 'connection')));

  // 2. /users/{userId}
  await assertSucceeds(
    setDoc(doc(aliceDb, 'users', 'alice_v1'), {
      uid: 'alice_v1',
      handle: 'alice_atelier',
      photoURL: '',
      processingMode: 'movie',
      currentSeason: 'blooming',
      coreNeed: 'truth',
      performanceMode: 'black-swan',
      inspirations: 'limestone',
      keywords: 'minimal',
      paletteName: 'Obsidian',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );
  await assertSucceeds(getDoc(doc(aliceDb, 'users', 'alice_v1')));
  await assertFails(getDoc(doc(bobDb, 'users', 'alice_v1')));

  // 3. /zines/{zineId} + /zines/{zineId}/echoes/{echoId}
  await assertSucceeds(
    setDoc(doc(aliceDb, 'zines', 'zine_v1_1'), {
      id: 'zine_v1_1',
      userId: 'alice_v1',
      userHandle: 'alice_atelier',
      userAvatar: '',
      title: 'V1 Issue One',
      tone: 'Chic',
      oracularMirror: 'Mirror line.',
      expandedReflection: 'Extended reflection.',
      archetypeIdentity: 'The Subject',
      colorTheory: 'Warm stone.',
      centralMetaphor: 'A threshold.',
      voiceoverScript: 'Spoken script.',
      ambientDirection: 'Quiet room tone.',
      pagesSummary: '[{"pageNumber":1,"headline":"Act I"}]',
      likes: 0,
      isPublic: true,
      isDeepThinking: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // Public V1 zine readable by anonymous reader & listable with isPublic == true
  await assertSucceeds(getDoc(doc(anon, 'zines', 'zine_v1_1')));
  await assertSucceeds(
    getDocs(query(collection(anon, 'zines'), where('isPublic', '==', true)))
  );

  // V1 owner update
  await assertSucceeds(
    updateDoc(doc(aliceDb, 'zines', 'zine_v1_1'), {
      title: 'V1 Issue One Revised',
      updatedAt: serverTimestamp(),
    })
  );

  // Witness echo on public V1 zine by Bob
  await assertSucceeds(
    setDoc(doc(bobDb, 'zines', 'zine_v1_1', 'echoes', 'echo_v1_1'), {
      id: 'echo_v1_1',
      zineId: 'zine_v1_1',
      userId: 'bob_v1',
      userHandle: 'bob_witness',
      userAvatar: '',
      text: 'Resonant monograph.',
      createdAt: serverTimestamp(),
    })
  );

  // 4. /pocket/{itemId} including newly aligned 'saved_plate' & 'refraction_report' V1 types
  await assertSucceeds(
    setDoc(doc(aliceDb, 'pocket', 'pkt_v1_1'), {
      id: 'pkt_v1_1',
      userId: 'alice_v1',
      type: 'saved_plate',
      title: 'Saved Plate Specimen',
      body: 'Excerpt.',
      meta: '{"plateNumber":1}',
      createdAt: serverTimestamp(),
    })
  );
  await assertSucceeds(
    getDocs(query(collection(aliceDb, 'pocket'), where('userId', '==', 'alice_v1')))
  );
  await assertFails(getDoc(doc(bobDb, 'pocket', 'pkt_v1_1')));

  // 5. /dossiers, /apiKeys, /subscriptions, /usageLogs
  await assertSucceeds(
    setDoc(doc(aliceDb, 'dossiers', 'dos_v1_1'), {
      id: 'dos_v1_1',
      ownerId: 'alice_v1',
      version: 1,
      versionLabel: 'Genesis',
      statement: 'Sovereign thesis.',
      dimensionsJson: '{}',
      dialecticsJson: '[]',
      boundariesJson: '[]',
      provenanceLinksJson: '[]',
      portraitUrl: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // Retired legacy client-writable collections (/apiKeys & /usageLogs) MUST reject client creates & updates
  await assertFails(
    setDoc(doc(aliceDb, 'apiKeys', 'key_v1_1'), {
      userId: 'alice_v1',
      keyHash: '0123456789abcdef0123456789abcdef',
      keyPrefix: 'mimi_sk_',
      isValid: true,
      usageCount: 0,
      rateLimitPerMinute: 60,
      expiresAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(aliceDb, 'usageLogs', 'log_v1_1'), {
      userId: 'alice_v1',
      endpoint: '/api/gemini/generate',
      tokens: 120,
      createdAt: serverTimestamp(),
    })
  );
  // Server-only account deletion ledger MUST deny all client reads & writes
  await assertFails(getDoc(doc(aliceDb, 'account_deletions_v1', 'del_alice_1')));
  await assertFails(
    setDoc(doc(aliceDb, 'account_deletions_v1', 'del_alice_1'), {
      id: 'del_alice_1',
      uid: 'alice_v1',
      status: 'in_progress',
    })
  );

  // Client self-promotion of /subscriptions/{uid} must ALWAYS be denied (server webhook only)
  await assertFails(
    setDoc(
      doc(aliceDb, 'subscriptions', 'alice_v1'),
      {
        userId: 'alice_v1',
        status: 'active',
        tier: 'sovereign',
        stripeSessionId: 'cs_test_123',
        updatedAt: Date.now(),
      },
      { merge: true }
    )
  );
});

test('Emulator 2 — Validated Admin Role & Custom Claim (Zero Hardcoded Emails): blocks self-promotion and unverified claim spoofing', async () => {
  // Verify firestore.rules contains ZERO hardcoded email addresses and delegates isFounderCurator() to isAdmin()
  const rulesText = fs.readFileSync(
    path.resolve(process.cwd(), 'firestore.rules'),
    'utf8'
  );
  const emailsFound = rulesText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  assert.deepEqual(emailsFound, []);
  assert.match(rulesText, /function isFounderCurator\(\)\s*\{\s*return isAdmin\(\);\s*\}/);

  // Non-admin user presenting the former hardcoded email MUST NOT gain founder/admin privileges
  const formerEmailNonAdminDb = authedDb('former_email_user', {
    email: 'avaawittkop@gmail.com',
    email_verified: true,
  });
  await assertFails(
    setDoc(doc(formerEmailNonAdminDb, 'foundational_overrides', 'fg_test_1'), {
      editionId: 'fg_test_1',
      curatorUid: 'former_email_user',
      title: 'Unauthorized Override',
      updatedAt: serverTimestamp(),
    })
  );

  const regularUserDb = authedDb('regular_user');
  // 1. Client cannot self-assign /admins/{uid}
  await assertFails(
    setDoc(doc(regularUserDb, 'admins', 'regular_user'), {
      uid: 'regular_user',
      role: 'admin',
      active: true,
      grantedAt: serverTimestamp(),
    })
  );

  // Seed a zine_v2 owned by Alice + IAM-bootstrapped super_admin, active admin, & revoked admin records
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminSeedDb = ctx.firestore();
    const now = Timestamp.now();
    await setDoc(doc(adminSeedDb, 'admins', 'super_admin_uid'), {
      uid: 'super_admin_uid',
      role: 'super_admin',
      status: 'active',
      active: true,
      grantedBy: 'system_iam_bootstrap',
      grantSource: 'iam_bootstrap',
      reason: 'Initial out-of-band IAM bootstrap',
      grantedAt: now,
      updatedAt: now,
      revokedAt: null,
    });
    await setDoc(doc(adminSeedDb, 'admins', 'role_admin_uid'), {
      uid: 'role_admin_uid',
      role: 'admin',
      status: 'active',
      active: true,
      grantedBy: 'super_admin_uid',
      grantSource: 'super_admin_grant',
      reason: 'Moderation duty grant',
      grantedAt: now,
      updatedAt: now,
      revokedAt: null,
    });
    await setDoc(doc(adminSeedDb, 'admins', 'revoked_admin_uid'), {
      uid: 'revoked_admin_uid',
      role: 'admin',
      status: 'revoked',
      active: false,
      grantedBy: 'super_admin_uid',
      grantSource: 'super_admin_grant',
      reason: 'Revoked access',
      grantedAt: now,
      updatedAt: now,
      revokedAt: now,
    });
    await setDoc(
      doc(adminSeedDb, 'zines_v2', 'alice_zine_1'),
      makeValidZineV2Payload('alice_zine_1', 'alice_uid', {
        createdAt: now,
        updatedAt: now,
      })
    );
  });

  // 2. Active /admins/{uid} role holder CAN moderate visibility/lifecycle on zines_v2, CANNOT self-promote to super_admin
  const roleAdminDb = authedDb('role_admin_uid');
  await assertSucceeds(getDoc(doc(roleAdminDb, 'admins', 'role_admin_uid')));
  await assertSucceeds(getDoc(doc(roleAdminDb, 'zines_v2', 'alice_zine_1')));
  await assertSucceeds(
    updateDoc(doc(roleAdminDb, 'zines_v2', 'alice_zine_1'), {
      visibility: 'private',
      lifecycleState: 'archived',
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(roleAdminDb, 'admins', 'subordinate_attempt'), {
      uid: 'subordinate_attempt',
      role: 'admin',
      status: 'active',
      active: true,
      grantedBy: 'role_admin_uid',
      grantSource: 'super_admin_grant',
      reason: 'Unauthorized grant attempt',
      grantedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      revokedAt: null,
    })
  );

  // 3. Super admin CAN grant and synchronously revoke subordinate admin records (kill-switch overrides 1h stale JWT claims!)
  const superAdminDb = authedDb('super_admin_uid', {
    email_verified: true,
    admin: true,
    role: 'super_admin',
  });
  await assertSucceeds(
    setDoc(doc(superAdminDb, 'admins', 'curator_01'), {
      uid: 'curator_01',
      role: 'curator_admin',
      status: 'active',
      active: true,
      grantedBy: 'super_admin_uid',
      grantSource: 'super_admin_grant',
      reason: 'Editorial moderation onboarding',
      grantedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      revokedAt: null,
    })
  );
  await assertSucceeds(
    updateDoc(doc(superAdminDb, 'admins', 'curator_01'), {
      status: 'revoked',
      active: false,
      reason: 'Rotation completed',
      updatedAt: serverTimestamp(),
      revokedAt: serverTimestamp(),
    })
  );

  // Even if revoked_admin_uid still carries `admin: true` on a 1-hour JWT, synchronous /admins/{uid} kill-switch DENIES access!
  const revokedWithStaleJwtDb = authedDb('revoked_admin_uid', {
    email_verified: true,
    admin: true,
    role: 'admin',
  });
  await assertFails(getDoc(doc(revokedWithStaleJwtDb, 'zines_v2', 'alice_zine_1')));

  // 4. Verified custom claim (admin: true, email_verified: true, not revoked in /admins) is GRANTED moderation access
  const claimAdminDb = authedDb('claim_admin_uid', {
    email_verified: true,
    admin: true,
  });
  await assertSucceeds(getDoc(doc(claimAdminDb, 'zines_v2', 'alice_zine_1')));

  // 5. Unverified email with admin: true custom claim is STRICTLY DENIED (Email Spoofing Guard)
  const unverifiedClaimSpoofDb = authedDb('spoof_admin_uid', {
    email_verified: false,
    admin: true,
    role: 'admin',
  });
  await assertFails(getDoc(doc(unverifiedClaimSpoofDb, 'zines_v2', 'alice_zine_1')));
});

test('Emulator 3 — Cross-Account Isolation on V2 Zines, Plates, Revisions, and Media Asset Records', async () => {
  const aliceDb = authedDb('alice_v2');
  const bobDb = authedDb('bob_v2');

  // Alice creates her V2 Zine, an editorial Act plate, a Carousel plate, a Revision, and a Media Asset Record
  await assertSucceeds(
    setDoc(doc(aliceDb, 'zines_v2', 'zine_a1'), makeValidZineV2Payload('zine_a1', 'alice_v2'))
  );
  await assertSucceeds(
    setDoc(
      doc(aliceDb, 'zines_v2', 'zine_a1', 'plates', 'plate_act_1'),
      makeValidPlateV2Payload('zine_a1', 'plate_act_1', 'alice_v2', { surfaceKind: 'act_1' })
    )
  );
  await assertSucceeds(
    setDoc(
      doc(aliceDb, 'zines_v2', 'zine_a1', 'plates', 'plate_carousel_1'),
      makeValidPlateV2Payload('zine_a1', 'plate_carousel_1', 'alice_v2', {
        surfaceKind: 'carousel_plate',
        sequenceIndex: 1,
      })
    )
  );
  await assertSucceeds(
    setDoc(
      doc(aliceDb, 'zines_v2', 'zine_a1', 'revisions', 'rev_0001'),
      makeValidRevisionV2Payload('zine_a1', 'rev_0001', 'alice_v2')
    )
  );
  await assertSucceeds(
    setDoc(doc(aliceDb, 'media_assets_v2', 'asset_a1'), {
      id: 'asset_a1',
      ownerId: 'alice_v2',
      sha256: SHA_SAMPLE,
      mimeType: 'image/webp',
      byteLength: 245_000,
      widthPx: 1200,
      heightPx: 1600,
      storageBucket: 'mimiyou.firebasestorage.app',
      storagePath: 'users/alice_v2/covers/asset_a1.webp',
      downloadUrl: 'https://firebasestorage.googleapis.com/v0/b/mimiyou.firebasestorage.app/o/a.webp',
      visibility: 'private',
      sectionBinding: 'cover',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // Revisions are append-only even for owner
  await assertFails(
    updateDoc(doc(aliceDb, 'zines_v2', 'zine_a1', 'revisions', 'rev_0001'), {
      checkpointName: 'Mutated History',
    })
  );

  // Cross-account attacks by Bob MUST ALL FAIL
  await assertFails(getDoc(doc(bobDb, 'zines_v2', 'zine_a1')));
  await assertFails(getDocs(collection(bobDb, 'zines_v2'))); // unfiltered list blocked!
  await assertFails(getDoc(doc(bobDb, 'zines_v2', 'zine_a1', 'plates', 'plate_act_1')));
  await assertFails(
    setDoc(
      doc(bobDb, 'zines_v2', 'zine_a1', 'plates', 'plate_injected'),
      makeValidPlateV2Payload('zine_a1', 'plate_injected', 'bob_v2')
    )
  );
  await assertFails(getDoc(doc(bobDb, 'zines_v2', 'zine_a1', 'revisions', 'rev_0001')));
  await assertFails(deleteDoc(doc(bobDb, 'zines_v2', 'zine_a1')));

  // Media Asset cross-account read & storagePath UID spoofing blocked
  await assertFails(getDoc(doc(bobDb, 'media_assets_v2', 'asset_a1')));
  await assertFails(
    setDoc(doc(bobDb, 'media_assets_v2', 'asset_spoof'), {
      id: 'asset_spoof',
      ownerId: 'bob_v2',
      sha256: SHA_SAMPLE,
      mimeType: 'image/png',
      byteLength: 1024,
      widthPx: 100,
      heightPx: 100,
      storageBucket: 'mimiyou.firebasestorage.app',
      storagePath: 'users/alice_v2/covers/spoof.png', // UID mismatch in path!
      downloadUrl: 'https://example.com/spoof.png',
      visibility: 'private',
      sectionBinding: 'cover',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );
});

test('Emulator 4 — Structural Celestial Privacy Enforcement (No Boolean Trust, Owner-Only PII Split, & Live Consent Revocation)', async () => {
  const aliceDb = authedDb('alice_celestial');
  const bobDb = authedDb('bob_snooper');
  const adminDb = authedDb('verified_admin', { email_verified: true, admin: true });
  const anon = unauthedDb();

  // 1. Creating zine with celestialAuthorized: true WITHOUT paired /private_calibrations/primary FAILS
  await assertFails(
    setDoc(
      doc(aliceDb, 'zines_v2', 'zine_cel_unbacked'),
      makeValidZineV2Payload('zine_cel_unbacked', 'alice_celestial', { celestialAuthorized: true })
    )
  );

  // 2. Atomic batch creating zines_v2 + /private_calibrations/primary SUCCEEDS
  const authorizedZineBatch = writeBatch(aliceDb);
  authorizedZineBatch.set(
    doc(aliceDb, 'zines_v2', 'zine_cel_1'),
    makeValidZineV2Payload('zine_cel_1', 'alice_celestial', { celestialAuthorized: true })
  );
  authorizedZineBatch.set(
    doc(aliceDb, 'zines_v2', 'zine_cel_1', 'private_calibrations', 'primary'),
    {
      id: 'primary',
      zineId: 'zine_cel_1',
      ownerId: 'alice_celestial',
      explicitOptIn: true,
      includedInPublication: true,
      birthDateIso: '1994-11-15',
      birthTime24h: '06:44',
      birthPlaceLabel: 'Kyoto, Japan',
      timezoneIana: 'Asia/Tokyo',
      coordinatesJson: '{"lat":35.0116,"lon":135.7681}',
      ephemerisSnapshotJson: '{"sunLon":232.81}',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }
  );
  await assertSucceeds(authorizedZineBatch.commit());

  // 3. Alice can read her own private Celestial calibration; Bob AND verified Admin are STRICTLY DENIED!
  await assertSucceeds(
    getDoc(doc(aliceDb, 'zines_v2', 'zine_cel_1', 'private_calibrations', 'primary'))
  );
  await assertFails(
    getDoc(doc(bobDb, 'zines_v2', 'zine_cel_1', 'private_calibrations', 'primary'))
  );
  await assertFails(
    getDocs(collection(aliceDb, 'zines_v2', 'zine_cel_1', 'private_calibrations'))
  );
  await assertFails(
    getDoc(doc(adminDb, 'zines_v2', 'zine_cel_1', 'private_calibrations', 'primary'))
  );

  // 4. Structural Celestial leak (raw ISO birth date / coordinates inside celestial summary or prose) is REJECTED
  const leakyCelestial = {
    mode: 'authorized_sanitized',
    sunSign: 'Scorpio',
    moonSign: 'Pisces',
    risingSign: 'Capricorn',
    dominantElement: 'Water',
    dominantModality: 'Fixed',
    lunarPhaseLabel: 'Waxing Gibbous',
    rulingPlanet: 'Mars',
    archetypalHouse: 'VIII',
    temperamentSummary: 'Born 1994-11-15 at 06:44 in Kyoto (35.0116, 135.7681)', // PII LEAK!
    canonicalSymbolism: 'Nocturnal hydrology.',
    calculatedDataSummary: 'Solar longitude in fixed water.',
    elementalPaletteHexes: ['#1A242F'],
    materialAffinity: ['Obsidian'],
    symbolicDisclaimer: 'Symbolic interpretation separated from astronomical ephemeris.',
  };
  const leakyBatch = writeBatch(aliceDb);
  leakyBatch.set(
    doc(aliceDb, 'publications_v2', 'pub_leaky'),
    makeValidPublicationV2Payload('pub_leaky', 'zine_cel_1', 'leaky-slug', 'alice_celestial', {
      activeSurfaces: ['cover', 'celestial'],
      readerProjection: makeValidReaderProjection({ celestial: leakyCelestial }),
    })
  );
  leakyBatch.set(
    doc(aliceDb, 'public_projections_v2', 'pub_leaky'),
    makeValidPublicProjectionV2Payload('pub_leaky', 'zine_cel_1', 'leaky-slug', 'alice_celestial', {
      activeSurfaces: ['cover', 'celestial'],
      readerProjection: makeValidReaderProjection({ celestial: leakyCelestial }),
    })
  );
  leakyBatch.set(
    doc(aliceDb, 'slug_index_v2', 'leaky-slug'),
    makeValidSlugIndexV2Payload('leaky-slug', 'pub_leaky', 'zine_cel_1', 'alice_celestial')
  );
  await assertFails(leakyBatch.commit());

  // 5. Valid sanitized Celestial projection publishes cleanly, AND revoking includedInPublication immediately blocks anonymous reads!
  const cleanCelestial = {
    ...leakyCelestial,
    temperamentSummary: 'Fixed nocturnal water temperament with structural poise.',
  };
  const cleanBatch = writeBatch(aliceDb);
  cleanBatch.set(
    doc(aliceDb, 'publications_v2', 'pub_cel_ok'),
    makeValidPublicationV2Payload('pub_cel_ok', 'zine_cel_1', 'celestial-ok', 'alice_celestial', {
      activeSurfaces: ['cover', 'celestial'],
      readerProjection: makeValidReaderProjection({ celestial: cleanCelestial }),
    })
  );
  cleanBatch.set(
    doc(aliceDb, 'public_projections_v2', 'pub_cel_ok'),
    makeValidPublicProjectionV2Payload(
      'pub_cel_ok',
      'zine_cel_1',
      'celestial-ok',
      'alice_celestial',
      {
        activeSurfaces: ['cover', 'celestial'],
        readerProjection: makeValidReaderProjection({ celestial: cleanCelestial }),
      }
    )
  );
  cleanBatch.set(
    doc(aliceDb, 'slug_index_v2', 'celestial-ok'),
    makeValidSlugIndexV2Payload('celestial-ok', 'pub_cel_ok', 'zine_cel_1', 'alice_celestial')
  );
  await assertSucceeds(cleanBatch.commit());
  await assertSucceeds(getDoc(doc(anon, 'public_projections_v2', 'pub_cel_ok')));

  // Alice revokes publication Celestial consent -> anonymous read on persisted projection is IMMEDIATELY DENIED
  await assertSucceeds(
    updateDoc(doc(aliceDb, 'zines_v2', 'zine_cel_1', 'private_calibrations', 'primary'), {
      includedInPublication: false,
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(getDoc(doc(anon, 'public_projections_v2', 'pub_cel_ok')));
});

test('Emulator 5 — 4-Tier Access Policy: Public Projections, Unlisted High-Entropy Share Tokens (Zero Anonymous Firestore Read), Slug Rotation, & Revocation', async () => {
  const aliceDb = authedDb('alice_pub');
  const attackerDb = authedDb('mallory_pub');
  const anon = unauthedDb();

  await assertSucceeds(
    setDoc(
      doc(aliceDb, 'zines_v2', 'zine_pub_1'),
      makeValidZineV2Payload('zine_pub_1', 'alice_pub')
    )
  );

  // 1. Non-atomic orphan publication (without paired slug_index_v2 & public_projections_v2) FAILS
  await assertFails(
    setDoc(
      doc(aliceDb, 'publications_v2', 'pub_orphan'),
      makeValidPublicationV2Payload('pub_orphan', 'zine_pub_1', 'orphan-slug', 'alice_pub')
    )
  );

  // 2. Atomic batch creating /publications_v2 + /public_projections_v2 + /slug_index_v2 SUCCEEDS
  const atomicPublish = writeBatch(aliceDb);
  atomicPublish.set(
    doc(aliceDb, 'publications_v2', 'pub_1'),
    makeValidPublicationV2Payload('pub_1', 'zine_pub_1', 'limestone-silence', 'alice_pub')
  );
  atomicPublish.set(
    doc(aliceDb, 'public_projections_v2', 'pub_1'),
    makeValidPublicProjectionV2Payload('pub_1', 'zine_pub_1', 'limestone-silence', 'alice_pub')
  );
  atomicPublish.set(
    doc(aliceDb, 'slug_index_v2', 'limestone-silence'),
    makeValidSlugIndexV2Payload('limestone-silence', 'pub_1', 'zine_pub_1', 'alice_pub')
  );
  await assertSucceeds(atomicPublish.commit());

  // 3. Anonymous reader CAN read /slug_index_v2 & /public_projections_v2, NEVER master /publications_v2!
  await assertSucceeds(getDoc(doc(anon, 'slug_index_v2', 'limestone-silence')));
  await assertSucceeds(getDoc(doc(anon, 'public_projections_v2', 'pub_1')));
  await assertFails(getDoc(doc(anon, 'publications_v2', 'pub_1')));

  // 4. Cross-account slug hijacking by Mallory FAILS
  await assertSucceeds(
    setDoc(
      doc(attackerDb, 'zines_v2', 'mallory_zine_1'),
      makeValidZineV2Payload('mallory_zine_1', 'mallory_pub')
    )
  );
  const hijackBatch = writeBatch(attackerDb);
  hijackBatch.set(
    doc(attackerDb, 'publications_v2', 'pub_mallory'),
    makeValidPublicationV2Payload(
      'pub_mallory',
      'mallory_zine_1',
      'limestone-silence',
      'mallory_pub'
    )
  );
  hijackBatch.set(
    doc(attackerDb, 'public_projections_v2', 'pub_mallory'),
    makeValidPublicProjectionV2Payload(
      'pub_mallory',
      'mallory_zine_1',
      'limestone-silence',
      'mallory_pub'
    )
  );
  hijackBatch.set(
    doc(attackerDb, 'slug_index_v2', 'limestone-silence'),
    makeValidSlugIndexV2Payload(
      'limestone-silence',
      'pub_mallory',
      'mallory_zine_1',
      'mallory_pub'
    )
  );
  await assertFails(hijackBatch.commit());

  // 5. Unlisted publication: paired with SHA-256 hashed capability token; NEVER anonymously readable in Firestore!
  const rawTokenV1 = generateHighEntropyShareToken();
  const tokenHashV1 = hashShareTokenSha256(rawTokenV1);

  const unlistedBatch = writeBatch(aliceDb);
  unlistedBatch.set(
    doc(aliceDb, 'publications_v2', 'pub_unlisted_1'),
    makeValidPublicationV2Payload(
      'pub_unlisted_1',
      'zine_pub_1',
      'secret-unlisted-99',
      'alice_pub',
      {
        visibility: 'unlisted',
        shareTokenHash: tokenHashV1,
        shareTokenVersion: 1,
      }
    )
  );
  unlistedBatch.set(
    doc(aliceDb, 'slug_index_v2', 'secret-unlisted-99'),
    makeValidSlugIndexV2Payload(
      'secret-unlisted-99',
      'pub_unlisted_1',
      'zine_pub_1',
      'alice_pub',
      { visibility: 'unlisted' }
    )
  );
  unlistedBatch.set(
    doc(aliceDb, 'share_tokens_v2', tokenHashV1),
    makeValidShareTokenV2Payload(tokenHashV1, 'pub_unlisted_1', 'zine_pub_1', 'alice_pub', {
      tokenVersion: 1,
    })
  );
  await assertSucceeds(unlistedBatch.commit());

  // Anonymous direct Firestore reads on unlisted publication, unlisted slug, and share_tokens_v2 MUST ALL FAIL
  await assertFails(getDoc(doc(anon, 'publications_v2', 'pub_unlisted_1')));
  await assertFails(getDoc(doc(anon, 'slug_index_v2', 'secret-unlisted-99')));
  await assertFails(getDoc(doc(anon, 'share_tokens_v2', tokenHashV1)));

  // 6. Atomic share-token rotation (v1 -> v2) revokes old token hash and activates new token hash
  const rawTokenV2 = generateHighEntropyShareToken();
  const tokenHashV2 = hashShareTokenSha256(rawTokenV2);
  const rotateBatch = writeBatch(aliceDb);
  rotateBatch.update(doc(aliceDb, 'publications_v2', 'pub_unlisted_1'), {
    shareTokenHash: tokenHashV2,
    shareTokenVersion: 2,
    updatedAt: serverTimestamp(),
  });
  rotateBatch.update(doc(aliceDb, 'share_tokens_v2', tokenHashV1), {
    status: 'revoked',
    updatedAt: serverTimestamp(),
  });
  rotateBatch.set(
    doc(aliceDb, 'share_tokens_v2', tokenHashV2),
    makeValidShareTokenV2Payload(tokenHashV2, 'pub_unlisted_1', 'zine_pub_1', 'alice_pub', {
      tokenVersion: 2,
    })
  );
  await assertSucceeds(rotateBatch.commit());

  // 7. Revoking public publication atomically removes public access across both projection & slug index
  const revokePublicBatch = writeBatch(aliceDb);
  revokePublicBatch.update(doc(aliceDb, 'publications_v2', 'pub_1'), {
    status: 'revoked',
    visibility: 'private',
    updatedAt: serverTimestamp(),
  });
  revokePublicBatch.update(doc(aliceDb, 'public_projections_v2', 'pub_1'), {
    status: 'revoked',
    visibility: 'private',
    updatedAt: serverTimestamp(),
  });
  revokePublicBatch.update(doc(aliceDb, 'slug_index_v2', 'limestone-silence'), {
    status: 'revoked',
    visibility: 'private',
    updatedAt: serverTimestamp(),
  });
  await assertSucceeds(revokePublicBatch.commit());
  await assertFails(getDoc(doc(anon, 'public_projections_v2', 'pub_1')));
  await assertFails(getDoc(doc(anon, 'slug_index_v2', 'limestone-silence')));
});

test('Emulator 6 — Oversized Payloads, Base64 Data-URI Dumps, ID Poisoning, and Shadow Field Injection Rejected', async () => {
  const aliceDb = authedDb('alice_limits');

  // 1. Oversized zines_v2 editorialSummary field (> 2,500 chars) rejected
  await assertFails(
    setDoc(
      doc(aliceDb, 'zines_v2', 'zine_oversized'),
      makeValidZineV2Payload('zine_oversized', 'alice_limits', {
        editorialSummary: {
          oracularMirror: 'Silence holds.',
          archetypeIdentity: 'The Archivist',
          centralMetaphor: 'Stone.',
          conclusionThesis: 'x'.repeat(2600),
        },
      })
    )
  );

  // 2. Shadow / ghost field injection on zines_v2 rejected
  await assertFails(
    setDoc(
      doc(aliceDb, 'zines_v2', 'zine_shadow'),
      makeValidZineV2Payload('zine_shadow', 'alice_limits', {
        birthDate: '1994-11-15',
      })
    )
  );

  // Create valid parent zine for subcollection boundary checks
  await assertSucceeds(
    setDoc(
      doc(aliceDb, 'zines_v2', 'zine_ok'),
      makeValidZineV2Payload('zine_ok', 'alice_limits')
    )
  );

  // 3. Inline data: URI on plate mediaUrl rejected (even when short!)
  await assertFails(
    setDoc(
      doc(aliceDb, 'zines_v2', 'zine_ok', 'plates', 'plate_data_uri'),
      makeValidPlateV2Payload('zine_ok', 'plate_data_uri', 'alice_limits', {
        mediaUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
      })
    )
  );

  // 4. Oversized plate bodyCopy (> 12,000 chars) rejected
  await assertFails(
    setDoc(
      doc(aliceDb, 'zines_v2', 'zine_ok', 'plates', 'plate_big_copy'),
      makeValidPlateV2Payload('zine_ok', 'plate_big_copy', 'alice_limits', {
        bodyCopy: 'p'.repeat(12_050),
      })
    )
  );

  // 5. Oversized revision proseDigest (> 100,000 chars) rejected
  await assertFails(
    setDoc(
      doc(aliceDb, 'zines_v2', 'zine_ok', 'revisions', 'rev_oversized'),
      makeValidRevisionV2Payload('zine_ok', 'rev_oversized', 'alice_limits', {
        manifest: {
          title: 'Limestone & Silence',
          subtitle: 'Restraint',
          tone: 'Chic',
          activeSurfaces: ['cover', 'act_1'],
          proseDigest: 'm'.repeat(100_500),
          celestial: { mode: 'omitted' },
        },
      })
    )
  );

  // 6. Oversized publication platesBodyJson (> 180,000 chars) rejected
  const oversizedPubBatch = writeBatch(aliceDb);
  oversizedPubBatch.set(
    doc(aliceDb, 'publications_v2', 'pub_huge'),
    makeValidPublicationV2Payload('pub_huge', 'zine_ok', 'huge-pub', 'alice_limits', {
      readerProjection: makeValidReaderProjection({
        platesBodyJson: 'r'.repeat(180_500),
      }),
    })
  );
  oversizedPubBatch.set(
    doc(aliceDb, 'public_projections_v2', 'pub_huge'),
    makeValidPublicProjectionV2Payload('pub_huge', 'zine_ok', 'huge-pub', 'alice_limits', {
      readerProjection: makeValidReaderProjection({
        platesBodyJson: 'r'.repeat(180_500),
      }),
    })
  );
  oversizedPubBatch.set(
    doc(aliceDb, 'slug_index_v2', 'huge-pub'),
    makeValidSlugIndexV2Payload('huge-pub', 'pub_huge', 'zine_ok', 'alice_limits')
  );
  await assertFails(oversizedPubBatch.commit());

  // 7. Oversized media_assets_v2 byteLength (> 25 MiB = 26,214,400) rejected
  await assertFails(
    setDoc(doc(aliceDb, 'media_assets_v2', 'asset_too_big'), {
      id: 'asset_too_big',
      ownerId: 'alice_limits',
      sha256: SHA_SAMPLE,
      mimeType: 'image/png',
      byteLength: 30_000_000,
      widthPx: 4000,
      heightPx: 4000,
      storageBucket: 'mimiyou.firebasestorage.app',
      storagePath: 'users/alice_limits/covers/huge.png',
      downloadUrl: 'https://example.com/huge.png',
      visibility: 'private',
      sectionBinding: 'cover',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 8. ID Poisoning (> 128 chars) rejected
  const poisonedId = 'z'.repeat(140);
  await assertFails(
    setDoc(
      doc(aliceDb, 'zines_v2', poisonedId),
      makeValidZineV2Payload(poisonedId, 'alice_limits')
    )
  );
});

test('Emulator 7 — End-to-End Firestore v1 REST Authorization PoC against Live Emulator (Named DB Enforcement, Delegated Bearer, & Approved Public Projections)', async () => {
  const aliceDb = authedDb('alice_rest');
  const batch = writeBatch(aliceDb);

  await setDoc(
    doc(aliceDb, 'zines_v2', 'zine_rest_private'),
    makeValidZineV2Payload('zine_rest_private', 'alice_rest')
  );

  batch.set(
    doc(aliceDb, 'publications_v2', 'pub_rest_public'),
    makeValidPublicationV2Payload(
      'pub_rest_public',
      'zine_rest_private',
      'rest-public-issue',
      'alice_rest',
      { visibility: 'public' }
    )
  );
  batch.set(
    doc(aliceDb, 'public_projections_v2', 'pub_rest_public'),
    makeValidPublicProjectionV2Payload(
      'pub_rest_public',
      'zine_rest_private',
      'rest-public-issue',
      'alice_rest'
    )
  );
  batch.set(
    doc(aliceDb, 'slug_index_v2', 'rest-public-issue'),
    makeValidSlugIndexV2Payload(
      'rest-public-issue',
      'pub_rest_public',
      'zine_rest_private',
      'alice_rest',
      { visibility: 'public' }
    )
  );
  batch.set(
    doc(aliceDb, 'publications_v2', 'pub_rest_private'),
    makeValidPublicationV2Payload(
      'pub_rest_private',
      'zine_rest_private',
      'rest-private-issue',
      'alice_rest',
      { visibility: 'private' }
    )
  );
  batch.set(
    doc(aliceDb, 'slug_index_v2', 'rest-private-issue'),
    makeValidSlugIndexV2Payload(
      'rest-private-issue',
      'pub_rest_private',
      'zine_rest_private',
      'alice_rest',
      { visibility: 'private' }
    )
  );
  await assertSucceeds(batch.commit());

  // Production REST client rejects '(default)' unless allowEmulatorDefaultDb: true on localhost
  assert.throws(
    () =>
      createFirestoreRestClient({
        projectId: TEST_PROJECT_ID,
        databaseId: '(default)',
      }),
    /memeindex/
  );

  const restClient = createFirestoreRestClient({
    projectId: TEST_PROJECT_ID,
    databaseId: '(default)',
    baseApiUrl: `http://${emulatorHost}:${emulatorPort}/v1`,
    allowEmulatorDefaultDb: true,
  });

  // 1. Anonymous server REST read succeeds ONLY on /public_projections_v2 & public /slug_index_v2, and fails (403) on /publications_v2 & /zines_v2!
  const anonProjOk = await restClient.getPublicDocument('public_projections_v2/pub_rest_public');
  assert.equal(anonProjOk.ok, true);
  assert.equal(anonProjOk.status, 200);

  const anonControlPubDenied = await restClient.getPublicDocument(
    'publications_v2/pub_rest_public'
  );
  assert.equal(anonControlPubDenied.ok, false);
  assert.equal(anonControlPubDenied.status, 403);

  const anonPrivPubDenied = await restClient.getPublicDocument('publications_v2/pub_rest_private');
  assert.equal(anonPrivPubDenied.ok, false);
  assert.equal(anonPrivPubDenied.status, 403);

  const anonDraftDenied = await restClient.getPublicDocument('zines_v2/zine_rest_private');
  assert.equal(anonDraftDenied.ok, false);
  assert.equal(anonDraftDenied.status, 403);

  // 2. Delegated Bearer REST read with Alice's token succeeds on her private draft zine & private publication, while Bob's Bearer token gets 403!
  const aliceJwt = makeUnsecuredEmulatorJwt('alice_rest');
  const bobJwt = makeUnsecuredEmulatorJwt('bob_rest');

  const aliceDraftOk = await restClient.getUserScopedDocument(
    'zines_v2/zine_rest_private',
    aliceJwt
  );
  assert.equal(aliceDraftOk.ok, true);
  assert.equal(aliceDraftOk.status, 200);

  const bobDraftDenied = await restClient.getUserScopedDocument(
    'zines_v2/zine_rest_private',
    bobJwt
  );
  assert.equal(bobDraftDenied.ok, false);
  assert.equal(bobDraftDenied.status, 403);
});


// Authored account/Tailor snapshots must be private and revision checked.
test('private user state round-trips a complete account and rejects cross-account access', async () => {
  const owner = authedDb('state_owner');
  const ref = doc(owner, 'users', 'state_owner', 'private_state', 'account');
  const payload = JSON.stringify({ uid: 'state_owner', displayName: 'My name', preferredLanguage: 'fr', frequencyProfile: { melancholy: 37 }, celestialProfile: null });
  await assertSucceeds(setDoc(ref, {
    ownerId: 'state_owner', schemaVersion: 1, revision: 1, payload, payloadURL: '', updatedAt: serverTimestamp(),
  }));
  const saved = await assertSucceeds(getDoc(ref));
  assert.equal(saved.data()?.payload, payload);
  await assertFails(getDoc(doc(authedDb('someone_else'), 'users', 'state_owner', 'private_state', 'account')));
  await assertFails(getDoc(doc(unauthedDb(), 'users', 'state_owner', 'private_state', 'account')));
  await assertFails(setDoc(doc(authedDb('someone_else'), 'users', 'state_owner', 'private_state', 'account'), {
    ownerId: 'state_owner', schemaVersion: 1, revision: 2, payload, payloadURL: '', updatedAt: serverTimestamp(),
  }));
});

test('private Tailor state rejects stale revisions, unverified writes and unexpected fields', async () => {
  const owner = authedDb('tailor_owner');
  const ref = doc(owner, 'users', 'tailor_owner', 'private_state', 'tailor');
  const state = { ownerId: 'tailor_owner', schemaVersion: 1, revision: 1, payload: '{"calibration":{"creativeBoundaries":["no neon"]}}', payloadURL: '', updatedAt: serverTimestamp() };
  await assertSucceeds(setDoc(ref, state));
  await assertFails(updateDoc(ref, { payload: '{"calibration":{}}', revision: 1, updatedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(ref, { revision: 2, updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(ref, { revision: 3, billingTier: 'sovereign', updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(authedDb('unverified_state', { email_verified: false }), 'users', 'unverified_state', 'private_state', 'tailor'), { ...state, ownerId: 'unverified_state' }));
  await assertFails(setDoc(doc(owner, 'users', 'tailor_owner', 'private_state', 'unknown'), state));
});

test('collection records are owner-only, require verified authors and reject unknown families', async () => {
  const owner = authedDb('record_owner');
  const ref = doc(owner, 'users', 'record_owner', 'records', 'pocket', 'items', 'item_1');
  const value = { ownerId: 'record_owner', schemaVersion: 1, revision: 1, changeId: 'change_1', deleted: false, payload: '{"format":1,"data":{"id":"item_1","content":{"scriptBody":"complete"}}}', updatedAt: serverTimestamp() };
  await assertSucceeds(setDoc(ref, value));
  await assertSucceeds(getDocs(collection(owner, 'users', 'record_owner', 'records', 'pocket', 'items')));
  await assertFails(getDoc(doc(authedDb('other_reader'), 'users', 'record_owner', 'records', 'pocket', 'items', 'item_1')));
  await assertFails(deleteDoc(ref));
  await assertFails(setDoc(doc(owner, 'users', 'record_owner', 'records', 'billing', 'items', 'item_1'), value));
  await assertFails(setDoc(doc(authedDb('unverified_record', { email_verified: false }), 'users', 'unverified_record', 'records', 'pocket', 'items', 'item_1'), { ...value, ownerId: 'unverified_record' }));
});

test('record updates require sequential revisions and immutable recovery history, including deletions', async () => {
  const owner = authedDb('record_history');
  const ref = doc(owner, 'users', 'record_history', 'records', 'issues', 'items', 'issue_1');
  const value = { ownerId: 'record_history', schemaVersion: 1, revision: 1, changeId: 'change_1', deleted: false, payload: '{"format":1,"data":{"id":"issue_1"}}', updatedAt: serverTimestamp() };
  await assertSucceeds(setDoc(ref, value));
  await assertFails(updateDoc(ref, { revision: 2, deleted: true, updatedAt: serverTimestamp() }));
  const original = (await getDoc(ref)).data()!;
  const historyRef = doc(ref, 'history', '1');
  const batch = writeBatch(owner);
  batch.set(historyRef, original);
  batch.update(ref, { revision: 2, changeId: 'change_2', deleted: true, updatedAt: serverTimestamp() });
  await assertSucceeds(batch.commit());
  assert.equal((await getDoc(ref)).data()?.deleted, true);
  assert.deepEqual((await getDoc(historyRef)).data(), original);
  await assertFails(updateDoc(historyRef, { deleted: true }));
  await assertFails(updateDoc(ref, { revision: 2, payload: '{}', updatedAt: serverTimestamp() }));
});

test('Wardrobe and Edit record families preserve owner-only access and immutable history rules', async () => {
  const owner = authedDb('wardrobe_edit_owner');
  for (const family of ['wardrobe', 'capsules', 'wardrobeDrafts', 'editObjects', 'editCompilations', 'editReports', 'editObservations']) {
    const ref = doc(owner, 'users', 'wardrobe_edit_owner', 'records', family, 'items', 'owned_record');
    await assertSucceeds(setDoc(ref, { ownerId: 'wardrobe_edit_owner', schemaVersion: 1, revision: 1, changeId: 'first_change', deleted: false, payload: '{"format":1,"data":{"id":"owned_record","authoredNote":"Keep this"}}', updatedAt: serverTimestamp() }));
    await assertSucceeds(getDoc(ref));
    await assertFails(getDoc(doc(authedDb('unrelated_wardrobe_reader'), 'users', 'wardrobe_edit_owner', 'records', family, 'items', 'owned_record')));
    await assertFails(updateDoc(ref, { revision: 2, updatedAt: serverTimestamp() }));
  }
});

test('server publication controls and route capabilities cannot be read or forged through client rules', async () => {
  for (const database of [authedDb('publication_attacker'), testEnv.unauthenticatedContext().firestore()]) {
    for (const family of ['publication_controls_v1', 'publication_routes_v1']) {
      await assertFails(setDoc(doc(database, family, 'forged'), { ownerId: 'publication_attacker', visibility: 'public' }));
      await assertFails(getDoc(doc(database, family, 'forged')));
      await assertFails(getDocs(collection(database, family)));
    }
  }
});

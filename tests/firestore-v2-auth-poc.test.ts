import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import {
  verifyFirebaseIdToken,
  probeServerDatabaseCredentials,
  createFirestoreRestClient,
} from '../src/services/firestoreV2AuthPoC';

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function signTestJwt(
  privateKeyPem: string,
  header: Record<string, unknown>,
  payload: Record<string, unknown>
): string {
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signer = createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const sig = signer.sign(privateKeyPem);
  return `${signingInput}.${base64UrlEncode(sig)}`;
}

const keyPairA = generateKeyPairSync('rsa', { modulusLength: 2048 });
const keyPairAttacker = generateKeyPairSync('rsa', { modulusLength: 2048 });

const publicKeyPemA = keyPairA.publicKey.export({ type: 'spki', format: 'pem' }).toString();
const privateKeyPemA = keyPairA.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const privateKeyPemAttacker = keyPairAttacker.privateKey
  .export({ type: 'pkcs8', format: 'pem' })
  .toString();

const certsByKid = {
  kid_trusted_1: publicKeyPemA,
};

test('0A-3E Auth PoC 1: verifyFirebaseIdToken validates genuine RS256 Firebase ID tokens and extracts verified claims', async () => {
  const nowMs = 1_790_000_000_000;
  const nowSec = Math.floor(nowMs / 1000);

  const token = signTestJwt(
    privateKeyPemA,
    { alg: 'RS256', typ: 'JWT', kid: 'kid_trusted_1' },
    {
      iss: 'https://securetoken.google.com/mimiyou',
      aud: 'mimiyou',
      sub: 'user_sovereign_01',
      email: 'curator@mimi.you',
      email_verified: true,
      iat: nowSec - 60,
      auth_time: nowSec - 120,
      exp: nowSec + 3600,
      admin: true,
      role: 'admin',
    }
  );

  const verified = await verifyFirebaseIdToken(`Bearer ${token}`, {
    projectId: 'mimiyou',
    requireEmailVerified: true,
    nowMs,
    certificatesByKid: certsByKid,
  });

  assert.equal(verified.ok, true);
  assert.equal(verified.caller?.authMode, 'server_id_token_verified');
  assert.equal(verified.caller?.uid, 'user_sovereign_01');
  assert.equal(verified.caller?.emailVerified, true);
  assert.equal(verified.caller?.customClaims.admin, true);
  assert.equal(verified.caller?.customClaims.role, 'admin');
});

test('0A-3E Auth PoC 2: verifyFirebaseIdToken rejects forged signatures, alg:none, wrong aud/iss, expired tokens, and unverified emails', async () => {
  const nowMs = 1_790_000_000_000;
  const nowSec = Math.floor(nowMs / 1000);
  const basePayload = {
    iss: 'https://securetoken.google.com/mimiyou',
    aud: 'mimiyou',
    sub: 'user_sovereign_01',
    email_verified: true,
    iat: nowSec - 60,
    auth_time: nowSec - 60,
    exp: nowSec + 3600,
  };

  // 1. Signed with attacker's RSA key claiming trusted kid
  const forgedSig = signTestJwt(
    privateKeyPemAttacker,
    { alg: 'RS256', kid: 'kid_trusted_1' },
    basePayload
  );
  const resForged = await verifyFirebaseIdToken(forgedSig, {
    nowMs,
    certificatesByKid: certsByKid,
  });
  assert.equal(resForged.ok, false);
  assert.equal(resForged.error?.reason, 'invalid_signature');

  // 2. Tampered payload (privilege escalation after signing)
  const validToken = signTestJwt(
    privateKeyPemA,
    { alg: 'RS256', kid: 'kid_trusted_1' },
    basePayload
  );
  const [h, , s] = validToken.split('.');
  const tamperedPayload = base64UrlEncode(
    JSON.stringify({ ...basePayload, sub: 'victim_uid', admin: true })
  );
  const resTampered = await verifyFirebaseIdToken(`${h}.${tamperedPayload}.${s}`, {
    nowMs,
    certificatesByKid: certsByKid,
  });
  assert.equal(resTampered.ok, false);
  assert.equal(resTampered.error?.reason, 'invalid_signature');

  // 3. Unsupported algorithm downgrade
  const resAlg = await verifyFirebaseIdToken(
    `${base64UrlEncode(JSON.stringify({ alg: 'HS256', kid: 'kid_trusted_1' }))}.${tamperedPayload}.${s}`,
    { nowMs, certificatesByKid: certsByKid }
  );
  assert.equal(resAlg.ok, false);
  assert.equal(resAlg.error?.reason, 'unsupported_alg');

  // 4. Wrong audience (token from another Firebase project)
  const wrongAud = signTestJwt(
    privateKeyPemA,
    { alg: 'RS256', kid: 'kid_trusted_1' },
    { ...basePayload, aud: 'other-firebase-project' }
  );
  const resAud = await verifyFirebaseIdToken(wrongAud, {
    projectId: 'mimiyou',
    nowMs,
    certificatesByKid: certsByKid,
  });
  assert.equal(resAud.ok, false);
  assert.equal(resAud.error?.reason, 'invalid_audience');

  // 5. Wrong issuer
  const wrongIss = signTestJwt(
    privateKeyPemA,
    { alg: 'RS256', kid: 'kid_trusted_1' },
    { ...basePayload, iss: 'https://evil.example.com/mimiyou' }
  );
  const resIss = await verifyFirebaseIdToken(wrongIss, {
    projectId: 'mimiyou',
    nowMs,
    certificatesByKid: certsByKid,
  });
  assert.equal(resIss.ok, false);
  assert.equal(resIss.error?.reason, 'invalid_issuer');

  // 6. Expired token
  const expired = signTestJwt(
    privateKeyPemA,
    { alg: 'RS256', kid: 'kid_trusted_1' },
    { ...basePayload, exp: nowSec - 120 }
  );
  const resExp = await verifyFirebaseIdToken(expired, {
    nowMs,
    certificatesByKid: certsByKid,
  });
  assert.equal(resExp.ok, false);
  assert.equal(resExp.error?.reason, 'token_expired');

  // 7. Unverified email rejected when requireEmailVerified: true
  const unverifiedEmail = signTestJwt(
    privateKeyPemA,
    { alg: 'RS256', kid: 'kid_trusted_1' },
    { ...basePayload, email_verified: false }
  );
  const resUnverified = await verifyFirebaseIdToken(unverifiedEmail, {
    nowMs,
    requireEmailVerified: true,
    certificatesByKid: certsByKid,
  });
  assert.equal(resUnverified.ok, false);
  assert.equal(resUnverified.error?.reason, 'email_unverified');
});

test('0A-3E Auth PoC 3: probeServerDatabaseCredentials classifies cross-project sandbox ADC 403 boundary accurately', async () => {
  const mockFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith('/project/project-id')) {
      return new Response('ais-us-east1-f78588a7b62b41ada', { status: 200 });
    }
    if (url.endsWith('/service-accounts/default/email')) {
      return new Response(
        'ais-sandbox@ais-us-east1-f78588a7b62b41ada.iam.gserviceaccount.com',
        { status: 200 }
      );
    }
    if (url.endsWith('/service-accounts/default/token')) {
      return new Response(JSON.stringify({ access_token: 'sandbox_adc_tok' }), {
        status: 200,
      });
    }
    if (url.includes('firestore.googleapis.com/v1/projects/mimiyou/databases/memeindex')) {
      return new Response(
        JSON.stringify({ error: { code: 403, message: 'Missing or insufficient permissions.' } }),
        { status: 403 }
      );
    }
    if (url.includes('securetoken@system.gserviceaccount.com')) {
      return new Response(JSON.stringify(certsByKid), {
        status: 200,
        headers: { 'cache-control': 'public, max-age=3600' },
      });
    }
    return new Response('Not Found', { status: 404 });
  };

  const report = await probeServerDatabaseCredentials({
    projectId: 'mimiyou',
    databaseId: 'memeindex',
    env: {},
    fetchImpl: mockFetch,
  });

  assert.equal(report.hasExplicitServiceAccountEnv, false);
  assert.equal(report.metadataServerAvailable, true);
  assert.equal(report.hostGcpProjectId, 'ais-us-east1-f78588a7b62b41ada');
  assert.equal(report.crossProjectSandboxBoundary, true);
  assert.equal(report.adminIamFirestoreAccess, 'denied_403');
  assert.equal(report.secureTokenCertsReachable, true);
  assert.equal(
    report.supportedServerAccessMode,
    'user_delegated_firestore_rest_and_anonymous_public_reads'
  );
});

test('0A-3E Auth PoC 4: createFirestoreRestClient strictly separates anonymous public reads from user-Bearer delegated authorization', async () => {
  const capturedRequests: { url: string; authHeader: string | null; method: string }[] = [];

  const mockFetch: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    capturedRequests.push({
      url: String(input),
      authHeader: headers.get('Authorization'),
      method: init?.method || 'GET',
    });
    return new Response(JSON.stringify({ name: 'doc_ok' }), { status: 200 });
  };

  const client = createFirestoreRestClient({
    projectId: 'mimiyou',
    databaseId: 'memeindex',
    fetchImpl: mockFetch,
  });

  // 1. Public read omits Authorization header completely (request.auth == null in rules)
  const pubRes = await client.getPublicDocument('publications_v2/pub_01');
  assert.equal(pubRes.ok, true);
  assert.equal(pubRes.authorizationMode, 'anonymous_public_read');
  assert.equal(capturedRequests[0].authHeader, null);
  assert.ok(
    capturedRequests[0].url.endsWith(
      '/projects/mimiyou/databases/memeindex/documents/publications_v2/pub_01'
    )
  );

  // 2. User-delegated read forwards exact Bearer ID token
  const userRes = await client.getUserScopedDocument('zines_v2/zine_01', 'user_jwt_abc');
  assert.equal(userRes.ok, true);
  assert.equal(userRes.authorizationMode, 'user_delegated_bearer');
  assert.equal(capturedRequests[1].authHeader, 'Bearer user_jwt_abc');

  // 3. Empty token on user-scoped commit fails closed locally (401) without touching network
  const missingTokenCommit = await client.commitUserScopedWrites([], '');
  assert.equal(missingTokenCommit.ok, false);
  assert.equal(missingTokenCommit.status, 401);
  assert.equal(capturedRequests.length, 2);

  // 4. Path traversal attempt throws immediately
  await assert.rejects(
    () => client.getPublicDocument('publications_v2/../../secrets'),
    /Invalid Firestore document path/
  );
});

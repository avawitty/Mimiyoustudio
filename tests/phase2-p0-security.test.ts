import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {
  createWsTicketService,
  detectForbiddenWsQuerySecrets,
} from '../src/services/wsTicketService';
import { createMimiServer } from '../server';
import { createSharedMemoryDistributedAiUsageBackend } from '../src/services/distributedAiUsageStore';
import type { VerifiedFirebaseCaller } from '../src/services/firestoreV2AuthPoC';

function makeCaller(overrides: Partial<VerifiedFirebaseCaller> = {}): VerifiedFirebaseCaller {
  const nowSec = Math.floor(Date.now() / 1000);
  return {
    authMode: 'server_id_token_verified',
    uid: 'user_ws_01',
    email: 'curator@mimi.you',
    emailVerified: true,
    issuer: 'https://securetoken.google.com/mimiyou',
    audience: 'mimiyou',
    issuedAtSec: nowSec - 10,
    expiresAtSec: nowSec + 3600,
    authTimeSec: nowSec - 10,
    customClaims: { admin: false, role: null },
    rawToken: 'signed.jwt.placeholder',
    ...overrides,
  };
}

test('P0 WS Ticket Service — single-use consumption, replay rejection, cross-path binding, expiry, and revocation', () => {
  let currentMs = 1_700_000_000_000;
  const service = createWsTicketService({
    ttlMs: 30_000,
    maxActivePerUser: 2,
    now: () => currentMs,
  });

  const caller = makeCaller();
  const issuedForWrongPath = service.issueTicket({
    targetPath: '/live-translate',
    caller,
    resolvedTier: 'atelier',
    billingActionRequired: false,
    fundingMode: 'managed',
    hasValidByokKey: false,
    customKey: '',
    targetLang: 'fr',
  });
  assert.ok(issuedForWrongPath.ticket.startsWith('wst_'));

  // Negative: wrong path binding MUST fail and atomically burn the ticket to prevent probing
  const wrongPath = service.consumeTicket(issuedForWrongPath.ticket, '/live');
  assert.equal(wrongPath, null);
  assert.equal(service.consumeTicket(issuedForWrongPath.ticket, '/live-translate'), null);

  // Positive: valid targetPath succeeds once
  const issuedValid = service.issueTicket({
    targetPath: '/live-translate',
    caller,
    resolvedTier: 'atelier',
    billingActionRequired: false,
    fundingMode: 'managed',
    hasValidByokKey: false,
    customKey: '',
    targetLang: 'fr',
  });
  const firstUse = service.consumeTicket(issuedValid.ticket, '/live-translate');
  assert.ok(firstUse);
  assert.equal(firstUse.targetLang, 'fr');
  assert.equal(firstUse.caller.uid, 'user_ws_01');

  // Negative: replay of consumed ticket MUST fail
  const replay = service.consumeTicket(issuedValid.ticket, '/live-translate');
  assert.equal(replay, null);

  // Negative: expired ticket MUST fail
  const expiring = service.issueTicket({
    targetPath: '/live',
    caller,
    resolvedTier: 'atelier',
    billingActionRequired: false,
    fundingMode: 'managed',
    hasValidByokKey: false,
    customKey: '',
  });
  currentMs += 35_000;
  const expiredResult = service.consumeTicket(expiring.ticket, '/live');
  assert.equal(expiredResult, null);

  // Revocation removes all active tickets for a user
  const active = service.issueTicket({
    targetPath: '/live',
    caller,
    resolvedTier: 'atelier',
    billingActionRequired: false,
    fundingMode: 'managed',
    hasValidByokKey: false,
    customKey: '',
  });
  const revokedCount = service.revokeAllForUser(caller.uid);
  assert.equal(revokedCount, 1);
  assert.equal(service.consumeTicket(active.ticket, '/live'), null);
});

test('P0 WS URL Secret Guard — rejects apiKey, token, idToken, and mimiKey query parameters', () => {
  assert.deepEqual(detectForbiddenWsQuerySecrets(new URL('ws://localhost/live?ticket=wst_abc')), []);
  assert.deepEqual(detectForbiddenWsQuerySecrets(new URL('ws://localhost/live?apiKey=AIzaSy123')), ['apiKey']);
  assert.deepEqual(detectForbiddenWsQuerySecrets(new URL('ws://localhost/live?token=eyJabc')), ['token']);
  assert.deepEqual(detectForbiddenWsQuerySecrets(new URL('ws://localhost/live-translate?idToken=eyJabc')), ['idToken']);
  assert.deepEqual(detectForbiddenWsQuerySecrets(new URL('ws://localhost/live?mimiKey=mimi_sov_123')), ['mimiKey']);
});

test('P0 Live Server Integration — rejects unauthenticated /live & /live-translate, blocks URL secrets with 400, and denies cross-path tickets before upstream connect', async () => {
  const caller = makeCaller({ uid: 'live_tester_01' });
  let upstreamConnectCalls = 0;

  const backend = createSharedMemoryDistributedAiUsageBackend();
  const httpServer = await createMimiServer({
    serveFrontend: false,
    aiDistributedBackend: backend,
    commerceDistributedBackend: backend,
    commerceTokenVerifier: async (authHeader?: string | null) => {
      if (authHeader === 'Bearer valid-live-token') {
        return { ok: true, caller };
      }
      return {
        ok: false,
        error: { reason: 'missing_token', message: 'Missing or invalid token' },
      };
    },
    aiClientOverride: {
      live: {
        connect: async () => {
          upstreamConnectCalls += 1;
          return {
            sendRealtimeInput: () => {},
            close: () => {},
          };
        },
      },
    } as any,
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const address = httpServer.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;
  const wsBase = `ws://127.0.0.1:${port}`;

  const connectAndExpectRejection = (url: string): Promise<number> =>
    new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.on('unexpected-response', (_req, res) => {
        ws.terminate();
        resolve(res.statusCode || 0);
      });
      ws.on('open', () => {
        ws.close();
        reject(new Error(`Expected upgrade rejection for ${url}, but connection opened`));
      });
      ws.on('error', () => {
        // Handled by unexpected-response
      });
    });

  try {
    // 1. Unauthenticated /api/realtime/ws-ticket MUST return 401
    const unauthTicketRes = await fetch(`${baseUrl}/api/realtime/ws-ticket`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetPath: '/live-translate', targetLang: 'es' }),
    });
    assert.equal(unauthTicketRes.status, 401);

    // 2. Unauthenticated /live AND /live-translate MUST reject with 401 before upstream connect
    assert.equal(await connectAndExpectRejection(`${wsBase}/live`), 401);
    assert.equal(await connectAndExpectRejection(`${wsBase}/live-translate`), 401);

    // 3. Query-parameter secrets (?apiKey=, ?token=) MUST reject with 400
    assert.equal(await connectAndExpectRejection(`${wsBase}/live?apiKey=AIzaFakeSecret12345`), 400);
    assert.equal(
      await connectAndExpectRejection(`${wsBase}/live-translate?token=eyJFakeJwt&targetLang=fr`),
      400
    );
    assert.equal(upstreamConnectCalls, 0, 'Upstream AI live.connect must NEVER run before auth & validation');

    // 4. Authenticated ticket minting returns opaque single-use ticket (never echoes token)
    const ticketRes = await fetch(`${baseUrl}/api/realtime/ws-ticket`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-live-token',
      },
      body: JSON.stringify({ targetPath: '/live-translate', targetLang: 'ja' }),
    });
    assert.equal(ticketRes.status, 200);
    const ticketJson = (await ticketRes.json()) as { ticket: string; targetPath: string };
    assert.ok(ticketJson.ticket.startsWith('wst_'));
    assert.equal(ticketJson.targetPath, '/live-translate');

    // 5. Cross-path ticket misuse (/live-translate ticket sent to /live) MUST reject with 401
    assert.equal(
      await connectAndExpectRejection(`${wsBase}/live?ticket=${encodeURIComponent(ticketJson.ticket)}`),
      401
    );
    assert.equal(upstreamConnectCalls, 0);
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }
});

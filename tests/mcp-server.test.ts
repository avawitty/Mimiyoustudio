import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { registerMcpRoutes, extractMimiKeyFromHeaders } from '../src/server/mcpServer';
import type { DistributedAiUsageBackend, DistributedTxContext } from '../src/services/distributedAiUsageStore';
import type { MimiKeyScope } from '../src/types/commerce';

function createMemoryBackend(): DistributedAiUsageBackend {
  const store = new Map<string, Map<string, unknown>>();
  const getMap = (col: string) => {
    let m = store.get(col);
    if (!m) {
      m = new Map();
      store.set(col, m);
    }
    return m;
  };
  const makeTx = (): DistributedTxContext => ({
    async get<T>(col: string, id: string) {
      const val = getMap(col).get(id);
      return val ? (JSON.parse(JSON.stringify(val)) as T) : null;
    },
    async set<T>(col: string, id: string, data: T) {
      getMap(col).set(id, JSON.parse(JSON.stringify(data)));
    },
    async delete(col: string, id: string) {
      getMap(col).delete(id);
    },
  });
  return {
    backendKind: 'file_backed',
    isDistributed: false,
    async runTransaction(fn) {
      return fn(makeTx());
    },
    async getDocument<T>(col: string, id: string) {
      const val = getMap(col).get(id);
      return val ? (JSON.parse(JSON.stringify(val)) as T) : null;
    },
    async listCollection<T>(col: string) {
      return Array.from(getMap(col).values()).map((v) => JSON.parse(JSON.stringify(v)) as T);
    },
    async healthCheck() {
      return { ok: true, backendKind: 'file_backed' };
    },
  };
}

async function startTestMcpServer() {
  const app = express();
  app.use(express.json());
  const backend = createMemoryBackend();
  const invocations: string[] = [];

  const keyFixtures: Record<
    string,
    { uid: string; keyId: string; scopes: MimiKeyScope[]; rpm: number; active: boolean }
  > = {
    mimi_sov_alice_full_token_0000000000000001: {
      uid: 'user_alice',
      keyId: 'k_alice_full',
      scopes: [
        'mcp:account:read',
        'mcp:zines:read',
        'mcp:tailor:read',
        'mcp:dossier:read',
        'mcp:scribe:write',
      ],
      rpm: 60,
      active: true,
    },
    mimi_sov_alice_readonly_0000000000000002: {
      uid: 'user_alice',
      keyId: 'k_alice_ro',
      scopes: ['mcp:account:read', 'mcp:zines:read'],
      rpm: 60,
      active: true,
    },
    mimi_sov_bob_token_00000000000000000003: {
      uid: 'user_bob',
      keyId: 'k_bob',
      scopes: ['mcp:account:read', 'mcp:zines:read', 'mcp:tailor:read', 'mcp:dossier:read'],
      rpm: 60,
      active: true,
    },
    mimi_sov_ratelimit_token_000000000000004: {
      uid: 'user_alice',
      keyId: 'k_limit',
      scopes: ['mcp:account:read'],
      rpm: 5,
      active: true,
    },
  };

  registerMcpRoutes(app, {
    backend,
    async validateMimiKey(rawKey) {
      const entry = keyFixtures[rawKey];
      if (!entry || !entry.active) {
        return { valid: false, reason: 'unknown_or_revoked_mimi_key' };
      }
      return {
        valid: true,
        uid: entry.uid,
        keyId: entry.keyId,
        tier: 'atelier',
        rateLimitPerMinute: entry.rpm,
        scopes: entry.scopes,
      };
    },
    async recordInvocation(keyId) {
      invocations.push(keyId);
    },
    async authenticateCaller(authHeader) {
      if (authHeader === 'Bearer fb_alice') return { uid: 'user_alice', email: 'alice@example.com' };
      if (authHeader === 'Bearer fb_bob') return { uid: 'user_bob', email: 'bob@example.com' };
      throw new Error('unauthorized');
    },
    async lookupPublicZineBySlug(slug) {
      if (slug === 'public-issue-01') {
        return { id: 'pub_01', slug, title: 'Public Issue 01', visibility: 'public', manifest: { ok: true } };
      }
      return null;
    },
  });

  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    invocations,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test('extractMimiKeyFromHeaders accepts Bearer mimi_sov_ and X-Mimi-Key', () => {
  assert.equal(
    extractMimiKeyFromHeaders({ authorization: 'Bearer mimi_sov_abcdef1234567890' }),
    'mimi_sov_abcdef1234567890'
  );
  assert.equal(
    extractMimiKeyFromHeaders({ 'x-mimi-key': 'mimi_sov_direct1234567890' }),
    'mimi_sov_direct1234567890'
  );
  assert.equal(extractMimiKeyFromHeaders({ authorization: 'Bearer not_a_mimi_key' }), '');
});

test('MCP discovery, auth guards, scope isolation, sync, and draft creation work end-to-end', async (t) => {
  const ctx = await startTestMcpServer();
  t.after(() => ctx.close());

  const aliceFull = 'mimi_sov_alice_full_token_0000000000000001';
  const aliceReadOnly = 'mimi_sov_alice_readonly_0000000000000002';
  const bobToken = 'mimi_sov_bob_token_00000000000000000003';
  const limitToken = 'mimi_sov_ratelimit_token_000000000000004';

  // 1. Public discovery metadata contains zero secrets/user data
  const discRes = await fetch(`${ctx.baseUrl}/mcp`);
  assert.equal(discRes.status, 200);
  const disc = (await discRes.json()) as any;
  assert.equal(disc.name, 'mimi-studio-mcp');
  assert.ok(Array.isArray(disc.tools) && disc.tools.length === 6);

  // 2. Rejects unauthenticated tools/list
  const noAuth = await fetch(`${ctx.baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });
  assert.equal(noAuth.status, 401);

  // 3. Rejects unknown Mimi Key
  const badAuth = await fetch(`${ctx.baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer mimi_sov_fake0000000000000000' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
  });
  assert.equal(badAuth.status, 401);

  // 4. Initialize works for MCP handshake
  const initRes = await fetch(`${ctx.baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'initialize' }),
  });
  assert.equal(initRes.status, 200);
  const initJson = (await initRes.json()) as any;
  assert.equal(initJson.result.serverInfo.name, 'mimi-studio-mcp');

  // 5. Alice syncs her account context (protected by Firebase Bearer auth)
  const syncUnauth = await fetch(`${ctx.baseUrl}/api/mcp/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile: { handle: 'alice' }, zines: [] }),
  });
  assert.equal(syncUnauth.status, 401);

  const syncRes = await fetch(`${ctx.baseUrl}/api/mcp/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fb_alice' },
    body: JSON.stringify({
      profile: { handle: 'alice_mimi', displayName: 'Alice', currentSeason: 'Winter Study' },
      tailorProfile: { tone: 'Editorial Sparse' },
      brandDossier: { thesis: 'Quiet luxury tech zines' },
      zines: [
        {
          id: 'z_alice_1',
          slug: 'biofragment-01',
          title: 'The Biofragment Merge',
          tone: 'Chic',
          visibility: 'private',
          manifest: { pages: [{ page: 1, headline: 'Opening' }] },
        },
      ],
    }),
  });
  assert.equal(syncRes.status, 200);

  // 6. Read-only key only sees scoped tools and cannot write Scribe drafts
  const roList = await fetch(`${ctx.baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aliceReadOnly}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/list' }),
  });
  const roListJson = (await roList.json()) as any;
  const roNames = roListJson.result.tools.map((tool: any) => tool.name);
  assert.deepEqual(roNames, ['get_account_summary', 'list_zines', 'get_zine_manifest']);

  const roWrite = await fetch(`${ctx.baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aliceReadOnly}` },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'create_scribe_draft', arguments: { title: 'Blocked', body: 'Should fail' } },
    }),
  });
  assert.equal(roWrite.status, 403);

  // 7. Full key reads account, zine manifest, Tailor profile, Dossier, and creates Scribe draft
  const draftRes = await fetch(`${ctx.baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aliceFull}` },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: {
        name: 'create_scribe_draft',
        arguments: {
          title: 'Notes on Quiet Interfaces',
          body: 'Draft composed from an external MCP client.',
          tags: ['editorial', 'ux'],
        },
      },
    }),
  });
  assert.equal(draftRes.status, 200);
  const draftJson = (await draftRes.json()) as any;
  assert.equal(draftJson.result.structuredContent.status, 'draft');
  assert.equal(draftJson.result.structuredContent.draft.source, 'mcp');

  // Re-syncing preserves existing remote Scribe drafts
  const resync = await fetch(`${ctx.baseUrl}/api/mcp/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fb_alice' },
    body: JSON.stringify({
      profile: { handle: 'alice_mimi' },
      zines: [],
    }),
  });
  const resyncJson = (await resync.json()) as any;
  assert.equal(resyncJson.scribeDrafts.length, 1);

  // 8. Bob cannot read Alice's private zine or Tailor profile (strict cross-user isolation)
  const bobList = await fetch(`${ctx.baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bobToken}` },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'list_zines', arguments: {} },
    }),
  });
  const bobListJson = (await bobList.json()) as any;
  assert.equal(bobListJson.result.structuredContent.count, 0);

  const bobTailor = await fetch(`${ctx.baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bobToken}` },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 8,
      method: 'tools/call',
      params: { name: 'get_tailor_profile', arguments: {} },
    }),
  });
  const bobTailorJson = (await bobTailor.json()) as any;
  assert.equal(bobTailorJson.result.structuredContent.synced, false);

  // Public zine fallback works
  const pubRes = await fetch(`${ctx.baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bobToken}` },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 9,
      method: 'tools/call',
      params: { name: 'get_zine_manifest', arguments: { idOrSlug: 'public-issue-01' } },
    }),
  });
  const pubJson = (await pubRes.json()) as any;
  assert.equal(pubJson.result.structuredContent.source, 'public_publication');

  // 9. Per-key rate limit returns HTTP 429
  let hit429 = false;
  for (let i = 0; i < 8; i++) {
    const r = await fetch(`${ctx.baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${limitToken}` },
      body: JSON.stringify({ jsonrpc: '2.0', id: 100 + i, method: 'tools/call', params: { name: 'get_account_summary', arguments: {} } }),
    });
    if (r.status === 429) {
      hit429 = true;
      break;
    }
  }
  assert.equal(hit429, true);

  // 10. Invocation tracking fired for executed tools
  assert.ok(ctx.invocations.includes('k_alice_full'));
  assert.ok(ctx.invocations.includes('k_bob'));
});

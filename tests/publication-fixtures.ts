import { createMimiServer as createServer } from '../server';
import { createSharedMemoryDistributedAiUsageBackend, createFileBackedDistributedAiUsageBackend } from '../src/services/distributedAiUsageStore';
import { encodeRecordPayload } from '../src/services/recordPayload';
import type { TokenVerificationResult } from '../src/services/firestoreV2AuthPoC';

// Explicit fixture authentication/canonical records, never bypasses in application code.
const servers: Array<{ server: Awaited<ReturnType<typeof createServer>>; backend: ReturnType<typeof createSharedMemoryDistributedAiUsageBackend> }> = [];
export const fixtureVerifier = async (header?: string | null): Promise<TokenVerificationResult> => {
  if (!header?.startsWith('Bearer fixture:')) return { ok: false, error: { reason: 'missing_token', message: 'Missing fixture authentication' } };
  const uid = header.slice('Bearer fixture:'.length);
  return { ok: true, caller: { uid, email: `${uid}@example.org`, emailVerified: true, authMode: 'server_id_token_verified',
    issuer: 'https://securetoken.google.com/mimiyou', audience: 'mimiyou', issuedAtSec: 1, expiresAtSec: 9999999999, authTimeSec: 1, rawToken: 'fixture', customClaims: { admin: false, role: null } } };
};
export async function createPublicationFixtureServer(options: Parameters<typeof createServer>[0] = {}) {
  const backend = options?.publicationStorePath ? createFileBackedDistributedAiUsageBackend(options.publicationStorePath) : createSharedMemoryDistributedAiUsageBackend();
  const server = await createServer({ ...options, publicationDistributedBackend: backend, publicationTokenVerifier: fixtureVerifier });
  servers.push({ server, backend });
  return server;
}
export async function publishFixture(url: string, options: RequestInit) {
  const body = JSON.parse(String(options.body));
  const { port } = new URL(url);
  const target = servers.find(({ server }) => { const address = server.address(); return address && typeof address !== 'string' && String(address.port) === port; });
  if (!target) throw new Error('Publication fixture server not registered');
  const owner = body.zine.userId && body.zine.userId !== 'public_edition' ? body.zine.userId : 'fixture_owner';
  const changeId = crypto.randomUUID();
  if (body.visibility !== 'private') {
    const source = { ...body.zine, userId: owner };
    const payload = await encodeRecordPayload(source, async () => { throw new Error('Fixture must use inline source payload'); });
    await target.backend.runTransaction(tx => tx.set(`users/${owner}/records/issues/items`, source.id,
      { ownerId: owner, changeId, deleted: false, payload }));
  }
  return fetch(url, { ...options, headers: { ...options.headers, Authorization: `Bearer fixture:${owner}` },
    body: JSON.stringify({ ...body, sourceChangeId: changeId, approvedForPublication: true }) });
}

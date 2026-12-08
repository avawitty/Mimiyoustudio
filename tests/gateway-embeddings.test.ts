import test from 'node:test';
import assert from 'node:assert/strict';
import { createGatewayEmbeddingClient, gatewayEmbeddingInputs, GATEWAY_EMBEDDING_MODEL } from '../src/server/gatewayEmbeddings';

const request = { model: 'gemini-embedding-2', contents: ['Wool', 'Stone'] };
const vector = (first: number) => Array.from({ length: 3072 }, (_, i) => i === 0 ? first : 0.01);
const ok = () => Response.json({ model: GATEWAY_EMBEDDING_MODEL, data: [{ index: 1, embedding: vector(2) }, { index: 0, embedding: vector(1) }], usage: { prompt_tokens: 12, total_tokens: 12 } });

test('Premium preserves healthy native embeddings exactly; no Gateway dispatch', async () => {
  const result = { embeddings: [{ values: [1, 2] }] };
  const client = createGatewayEmbeddingClient({ baseline: false, credential: 'fixture', getGemini: () => ({ models: { embedContent: async (actual: any) => { assert.equal(actual, request); return result; } } }), fetchFn: async () => assert.fail() });
  assert.equal(await client(request), result);
});

test('Premium depletion uses identical Gemini embedding model, default native dimensions and stable batch order', async () => {
  let calls = 0;
  const client = createGatewayEmbeddingClient({ baseline: false, credential: 'fixture-project-oidc',
    getGemini: () => ({ models: { embedContent: async () => { calls++; throw { status: 402 }; } } }),
    fetchFn: async (url, init) => {
      assert.equal(url, 'https://ai-gateway.vercel.sh/v1/embeddings');
      assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer fixture-project-oidc');
      const body = JSON.parse(String(init?.body));
      assert.deepEqual(body.input, ['Wool', 'Stone']);
      assert.equal(body.model, GATEWAY_EMBEDDING_MODEL);
      assert.equal(body.dimensions, 3072);
      assert.equal(body.encoding_format, 'float');
      return ok();
    },
  });
  const result = await client(request);
  assert.equal(result.embeddings[0].values[0], 1);
  assert.equal(result.embeddings[1].values[0], 2);
  assert.equal(result.embeddings[0].values.length, 3072);
  assert.equal(result.mimiEmbeddingModel, GATEWAY_EMBEDDING_MODEL);
  await client(request);
  assert.equal(calls, 1);
});

test('Baseline uses Gateway; no text truncation or concatenation across content items', async () => {
  const input = { model: 'gemini-embedding-2', contents: [{ parts: [{ text: 'Full first source' }, { text: 'Second paragraph' }] }, { parts: [{ text: 'Another source' }] }] };
  assert.deepEqual(gatewayEmbeddingInputs(input), ['Full first source\nSecond paragraph', 'Another source']);
  const client = createGatewayEmbeddingClient({ baseline: true, credential: 'fixture', getGemini: () => assert.fail(), fetchFn: async () => ok() });
  assert.equal((await client(input)).embeddings.length, 2);
});

test('Rejects incomplete, different-model, malformed, nonfinite and wrong-dimension vectors', async () => {
  for (const data of [
    { data: [{ index: 0, embedding: vector(1) }] },
    { model: 'other-embedding-model', data: [{ index: 0, embedding: vector(1) }, { index: 1, embedding: vector(2) }] },
    { data: [{ index: 0, embedding: [1, 2] }, { index: 1, embedding: [2, 3] }] },
    { data: [{ index: 0, embedding: vector(1) }, { index: 0, embedding: vector(2) }] },
    { data: [{ index: 0, embedding: Array(3072).fill(null) }, { index: 1, embedding: vector(2) }] },
    { data: [{ index: 0, embedding: Array(3072).fill(0) }, { index: 1, embedding: vector(2) }] },
  ]) {
    const client = createGatewayEmbeddingClient({ baseline: true, credential: 'fixture', getGemini: () => assert.fail(), fetchFn: async () => Response.json(data) });
    await assert.rejects(client(request));
  }
});

test('Multimodal input and unverified task/dimension options do not silently become text-only vectors', async () => {
  for (const req of [
    { model: 'gemini-embedding-2', contents: [{ parts: [{ text: 'caption' }, { inlineData: { mimeType: 'image/png', data: 'aGVsbG8=' } }] }] },
    { ...request, config: { taskType: 'RETRIEVAL_QUERY' } },
    { ...request, model: 'different-model' },
  ]) {
    const client = createGatewayEmbeddingClient({ baseline: true, credential: 'fixture', getGemini: () => assert.fail(), fetchFn: async () => assert.fail() });
    await assert.rejects(client(req), error => (error as any).code === 'GATEWAY_EMBEDDING_UNSUPPORTED');
  }
});

test('Budget failures stop without another provider/model and do not leak raw messages', async t => {
  t.mock.method(console, 'warn', () => {});
  let calls = 0;
  const client = createGatewayEmbeddingClient({ baseline: true, credential: 'fixture', getGemini: () => assert.fail(), fetchFn: async () => { calls++; return Response.json({ error: { message: 'private source text', code: 'budget_exceeded' } }, { status: 402 }); } });
  for (let i = 0; i < 2; i++) await assert.rejects(client(request), error => { assert.equal((error as any).code, 'GATEWAY_CREDITS_OR_BUDGET'); assert.doesNotMatch((error as Error).message, /private source/); return true; });
  assert.equal(calls, 1);
});

test('Invalid direct credentials and cancellation do not activate a Gateway request', async () => {
  const client = createGatewayEmbeddingClient({ baseline: false, credential: 'fixture', getGemini: () => ({ models: { embedContent: async () => { throw { status: 401 }; } } }), fetchFn: async () => assert.fail() });
  await assert.rejects(client(request), error => (error as any).status === 401);
  const cancelled = createGatewayEmbeddingClient({ baseline: true, credential: 'fixture', isAborted: () => true, getGemini: () => assert.fail(), fetchFn: async () => assert.fail() });
  await assert.rejects(cancelled(request), error => (error as any).code === 'REQUEST_CANCELLED');
});

test('Cancellation while native embeddings are pending prevents Gateway backup', async () => {
  let aborted = false;
  let rejectNative!: (error: unknown) => void;
  const native = new Promise((_resolve, reject) => { rejectNative = reject; });
  const client = createGatewayEmbeddingClient({
    baseline: false, credential: 'fixture', isAborted: () => aborted,
    getGemini: () => ({ models: { embedContent: () => native } }),
    fetchFn: async () => assert.fail('Cancelled request must not dispatch Gateway backup'),
  });
  const pending = client(request);
  aborted = true;
  rejectNative({ status: 503 });
  await assert.rejects(pending, error => (error as any).code === 'REQUEST_CANCELLED');
});

test('Paid Gateway primary embeddings retain model and dimensions without direct Gemini dispatch', async () => {
  const client = createGatewayEmbeddingClient({ baseline: false, preferGateway: true, credential: 'fixture',
    getGemini: () => assert.fail('Paid primary must use Gateway directly'), fetchFn: async () => ok() });
  const result = await client(request);
  assert.equal(result.mimiEmbeddingModel, GATEWAY_EMBEDDING_MODEL);
  assert.equal(result.embeddings[0].values.length, 3072);
});

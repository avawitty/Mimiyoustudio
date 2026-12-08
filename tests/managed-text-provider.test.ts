import test from 'node:test';
import assert from 'node:assert/strict';
import { redactSecrets } from '../src/services/aiAccessControl';
import { createManagedTextClient, GroqTextError, GROQ_TEXT_MODEL, matchesTextSchema, toGroqMessages } from '../src/server/managedTextProvider';

const request = { model: 'gemini-4-argon', contents: [{ role: 'user', parts: [{ text: 'Wool and stone' }] }], config: { systemInstruction: 'Mimi editorial constitution' } };
const completed = (text = 'A complete editorial answer.') => Response.json({ choices: [{ finish_reason: 'stop', message: { content: text } }], usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 } });

test('Premium keeps the original Gemini request and does not contact Groq when healthy', async () => {
  let groqCalls = 0;
  const expected = { text: 'Gemini original' };
  const client = createManagedTextClient({ baseline: false, apiKey: 'fixture-only',
    getGemini: () => ({ models: { generateContent: async (actual: any) => { assert.equal(actual, request); return expected; } } }),
    fetchFn: async () => { groqCalls++; return completed(); },
  });
  assert.equal(await client.models.generateContent(request), expected);
  assert.equal(groqCalls, 0);
});

test('Premium credit depletion, rate limiting, and outages use a request-local Groq backup', async () => {
  for (const status of [402, 408, 429, 500, 502, 503, 504]) {
    let geminiCalls = 0;
    let groqCalls = 0;
    const client = createManagedTextClient({ baseline: false, apiKey: 'fixture-only',
      getGemini: () => ({ models: { generateContent: async () => { geminiCalls++; throw { status }; } } }),
      fetchFn: async (_url, init) => {
        groqCalls++;
        const body = JSON.parse(String(init?.body));
        assert.equal(body.model, 'openai/gpt-oss-20b');
        assert.equal(body.messages[0].content, request.config.systemInstruction);
        return completed();
      },
    });
    const result = await client.models.generateContent(request);
    assert.equal(result.mimiRouting.model, GROQ_TEXT_MODEL);
    assert.equal(result.mimiRouting.fallback, true);
    assert.equal(result.usageMetadata.candidatesTokenCount, 50);
    await client.models.generateContent(request);
    assert.equal(geminiCalls, 1);
    assert.equal(groqCalls, 2);
  }
});

test('Authentication, permission, invalid-request errors and safety responses do not trigger backup', async () => {
  for (const status of [400, 401, 403, 404]) {
    const client = createManagedTextClient({ baseline: false, apiKey: 'fixture-only',
      getGemini: () => ({ models: { generateContent: async () => { throw { status }; } } }),
      fetchFn: async () => { assert.fail('Must not bypass rejection'); },
    });
    await assert.rejects(client.models.generateContent(request), error => (error as any).status === status);
  }
});

test('Baseline uses Groq directly; quota failure is cached and never falls through to paid Gemini', async () => {
  let calls = 0;
  const client = createManagedTextClient({ baseline: true, apiKey: 'fixture-only',
    getGemini: () => { assert.fail('Baseline may not silently spend on Gemini'); },
    fetchFn: async () => { calls++; return new Response('private upstream body', { status: 429 }); },
  });
  for (let i = 0; i < 3; i++) await assert.rejects(client.models.generateContent(request), error => {
    assert.ok(error instanceof GroqTextError);
    assert.equal(error.status, 429);
    assert.equal(error.code, 'GROQ_RATE_LIMITED');
    assert.doesNotMatch(error.message, /private upstream body/);
    return true;
  });
  assert.equal(calls, 1);
});

test('Chat history preserves user/model roles; media and tool inputs are never discarded', async () => {
  assert.deepEqual(toGroqMessages({ contents: [{ role: 'user', parts: [{ text: 'hello' }] }, { role: 'model', parts: [{ text: 'reply' }] }] }), [
    { role: 'user', content: 'hello' }, { role: 'assistant', content: 'reply' },
  ]);
  for (const unsupported of [
    { contents: [{ parts: [{ inlineData: { data: 'private-image' } }] }] },
    { ...request, config: { tools: [{ googleSearch: {} }] } },
    { ...request, config: { responseModalities: ['AUDIO'] } },
  ]) {
    const client = createManagedTextClient({ baseline: true, apiKey: 'fixture-only', getGemini: () => assert.fail(), fetchFn: async () => assert.fail() });
    await assert.rejects(client.models.generateContent(unsupported), error => (error as GroqTextError).code === 'GROQ_TEXT_ONLY');
  }
});

test('Groq structured output keeps required fields and rejects malformed, missing, blank and truncated content', async () => {
  const structured = { ...request, config: { ...request.config, responseMimeType: 'application/json', responseSchema: {
    type: 'OBJECT', properties: { title: { type: 'STRING' }, pages: { type: 'ARRAY', items: { type: 'OBJECT', properties: { body: { type: 'STRING' } }, required: ['body'] } } }, required: ['title', 'pages'],
  } } };
  for (const content of [' ', '{', '{}', '{"title":3,"pages":[]}', '{"title":"Yes","pages":[{}]}']) {
    const client = createManagedTextClient({ baseline: true, apiKey: 'fixture-only', getGemini: () => assert.fail(), fetchFn: async () => completed(content) });
    await assert.rejects(client.models.generateContent(structured), GroqTextError);
  }
  const client = createManagedTextClient({ baseline: true, apiKey: 'fixture-only', getGemini: () => assert.fail(), fetchFn: async (_url, init) => {
    const payload = JSON.parse(String(init?.body));
    assert.equal(payload.response_format.json_schema.schema.type, 'object');
    assert.deepEqual(payload.response_format.json_schema.schema.required, ['title', 'pages']);
    return completed('{"title":"Yes","pages":[{"body":"Editorial copy"}]}');
  } });
  assert.equal((await client.models.generateContent(structured)).mimiRouting.fallback, false);
  const truncated = createManagedTextClient({ baseline: true, apiKey: 'fixture-only', getGemini: () => assert.fail(), fetchFn: async () => Response.json({ choices: [{ finish_reason: 'length', message: { content: '{"title":"Yes","pages":[]}' } }] }) });
  await assert.rejects(truncated.models.generateContent(structured), GroqTextError);
  assert.equal(matchesTextSchema(2.5, { type: 'INTEGER' }), false);
});

test('Cancellation before dispatch performs no provider calls', async () => {
  const client = createManagedTextClient({ baseline: false, apiKey: 'fixture-only', isAborted: () => true, getGemini: () => assert.fail(), fetchFn: async () => assert.fail() });
  await assert.rejects(client.models.generateContent(request), error => (error as GroqTextError).code === 'REQUEST_CANCELLED');
});

test('Groq token-shaped strings are redacted from generic provider errors', () => {
  const fixtureToken = 'gsk_' + 'fixtureonlynotarealcredential';
  assert.doesNotMatch(redactSecrets('Provider error: ' + fixtureToken), /fixtureonlynotarealcredential/);
});

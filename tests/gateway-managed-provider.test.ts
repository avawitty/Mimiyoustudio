import test from 'node:test';
import assert from 'node:assert/strict';
import { createGatewayManagedClient, GatewayManagedError, gatewayFailure, gatewayMessages, GATEWAY_BASELINE_MODEL } from '../src/server/gatewayManagedProvider';

const request = { model: 'gemini-4-argon', contents: [{ role: 'user', parts: [{ text: 'Full editorial inquiry' }] }],
  config: { systemInstruction: 'Original Mimi constitution', thinkingConfig: { thinkingLevel: 'HIGH' } } };
const completed = (text = 'A full editorial answer.') => Response.json({ choices: [{ finish_reason: 'stop', message: { content: text } }], usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 } });

test('Healthy premium keeps original Gemini prompt and SDK request unchanged', async () => {
  const expected = { text: 'Original Gemini answer' };
  const client = createGatewayManagedClient({ baseline: false, credential: 'fixture-oidc',
    getGemini: () => ({ models: { generateContent: async (actual: any) => { assert.equal(actual, request); return expected; } } }),
    fetchFn: async () => assert.fail('Healthy premium must not use Gateway'),
  });
  assert.equal(await client.models.generateContent(request), expected);
});

test('Premium 402/429/timeouts/availability errors use same Gemini model on Gateway, without compacting', async () => {
  for (const status of [402, 408, 429, 500, 502, 503, 504]) {
    let geminiCalls = 0;
    const client = createGatewayManagedClient({ baseline: false, credential: 'fixture-project-oidc',
      getGemini: () => ({ models: { generateContent: async () => { geminiCalls++; throw { status }; } } }),
      fetchFn: async (url, init) => {
        assert.equal(url, 'https://ai-gateway.vercel.sh/v1/chat/completions');
        assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer fixture-project-oidc');
        const body = JSON.parse(String(init?.body));
        assert.equal(body.model, 'google/gemini-4-argon');
        assert.equal(body.providerOptions.google.thinkingConfig.thinkingLevel, 'high');
        assert.equal(body.providerOptions.vertex.thinkingConfig.thinkingLevel, 'high');
        assert.equal(body.messages[0].content, request.config.systemInstruction);
        assert.equal(body.messages[1].content[0].text, request.contents[0].parts[0].text);
        return completed();
      },
    });
    const output = await client.models.generateContent(request);
    assert.equal(output.mimiRouting.provider, 'vercel-ai-gateway');
    assert.equal(output.mimiRouting.fallback, true);
    await client.models.generateContent(request);
    assert.equal(geminiCalls, 1, 'Switch is per HTTP request, not repeated direct calls');
  }
});

test('Baseline Gateway preserves long instructions, selected context and schema above the old Groq guard', async () => {
  const longText = 'Cultural source and material reference. '.repeat(1500);
  const schema = { type: 'OBJECT', properties: { title: { type: 'STRING' } }, required: ['title'] };
  const client = createGatewayManagedClient({ baseline: true, credential: 'fixture-oidc', getGemini: () => assert.fail(),
    fetchFn: async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, GATEWAY_BASELINE_MODEL);
      assert.equal(body.messages[1].content, longText);
      assert.equal(body.response_format.json_schema.schema.type, 'object');
      assert.deepEqual(body.response_format.json_schema.schema.required, ['title']);
      assert.equal(body.max_tokens, 16384);
      return completed('{"title":"A complete issue"}');
    },
  });
  const output = await client.models.generateContent({ ...request, contents: longText, config: { ...request.config, responseMimeType: 'application/json', responseSchema: schema } });
  assert.equal(output.mimiRouting.reason, 'baseline');
  assert.equal((output.mimiRouting as any).edition, undefined);
});

test('Images and PDF bytes reach Gateway intact; unsupported formats are never silently omitted', () => {
  const messages = gatewayMessages({ contents: [{ role: 'user', parts: [
    { text: 'Compare both sources' }, { inlineData: { mimeType: 'image/png', data: 'fixture-image-bytes' } },
    { inlineData: { mimeType: 'application/pdf', data: 'fixture-pdf-bytes' } },
  ] }] });
  assert.equal(messages[0].content[1].image_url.url, 'data:image/png;base64,fixture-image-bytes');
  assert.equal(messages[0].content[2].file.file_data, 'data:application/pdf;base64,fixture-pdf-bytes');
  for (const mimeType of ['video/mp4', 'audio/wav', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']) {
    assert.throws(() => gatewayMessages({ contents: [{ parts: [{ inlineData: { mimeType, data: 'do-not-drop' } }] }] }), GatewayManagedError);
  }
  assert.throws(() => gatewayMessages({ ...request, config: { tools: [{ googleSearch: {} }] } }), GatewayManagedError);
});

test('Native tool/media behavior is unchanged on healthy direct premium Gemini', async () => {
  const toolRequest = { ...request, config: { tools: [{ googleSearch: {} }] } };
  const client = createGatewayManagedClient({ baseline: false, credential: 'fixture', getGemini: () => ({ models: { generateContent: async (actual: any) => { assert.equal(actual, toolRequest); return { text: 'Grounded Gemini' }; } } }), fetchFn: async () => assert.fail() });
  assert.equal((await client.models.generateContent(toolRequest)).text, 'Grounded Gemini');
});

test('No fallback on Gemini auth/safety/request rejection; no dispatch after cancellation or without OIDC', async () => {
  for (const status of [400, 401, 403, 404]) {
    const client = createGatewayManagedClient({ baseline: false, credential: 'fixture', getGemini: () => ({ models: { generateContent: async () => { throw { status }; } } }), fetchFn: async () => assert.fail() });
    await assert.rejects(client.models.generateContent(request), error => (error as any).status === status);
  }
  const missing = createGatewayManagedClient({ baseline: true, credential: '', getGemini: () => assert.fail(), fetchFn: async () => assert.fail() });
  await assert.rejects(missing.models.generateContent(request), error => (error as GatewayManagedError).code === 'GATEWAY_AUTH_MISSING');
  const cancelled = createGatewayManagedClient({ baseline: true, credential: 'fixture', isAborted: () => true, getGemini: () => assert.fail(), fetchFn: async () => assert.fail() });
  await assert.rejects(cancelled.models.generateContent(request), error => (error as GatewayManagedError).code === 'REQUEST_CANCELLED');
});

test('Gateway credit/budget errors stop without paid retries, and upstream raw errors never escape', async t => {
  t.mock.method(console, 'warn', () => {});
  for (const [status, expected] of [[402, 'GATEWAY_CREDITS_OR_BUDGET'], [401, 'GATEWAY_AUTH_FAILED'], [413, 'GATEWAY_INPUT_LIMIT'], [429, 'GATEWAY_RATE_LIMITED'], [400, 'GATEWAY_REQUEST_REJECTED']] as const) {
    const error = await gatewayFailure(Response.json({ error: { code: 'private-secret-code', message: 'private prompt/credential' } }, { status }));
    assert.equal(error.code, expected);
    assert.notEqual(error.status, 413);
    assert.doesNotMatch(error.message, /private/);
  }
  let calls = 0;
  const client = createGatewayManagedClient({ baseline: true, credential: 'fixture', getGemini: () => assert.fail(), fetchFn: async () => { calls++; return Response.json({}, { status: 402 }); } });
  await assert.rejects(client.models.generateContent(request), GatewayManagedError);
  await assert.rejects(client.models.generateContent(request), GatewayManagedError);
  assert.equal(calls, 1);
});

test('Incomplete, refused and malformed structured Gateway output is not accepted as completed work', async () => {
  const structured = { ...request, config: { responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { title: { type: 'STRING' } }, required: ['title'] } } };
  for (const text of [' ', '{', '{}', '{"title":3}']) {
    const client = createGatewayManagedClient({ baseline: true, credential: 'fixture', getGemini: () => assert.fail(), fetchFn: async () => completed(text) });
    await assert.rejects(client.models.generateContent(structured), GatewayManagedError);
  }
  const truncated = createGatewayManagedClient({ baseline: true, credential: 'fixture', getGemini: () => assert.fail(), fetchFn: async () => Response.json({ choices: [{ finish_reason: 'length', message: { content: '{"title":"ok"}' } }] }) });
  await assert.rejects(truncated.models.generateContent(structured), GatewayManagedError);
});

test('Gateway image fallback preserves references, aspect ratio and resolution with image output decoding', async () => {
  const imageRequest = { model: 'gemini-3-pro-image', contents: { parts: [
    { text: 'Create a faithful editorial plate' }, { inlineData: { mimeType: 'image/png', data: 'aGVsbG8=' } },
  ] }, config: { imageConfig: { aspectRatio: '3:4', imageSize: '2K' } } };
  let directCalls = 0;
  const client = createGatewayManagedClient({ baseline: false, imageRoute: true, credential: 'fixture-project-oidc',
    getGemini: () => ({ models: { generateContent: async (actual: any) => { directCalls++; assert.equal(actual, imageRequest); throw { status: 402 }; } } }),
    fetchFn: async (_url, init) => {
      if (!init?.body) return Response.json({ data: [{ id: 'google/gemini-3-pro-image' }] });
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, 'google/gemini-3-pro-image');
      assert.deepEqual(body.modalities, ['text', 'image']);
      assert.deepEqual(body.providerOptions.google.imageConfig, imageRequest.config.imageConfig);
      assert.equal(body.messages[0].content[1].image_url.url, 'data:image/png;base64,aGVsbG8=');
      return Response.json({ choices: [{ finish_reason: 'stop', message: { images: [{ image_url: { url: 'data:image/png;base64,aGVsbG8=' } }] } }], usage: { prompt_tokens: 100, completion_tokens: 200 } });
    },
  });
  const result = await client.models.generateContent(imageRequest);
  assert.equal(directCalls, 1);
  assert.equal(result.mimiRouting.modality, 'image');
  assert.equal(result.mimiRouting.model, 'google/gemini-3-pro-image');
  assert.equal((result.candidates[0].content.parts[0] as any).inlineData.data, 'aGVsbG8=');
});

test('Baseline images use Gateway directly; no-image results are errors, not fabricated images', async () => {
  let calls = 0;
  const request = { model: 'gemini-3.1-flash-lite-image', contents: { parts: [{ text: 'Wool coat image' }] }, config: { imageConfig: { aspectRatio: '1:1' } } };
  const client = createGatewayManagedClient({ baseline: true, imageRoute: true, credential: 'fixture', getGemini: () => assert.fail(), fetchFn: async (_url, init) => {
    if (!init?.body) return Response.json({ data: [{ id: 'google/gemini-3.1-flash-image-preview' }] });
    calls++;
    assert.equal(JSON.parse(String(init?.body)).model, 'google/gemini-3.1-flash-image-preview');
    return completed('I cannot generate that image.');
  } });
  await assert.rejects(client.models.generateContent(request), error => (error as GatewayManagedError).code === 'GATEWAY_IMAGE_MISSING');
  assert.equal(calls, 1);
});

test('Image catalog selection uses only listed compatible IDs and never downgrades Pro', async () => {
  const { selectGatewayImageModel } = await import('../src/server/gatewayManagedProvider');
  const catalog: typeof fetch = async () => Response.json({ data: [{ id: 'google/gemini-nano-banana-2.1' }, { id: 'arbitrary/image' }] });
  assert.equal(await selectGatewayImageModel('fixture', false, catalog), 'google/gemini-nano-banana-2.1');
  await assert.rejects(selectGatewayImageModel('fixture', true, catalog), error => (error as any).code === 'GATEWAY_IMAGE_MODEL_UNAVAILABLE');
  const error = await gatewayFailure(Response.json({ error: { code: 'model_not_found' } }, { status: 404 }));
  assert.equal(error.code, 'GATEWAY_MODEL_UNAVAILABLE');
});

test('Paid Gateway primary keeps premium model and thinking without dispatching direct Gemini', async () => {
  const client = createGatewayManagedClient({ baseline: false, preferGateway: true, credential: 'fixture-oidc',
    getGemini: () => assert.fail('Paid primary must not depend on Google AI Studio balance'),
    fetchFn: async (_url, init) => {
      const payload = JSON.parse(String(init?.body));
      assert.equal(payload.model, 'google/gemini-4-argon');
      assert.equal(payload.providerOptions.google.thinkingConfig.thinkingLevel, 'high');
      assert.equal(payload.messages[0].content, request.config.systemInstruction);
      return completed();
    },
  });
  const result = await client.models.generateContent(request);
  assert.equal(result.mimiRouting.reason, 'paid_gateway_primary');
  assert.equal(result.mimiRouting.fallback, false);
});

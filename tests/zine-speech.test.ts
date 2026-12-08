import test from 'node:test';
import assert from 'node:assert/strict';
import { createZineSpeechService, narrationCacheKey, ZINE_SPEECH_MODEL } from '../src/server/zineSpeech';

function wavFixture() {
  const bytes = Buffer.alloc(46);
  bytes.write('RIFF', 0); bytes.writeUInt32LE(38, 4); bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(24000, 24); bytes.writeUInt32LE(48000, 28); bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36); bytes.writeUInt32LE(2, 40);
  return bytes.toString('base64');
}
const params = { ownerId: 'owner_a', text: 'A short editorial reading.', voice: 'Aoede', language: 'en', credential: 'fixture-oidc' };

test('Zine narration uses the economical speech endpoint, validates WAV and reuses exact audio', async () => {
  let calls = 0;
  const service = createZineSpeechService(async (url, init) => {
    calls++;
    assert.equal(url, 'https://ai-gateway.vercel.sh/v4/ai/speech-model');
    const headers = new Headers(init?.headers);
    assert.equal(headers.get('ai-model-id'), ZINE_SPEECH_MODEL);
    assert.equal(headers.get('Authorization'), 'Bearer fixture-oidc');
    assert.equal(headers.get('ai-speech-model-specification-version'), '4');
    const payload = JSON.parse(String(init?.body));
    assert.equal(payload.text, params.text);
    assert.equal(payload.voice, 'Aoede');
    assert.equal(payload.outputFormat, 'wav');
    assert.equal(payload.language, undefined, 'Google detects language; do not send unsupported language option');
    return Response.json({ audio: wavFixture(), warnings: [] });
  });
  const first = await service(params);
  assert.equal(first.cached, false);
  assert.match(first.audioDataUrl, /^data:audio\/wav;base64,/);
  assert.deepEqual(await service(params), { ...first, cached: true });
  assert.equal(calls, 1);
});

test('Cache separates full text edits, voice, language, model and owner; concurrent duplicate requests deduplicate', async () => {
  let calls = 0;
  const service = createZineSpeechService(async () => { calls++; await new Promise(resolve => setTimeout(resolve, 10)); return Response.json({ audio: wavFixture() }); });
  await Promise.all([service(params), service(params)]);
  assert.equal(calls, 1);
  for (const change of [{ text: params.text + ' Edited ending.' }, { voice: 'Kore' }, { language: 'fr' }, { ownerId: 'owner_b' }]) await service({ ...params, ...change });
  assert.equal(calls, 5);
  assert.notEqual(narrationCacheKey('same prefix A', 'Aoede', 'en'), narrationCacheKey('same prefix B', 'Aoede', 'en'));
  assert.notEqual(narrationCacheKey('same', 'Aoede', 'en'), narrationCacheKey('same', 'Aoede', 'en', 'different-model'));
});

test('Speech credit/quota failures do not upgrade model, cache errors or leak provider messages', async t => {
  t.mock.method(console, 'warn', () => {});
  let calls = 0;
  const service = createZineSpeechService(async () => { calls++; return Response.json({ error: { message: 'private prompt/credential' } }, { status: 402 }); });
  for (let i = 0; i < 2; i++) await assert.rejects(service(params), error => {
    assert.equal((error as any).code, 'GATEWAY_CREDITS_OR_BUDGET');
    assert.doesNotMatch((error as Error).message, /private/); return true;
  });
  assert.equal(calls, 2);
});

test('Missing credential, oversize text and invalid audio are explicit errors', async () => {
  let calls = 0;
  const service = createZineSpeechService(async () => { calls++; return Response.json({ audio: Buffer.from('not wave audio').toString('base64') }); });
  await assert.rejects(service({ ...params, credential: '' }), error => (error as any).code === 'GATEWAY_AUTH_MISSING');
  await assert.rejects(service({ ...params, text: 'x'.repeat(1801) }), error => (error as any).code === 'NARRATION_LENGTH');
  assert.equal(calls, 0);
  await assert.rejects(service(params), error => (error as any).code === 'GATEWAY_AUDIO_INVALID');
});

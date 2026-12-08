import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldCompactUpload } from './uploadRetry';

test('Provider token limits never trigger an upload-compaction retry or consume the error body', async () => {
  const response = Response.json({ code: 'GROQ_TOKEN_LIMIT', error: 'Provider token allowance exceeded' }, { status: 413 });
  assert.equal(await shouldCompactUpload(response), false);
  assert.equal((await response.json()).code, 'GROQ_TOKEN_LIMIT');
  assert.equal(await shouldCompactUpload(Response.json({ code: 'GROQ_TOKEN_LIMIT' }, { status: 502 })), false);
  assert.equal(await shouldCompactUpload(Response.json({ code: 'GATEWAY_INPUT_LIMIT' }, { status: 413 })), false);
});

test('Genuine upload-size failures retain compact-upload recovery', async () => {
  assert.equal(await shouldCompactUpload(Response.json({ code: 'PAYLOAD_TOO_LARGE' }, { status: 413 })), true);
  assert.equal(await shouldCompactUpload(new Response('Request Entity Too Large', { status: 413 })), true);
  assert.equal(await shouldCompactUpload(Response.json({ code: 'AI_FAILED' }, { status: 502 })), false);
});

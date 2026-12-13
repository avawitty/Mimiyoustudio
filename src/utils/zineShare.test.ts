import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveZinePublicUrl,
  buildZineSharePayload,
  buildSocialShareTargets,
  executeZineWebShare,
} from './zineShare';

const sampleZine = {
  id: 'zine_velvet_123456',
  title: 'The Velvet Gag',
  subtitle: 'Surveillance Comedy & Form',
  content: {
    oracular_mirror: 'Notice how the frame mirrors every witness.',
  },
};

test('resolveZinePublicUrl builds canonical /z/ URL on current origin or prefers explicit publishedUrl', () => {
  const canonical = resolveZinePublicUrl(sampleZine, {
    origin: 'https://ais-pre.example.app',
  });
  assert.equal(canonical, 'https://ais-pre.example.app/z/the-velvet-gag-123456');

  const explicit = resolveZinePublicUrl(sampleZine, {
    origin: 'https://ais-pre.example.app',
    publishedUrl: 'https://www.mimi.you/z/the-velvet-gag-custom',
  });
  assert.equal(explicit, 'https://www.mimi.you/z/the-velvet-gag-custom');
});

test('buildZineSharePayload produces Web Share title, text, and public URL', () => {
  const payload = buildZineSharePayload(sampleZine, {
    origin: 'https://ais-pre.example.app',
  });
  assert.equal(payload.title, 'The Velvet Gag');
  assert.equal(payload.text, 'Notice how the frame mirrors every witness.');
  assert.equal(payload.url, 'https://ais-pre.example.app/z/the-velvet-gag-123456');
});

test('executeZineWebShare invokes navigator.share when supported and returns shared', async () => {
  let received: unknown = null;
  let copied = false;

  const outcome = await executeZineWebShare({
    zine: sampleZine,
    origin: 'https://ais-pre.example.app',
    nav: {
      canShare: () => true,
      share: async (data) => {
        received = data;
      },
    },
    copyToClipboard: async () => {
      copied = true;
    },
  });

  assert.equal(outcome.status, 'shared');
  assert.equal(copied, false);
  assert.equal((received as any).title, 'The Velvet Gag');
  assert.equal((received as any).text, 'Notice how the frame mirrors every witness.');
  assert.equal((received as any).url, 'https://ais-pre.example.app/z/the-velvet-gag-123456');
});

test('executeZineWebShare treats user AbortError cancellation cleanly without clipboard copy', async () => {
  let copied = false;
  const abortError = new Error('User cancelled');
  abortError.name = 'AbortError';

  const outcome = await executeZineWebShare({
    zine: sampleZine,
    origin: 'https://ais-pre.example.app',
    nav: {
      share: async () => {
        throw abortError;
      },
    },
    copyToClipboard: async () => {
      copied = true;
    },
  });

  assert.equal(outcome.status, 'aborted');
  assert.equal(copied, false);
});

test('executeZineWebShare falls back to clipboard when Web Share API is unavailable', async () => {
  let copiedText = '';

  const outcome = await executeZineWebShare({
    zine: sampleZine,
    origin: 'https://ais-pre.example.app',
    nav: {},
    copyToClipboard: async (text) => {
      copiedText = text;
    },
  });

  assert.equal(outcome.status, 'fallback-copied');
  assert.equal(copiedText, 'https://ais-pre.example.app/z/the-velvet-gag-123456');
});

test('buildSocialShareTargets returns properly encoded social media intent links including Pinterest', () => {
  const payload = buildZineSharePayload(
    { ...sampleZine, coverImageUrl: 'https://cdn.example.app/velvet-cover.png' },
    { origin: 'https://ais-pre.example.app' }
  );
  const targets = buildSocialShareTargets(payload);

  assert.deepEqual(
    targets.map((t) => t.id),
    ['pinterest', 'x', 'threads', 'bluesky', 'linkedin']
  );
  assert.ok(
    targets[0].href.startsWith('https://www.pinterest.com/pin/create/button/?'),
    'Pinterest target uses official pin create intent'
  );
  assert.ok(
    targets[0].href.includes(encodeURIComponent('https://cdn.example.app/velvet-cover.png')),
    'Pinterest share link carries cover media URL'
  );
  assert.ok(
    targets[1].href.includes(encodeURIComponent(payload.url)),
    'X share link includes encoded public URL'
  );
  assert.ok(
    targets[4].href.includes(encodeURIComponent(payload.url)),
    'LinkedIn share link includes encoded public URL'
  );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractLinksFromText,
  extractStudioCreatorLinks,
  resolveZineFeaturedLinks,
  sanitizeExternalHttpUrl,
} from './zineFeaturedLinks';
import { prepareZineSave } from './zinePersistence';
import { projectPublicAperture } from './publicAperture';
import type { ZineContent } from '../types';

test('sanitizeExternalHttpUrl allows http/https, trims trailing punctuation, and blocks unsafe schemes', () => {
  assert.equal(sanitizeExternalHttpUrl('https://shop.mimi.you/drop-01.'), 'https://shop.mimi.you/drop-01');
  assert.equal(sanitizeExternalHttpUrl('https://youtu.be/abc123),'), 'https://youtu.be/abc123');
  assert.equal(sanitizeExternalHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalHttpUrl('data:text/html,<h1>hi</h1>'), null);
  assert.equal(sanitizeExternalHttpUrl('blob:https://mimi.you/123'), null);
  assert.equal(sanitizeExternalHttpUrl('not-a-url'), null);
});

test('extractLinksFromText extracts and deduplicates URLs pasted directly in Studio prompts', () => {
  const links = extractLinksFromText(
    'Check out my new capsule at https://atelier.example.com/autumn-26, plus listen here (https://open.spotify.com/track/xyz999) and duplicate https://atelier.example.com/autumn-26/.'
  );
  assert.equal(links.length, 2);
  assert.equal(links[0].url, 'https://atelier.example.com/autumn-26');
  assert.equal(links[0].domain, 'atelier.example.com');
  assert.equal(links[0].kind, 'website');
  assert.equal(links[1].url, 'https://open.spotify.com/track/xyz999');
  assert.equal(links[1].kind, 'audio');
});

test('extractStudioCreatorLinks combines Link desk metadata, prompt URLs, and skips internal storage assets', () => {
  const links = extractStudioCreatorLinks({
    promptText:
      'Featuring https://vimeo.com/123456789 and https://firebasestorage.googleapis.com/v0/b/demo/o/file.png',
    referenceMediaItems: [
      {
        url: 'https://vimeo.com/123456789',
        title: 'Runway Film — Act I',
        description: 'Short fashion film shot on 16mm.',
        domain: 'vimeo.com',
        thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
        type: 'video',
      },
      {
        url: 'https://bandcamp.com/album/midnight-tape',
        title: 'Midnight Tape EP',
        type: 'audio',
      },
    ],
  });

  assert.equal(links.length, 2);
  assert.equal(links[0].label, 'Runway Film — Act I');
  assert.equal(links[0].description, 'Short fashion film shot on 16mm.');
  assert.equal(links[0].thumbnailUrl, 'https://cdn.example.com/thumb.jpg');
  assert.equal(links[0].kind, 'video');
  assert.equal(links[1].label, 'Midnight Tape EP');
  assert.equal(links[1].kind, 'audio');
});

test('prepareZineSave and projectPublicAperture preserve creator-dropped links through publication', () => {
  const content: ZineContent = {
    title: 'Velvet Dispatch',
    tombstone: {
      title: 'Velvet Dispatch',
      temporal_range: '2026',
      materials: 'Digital',
      source: 'Studio',
      accession_note: 'ISSUE 01',
    },
    oracular_mirror: 'Signal follows form.',
    expanded_reflection: 'An essay on circulation.',
    pages: [],
    voiceoverScript: '',
    ambientDirection: '',
    seedPrompt: 'Promote our studio release https://press.example.org/issue-09',
    externalLinks: [
      {
        label: 'Order Limited Print Edition',
        url: 'https://shop.example.org/velvet-print',
        domain: 'shop.example.org',
        description: 'Numbered edition of 100 copies.',
        kind: 'website',
        source: 'studio_link',
        approvedForPublic: true,
        visibility: 'public',
      },
    ],
  };

  const saved = prepareZineSave('user_123', 'ava', undefined, content, 'Chic');
  assert.equal(saved.externalLinks?.length, 1);
  assert.equal(saved.externalLinks?.[0].label, 'Order Limited Print Edition');

  const projected = projectPublicAperture(saved, { visibility: 'unlisted' });
  assert.equal(projected.zine.externalLinks?.length, 1);
  assert.equal(projected.zine.externalLinks?.[0].description, 'Numbered edition of 100 copies.');

  const resolved = resolveZineFeaturedLinks(projected.zine);
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0].url, 'https://shop.example.org/velvet-print');

  // Legacy zine with only a prompt URL also resolves via fallback
  const legacyResolved = resolveZineFeaturedLinks({
    content: {
      ...content,
      externalLinks: undefined,
    },
  });
  assert.equal(legacyResolved.length, 1);
  assert.equal(legacyResolved[0].url, 'https://press.example.org/issue-09');
});

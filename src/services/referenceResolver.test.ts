import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVerifiedReferenceItem,
  fetchUrlMetadata,
  hasImageFileExtension,
  resolveReferenceUrl,
  validateMediaLink,
} from './referenceResolver';

test('Decision D-07: URL slug resolution classifies as url_derived and omits stock Unsplash thumbnails', async () => {
  const item = await resolveReferenceUrl('https://www.example.org/essays/venetian-plaster-light?private=not-a-title');

  assert.equal(item.type, 'url_reference');
  assert.equal(item.domain, 'example.org');
  assert.equal(item.provenanceKind, 'url_derived');
  assert.equal(item.metadataStatus, 'derived_url_slug');
  assert.equal(item.thumbnailStatus, 'none_unverified');
  assert.equal(item.verifiedRemote, false);
  assert.equal(item.thumbnailUrl, undefined);
  assert.ok(!JSON.stringify(item).includes('unsplash.com'));
  assert.ok(!item.title.includes('private'));
  assert.match(item.title, /URL-derived.*unverified/);
  assert.ok((item.provenanceNote || '').toLowerCase().includes('not fetched'));
});

test('Decision D-07: direct image URL extension check classifies as url_derived (extension_inferred) and rejects query-param fakes', async () => {
  assert.equal(hasImageFileExtension('https://cdn.example.org/plates/study-01.webp?v=2'), true);
  assert.equal(await validateMediaLink('https://example.org/article'), false);
  assert.equal(await validateMediaLink('https://example.com/page?photo=a.jpg'), false);
  assert.equal(await validateMediaLink('not a URL.jpg'), false);

  const meta = await fetchUrlMetadata('https://cdn.example.org/plates/study-01.png');
  assert.equal(meta.provenanceKind, 'url_derived');
  assert.equal(meta.metadataStatus, 'extension_inferred');
  assert.equal(meta.thumbnailStatus, 'extension_inferred');
  assert.equal(meta.thumbnailUrl, 'https://cdn.example.org/plates/study-01.png');
  assert.equal(meta.verifiedRemote, false);
  assert.match(meta.title, /URL-derived.*unverified/);
});

test('Decision D-07: bare domain or unparseable URL classifies explicitly as placeholder rather than verified or derived', async () => {
  const bare = await resolveReferenceUrl('https://archive.example.org/?image=pretend.jpg');
  assert.equal(bare.provenanceKind, 'placeholder');
  assert.equal(bare.metadataStatus, 'placeholder_fallback');
  assert.equal(bare.thumbnailStatus, 'none_unverified');
  assert.equal(bare.verifiedRemote, false);
  assert.equal(bare.thumbnailUrl, undefined);
  assert.ok(bare.title.includes('Placeholder'));
  assert.match(bare.description!, /have not been fetched/);

  const malformed = await fetchUrlMetadata('not a valid url');
  assert.equal(malformed.provenanceKind, 'placeholder');
  assert.equal(malformed.metadataStatus, 'placeholder_fallback');
  assert.equal(malformed.verifiedRemote, false);
});

test('Decision D-07: verified remote metadata constructor marks provenanceKind as verified', () => {
  const verified = buildVerifiedReferenceItem({
    url: 'https://museum.example.org/collections/scarpa-drawing',
    title: 'Querini Stampalia Bridge Elevation',
    description: 'Fetched catalogue metadata from museum archive API.',
    thumbnailUrl: 'https://museum.example.org/assets/scarpa-thumb.jpg',
  });

  assert.equal(verified.provenanceKind, 'verified');
  assert.equal(verified.metadataStatus, 'verified_remote');
  assert.equal(verified.thumbnailStatus, 'verified_remote_image');
  assert.equal(verified.verifiedRemote, true);
  assert.equal(verified.domain, 'museum.example.org');
});

test('reference resolver rejects non-web schemes without manufacturing a web URL', async () => {
  for (const url of ['javascript:alert(1)', 'data:image/png;base64,AA', 'file:///image.jpg']) {
    await assert.rejects(resolveReferenceUrl(url), /HTTP or HTTPS/);
  }
});

test('scheme-less host ports remain valid web references', async () => {
  for (const input of ['example.com:8443/article', 'localhost:3000/reference', '[::1]:8443/article']) {
    const item = await resolveReferenceUrl(input);
    assert.equal(item.url, `https://${input}`);
    assert.equal(item.verifiedRemote, false);
  }
});

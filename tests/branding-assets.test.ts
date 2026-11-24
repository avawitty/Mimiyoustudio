import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const html = fs.readFileSync(new URL('index.html', root), 'utf8');
const manifest = JSON.parse(fs.readFileSync(new URL('public/manifest.json', root), 'utf8'));
const sw = fs.readFileSync(new URL('public/sw.js', root), 'utf8');

function pngDimensions(src: string) {
  const bytes = fs.readFileSync(new URL(`public${src}`, root));
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

function meta(name: string) {
  return html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]+)"`))?.[1];
}

test('social cards reference the supplied public image with its actual dimensions and alt text', () => {
  const image = meta('og:image');
  assert.ok(image);
  const url = new URL(image);
  const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
  assert.equal(url.origin, new URL(canonical!).origin);
  assert.equal(url.pathname, '/opengraph.png');
  assert.equal(meta('twitter:image'), image);
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('og:image:type'), 'image/png');
  assert.equal(pngDimensions(url.pathname), `${meta('og:image:width')}x${meta('og:image:height')}`);
  assert.ok(meta('og:image:alt'));
  assert.equal(meta('twitter:image:alt'), meta('og:image:alt'));
  for (const name of ['og:image', 'og:image:alt', 'twitter:image', 'twitter:image:alt']) {
    assert.equal([...html.matchAll(new RegExp(`<meta (?:property|name)="${name}"`, 'g'))].length, 1);
  }
});

test('favicon, Apple and installable app icons exist at their declared sizes', () => {
  for (const match of html.matchAll(/<link rel="(?:icon|apple-touch-icon)" type="image\/png" sizes="([^"]+)" href="([^"]+)"|<link rel="apple-touch-icon" sizes="([^"]+)" href="([^"]+)"/g)) {
    assert.equal(pngDimensions(match[2] || match[4]), match[1] || match[3]);
  }
  assert.match(html, /href="\/favicon\.ico"/);
  const ico = fs.readFileSync(new URL('public/favicon.ico', root));
  assert.deepEqual([...ico.subarray(0, 4)], [0, 0, 1, 0]);
  assert.ok(ico.readUInt16LE(4) >= 3, 'ICO contains multiple sizes');
  assert.ok(manifest.icons.some((icon: { purpose: string }) => icon.purpose === 'maskable'));
  for (const icon of manifest.icons) {
    assert.equal(pngDimensions(icon.src), icon.sizes);
    assert.ok(sw.includes(`'${icon.src}'`), 'install icons are available offline');
  }
  assert.doesNotMatch(html + sw, /\/icon\.svg/);
  assert.match(sw, /mimi-pocket-shell-v3/);
});

test('organization metadata uses the supplied full-resolution logo', () => {
  const schema = JSON.parse(fs.readFileSync(new URL('public/mimi-you.jsonld', root), 'utf8'));
  const organization = schema['@graph'].find((entity: { '@type': string }) => entity['@type'] === 'Organization');
  assert.equal(pngDimensions(new URL(organization.logo).pathname), '2000x2000');
});

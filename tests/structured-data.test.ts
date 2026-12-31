import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, createServer } from 'vite';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const configFile = path.join(projectRoot, 'vite.config.ts');
const schemaFile = path.join(projectRoot, 'public/mimi-you.jsonld');
const template = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
const sourceText = fs.readFileSync(schemaFile, 'utf8');
const source = JSON.parse(sourceText) as {
  '@context': string;
  '@graph': Array<Record<string, unknown> & {
    '@id': string;
    '@type': string;
    url?: string;
    description?: string;
  }>;
};
const origin = 'https://www.mimi.you';

function embeddedGraph(html: string) {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
    .filter((match) => /\btype=["']application\/ld\+json["']/i.test(match[1]));
  assert.equal(scripts.length, 1, 'homepage must contain exactly one JSON-LD script');
  assert.match(scripts[0][1], /\bid=["']mimi-site-schema["']/);
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];
  assert.ok(head?.includes(scripts[0][0]), 'site graph must be in the HTML head');
  return JSON.parse(scripts[0][2]);
}

function assertMetadataPreserved(html: string) {
  const metadata = template.match(/<title\b[^>]*>[\s\S]*?<\/title>|<(?:meta|link)\b[^>]*>/gi) || [];
  assert.ok(metadata.length > 10);
  for (const tag of metadata) assert.ok(html.includes(tag), `metadata changed: ${tag}`);
}

test('site artifact preserves stable core IDs, homepage/concept entities, and resolved references', () => {
  assert.equal(source['@context'], 'https://schema.org');
  const ids = source['@graph'].map((entity) => entity['@id']);
  assert.deepEqual(ids, ['website', 'application', 'organization', 'periodical', 'webpage', 'aesthetic-intelligence']
    .map((id) => `${origin}/#${id}`));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(source['@graph'].map((entity) => entity['@type']), [
    'WebSite', 'WebApplication', 'Organization', 'Periodical', 'WebPage', 'Thing',
  ]);
  function assertReferencesResolve(value: unknown) {
    if (Array.isArray(value)) {
      value.forEach(assertReferencesResolve);
    } else if (value && typeof value === 'object') {
      if ('@id' in value) {
        assert.ok(typeof value['@id'] === 'string');
        assert.ok(ids.includes(value['@id']), `unresolved reference: ${value['@id']}`);
      }
      Object.values(value).forEach(assertReferencesResolve);
    }
  }
  assertReferencesResolve(source);
  for (const entity of source['@graph']) {
    if (entity.url !== undefined) assert.equal(entity.url, `${origin}/`);
  }
  const canonical = template.match(/rel="canonical" href="([^"]+)"/)?.[1];
  const ogUrl = template.match(/property="og:url" content="([^"]+)"/)?.[1];
  assert.equal(new URL(canonical!).href, `${origin}/`);
  assert.equal(new URL(ogUrl!).href, `${origin}/`);
});

test('development HTML contains the site graph and preserves page metadata', async (t) => {
  const server = await createServer({
    root: projectRoot,
    configFile,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  t.after(() => server.close());
  const html = await server.transformIndexHtml('/', template);
  assert.deepEqual(embeddedGraph(html), source);
  assertMetadataPreserved(html);
});

test('production HTML matches the copied standalone artifact and preserves metadata', async (t) => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-schema-build-'));
  t.after(() => fs.rmSync(outDir, { recursive: true, force: true }));
  await build({ root: projectRoot, configFile, logLevel: 'silent', build: { outDir, emptyOutDir: true } });
  const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
  const routes = JSON.parse(fs.readFileSync(path.join(projectRoot,'vercel.json'),'utf8')).routes;
  const sitemap = fs.readFileSync(path.join(outDir,'sitemap.xml'),'utf8');
  for (const [,url] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const pathname = new URL(url).pathname;
    if (pathname === '/') continue;
    const route = routes.find((r: any) => r.src && new RegExp('^'+r.src+'$').test(pathname));
    assert.ok(route, `missing vercel route for ${pathname}`);
    if (route.dest === '/api/server') continue;
    assert.equal(pathname.replace(new RegExp(route.src),route.dest),pathname+'/index.html');
    const page = fs.readFileSync(path.join(outDir,pathname,'index.html'),'utf8');
    assert.ok(page.includes('rel="canonical" href="'+url+'"'));
    assert.match(page, /<h1>[^<]+<\/h1>/);
    assert.doesNotMatch(page, /href="\/s\//);
    assert.equal(JSON.parse(page.match(/application\/ld\+json">(.+?)<\/script>/)![1]).url,url);
  }
  const standalone = fs.readFileSync(path.join(outDir, 'mimi-you.jsonld'), 'utf8');
  assert.equal(standalone, sourceText, 'standalone artifact must be copied unchanged');
  assert.deepEqual(embeddedGraph(html), JSON.parse(standalone));
  assertMetadataPreserved(html);
  assert.equal(
    fs.readFileSync(path.join(outDir, 'sitemap.xml'), 'utf8'),
    fs.readFileSync(path.join(projectRoot, 'public/sitemap.xml'), 'utf8'),
  );
});

test('source edits are read afresh and script-closing text cannot escape JSON-LD', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-schema-escape-'));
  fs.mkdirSync(path.join(root, 'public'));
  const fixtureSchema = path.join(root, 'public/mimi-you.jsonld');
  const fixtureHtml = '<!doctype html><html><head><title>Fixture</title></head><body></body></html>';
  fs.writeFileSync(path.join(root, 'index.html'), fixtureHtml);
  fs.writeFileSync(fixtureSchema, sourceText);
  const server = await createServer({
    root, configFile, logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  t.after(async () => {
    await server.close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  assert.deepEqual(embeddedGraph(await server.transformIndexHtml('/', fixtureHtml)), source);
  const edited = structuredClone(source);
  edited['@graph'][0].description = '</script><script id="escaped-schema">alert(1)</script><!--';
  fs.writeFileSync(fixtureSchema, JSON.stringify(edited));
  const devHtml = await server.transformIndexHtml('/', fixtureHtml);
  assert.deepEqual(embeddedGraph(devHtml), edited);
  assert.ok(!devHtml.includes('<script id="escaped-schema">'));
  await build({ root, configFile, logLevel: 'silent' });
  const builtHtml = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
  assert.deepEqual(embeddedGraph(builtHtml), edited);
  assert.ok(!builtHtml.includes('<script id="escaped-schema">'));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, 'dist/mimi-you.jsonld'), 'utf8')), edited);
});

test('production build fails for missing or malformed schema source', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-schema-invalid-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'public'));
  fs.writeFileSync(path.join(root, 'index.html'), '<html><head></head><body></body></html>');
  const options = { root, configFile, logLevel: 'silent' as const };
  await assert.rejects(() => build(options), /ENOENT/);
  fs.writeFileSync(path.join(root, 'public/mimi-you.jsonld'), '{ invalid JSON');
  await assert.rejects(() => build(options), /JSON|Unexpected|Expected/);
});

test('robots advertises a public discovery sitemap using the canonical origin', () => {
  const robots = fs.readFileSync(path.join(projectRoot, 'public/robots.txt'), 'utf8');
  const sitemap = fs.readFileSync(path.join(projectRoot, 'public/sitemap.xml'), 'utf8');
  assert.match(robots, /Sitemap: https:\/\/www\.mimi\.you\/sitemap\.xml/);
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.equal(locations.length, 19);
  assert.equal(new Set(locations).size, locations.length);
  assert.ok(locations.includes(origin + '/'));
  assert.ok(locations.includes(origin + '/colophon'));
  assert.ok(locations.includes(origin + '/field-guide'));
  for (const url of locations) assert.match(url, /^https:\/\/www\.mimi\.you\/[a-z0-9/-]*$/);
});

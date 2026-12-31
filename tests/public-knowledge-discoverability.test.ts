import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COLOPHON_SEO_META,
  FIELD_GUIDE_SEO_META,
  PUBLIC_KNOWLEDGE_ORIGIN,
  PUBLIC_KNOWLEDGE_REGISTRY,
} from '../src/data/publicKnowledgeRegistry';
import { FIELD_GUIDE_ARTICLES, getFieldGuideArticleBySlug } from '../src/data/fieldGuideArticles';
import {
  applyInstitutionalHeadMetadata,
  buildColophonJsonLd,
  buildColophonSsrHtml,
  buildFieldGuideArticleJsonLd,
  buildFieldGuideArticleSsrHtml,
  buildFieldGuideIndexJsonLd,
  buildFieldGuideIndexSsrHtml,
  buildUnknownRoute404Html,
  renderLlmsFullTxt,
  renderLlmsTxt,
} from '../src/utils/publicKnowledgeRenderer';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const indexTemplate = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');

test('public knowledge registry contains all required institutional domains with zero secrets', () => {
  assert.equal(PUBLIC_KNOWLEDGE_REGISTRY.organization.name, 'Mimi Studio');
  assert.equal(PUBLIC_KNOWLEDGE_REGISTRY.intendedAudiences.length, 8);
  assert.ok(PUBLIC_KNOWLEDGE_REGISTRY.houseLexicon.length >= 10);
  assert.ok(PUBLIC_KNOWLEDGE_REGISTRY.chambers.length >= 14);
  assert.ok(PUBLIC_KNOWLEDGE_REGISTRY.useCases.length >= 4);
  assert.ok(PUBLIC_KNOWLEDGE_REGISTRY.featureAvailability.length >= 4);
  assert.ok(PUBLIC_KNOWLEDGE_REGISTRY.epistemicGuardrails.length >= 4);
  assert.ok(PUBLIC_KNOWLEDGE_REGISTRY.privacyBoundaries.neverExposedPublicly.length >= 4);

  const serialized = JSON.stringify(PUBLIC_KNOWLEDGE_REGISTRY);
  assert.doesNotMatch(serialized, /AIza[0-9A-Za-z_-]{20,}/);
  assert.doesNotMatch(serialized, /mimi_sov_[0-9a-f]{16,}/);
  assert.doesNotMatch(serialized, /sk_[a-z]+_[0-9A-Za-z]{16,}/);
});

test('SSR /colophon HTML and metadata include all sections, anchors, canonical, and JSON-LD', () => {
  const headHtml = applyInstitutionalHeadMetadata(indexTemplate, {
    title: COLOPHON_SEO_META.title,
    description: COLOPHON_SEO_META.description,
    canonicalUrl: COLOPHON_SEO_META.canonicalUrl,
    ogType: 'article',
    jsonLd: buildColophonJsonLd(PUBLIC_KNOWLEDGE_ORIGIN),
  });
  const body = buildColophonSsrHtml(PUBLIC_KNOWLEDGE_ORIGIN);

  assert.ok(headHtml.includes(`<title>${COLOPHON_SEO_META.title.replaceAll('&', '&amp;')}</title>`));
  assert.ok(headHtml.includes(`<link rel="canonical" href="${PUBLIC_KNOWLEDGE_ORIGIN}/colophon" />`));
  assert.ok(headHtml.includes(`property="og:url" content="${PUBLIC_KNOWLEDGE_ORIGIN}/colophon"`));
  assert.ok(headHtml.includes('content="index, follow, max-image-preview:large"'));

  const schemaMatch = headHtml.match(/<script id="mimi-page-schema" type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(schemaMatch, 'missing colophon JSON-LD script');
  const graph = JSON.parse(schemaMatch[1]) as { '@graph': Array<Record<string, unknown>> };
  const types = graph['@graph'].map((node) => node['@type']);
  for (const requiredType of ['Organization', 'WebApplication', 'WebSite', 'WebPage', 'Article', 'DefinedTermSet', 'BreadcrumbList']) {
    assert.ok(types.includes(requiredType), `missing JSON-LD type: ${requiredType}`);
  }
  const termSet = graph['@graph'].find((n) => n['@type'] === 'DefinedTermSet') as { hasDefinedTerm: unknown[] };
  assert.equal(termSet.hasDefinedTerm.length, PUBLIC_KNOWLEDGE_REGISTRY.houseLexicon.length);

  for (const snippet of [
    'Mimi, in Several Senses',
    'An Intelligence of Intention',
    'The Constituencies of Mimi',
    'The Image-Maker',
    'The Interlocutor',
    'Curatorial Methodology',
    'House Lexicon',
    'Architectural Chamber Guide',
    'Feature Availability &amp; Epistemic Guardrails',
    'Privacy &amp; Public Discovery Boundaries',
    'Model Context Protocol',
    'id="colophon-intention"',
    'id="colophon-vocabulary"',
    'id="colophon-directory"',
    'id="colophon-availability"',
  ]) {
    assert.ok(body.includes(snippet), `missing Colophon SSR snippet: ${snippet}`);
  }
  for (const term of PUBLIC_KNOWLEDGE_REGISTRY.houseLexicon) {
    assert.ok(body.includes(`id="${term.anchorId}"`), `missing lexicon anchor: ${term.anchorId}`);
  }
  for (const chamber of PUBLIC_KNOWLEDGE_REGISTRY.chambers) {
    assert.ok(body.includes(`id="${chamber.anchorId}"`), `missing chamber anchor: ${chamber.anchorId}`);
  }
  assert.doesNotMatch(body, /href="\/s\//);
});

test('Field Guide index and articles render attributable HTML, dates, citations, and JSON-LD', () => {
  const indexJsonLd = buildFieldGuideIndexJsonLd(PUBLIC_KNOWLEDGE_ORIGIN) as { '@graph': Array<Record<string, unknown>> };
  assert.ok(indexJsonLd['@graph'].some((n) => n['@type'] === 'CollectionPage'));
  const indexHtml = buildFieldGuideIndexSsrHtml(PUBLIC_KNOWLEDGE_ORIGIN);
  assert.ok(indexHtml.includes(FIELD_GUIDE_SEO_META.path));

  for (const article of FIELD_GUIDE_ARTICLES) {
    assert.ok(getFieldGuideArticleBySlug(article.slug));
    assert.ok(indexHtml.includes(`/field-guide/${article.slug}`));
    const html = buildFieldGuideArticleSsrHtml(article, PUBLIC_KNOWLEDGE_ORIGIN);
    assert.ok(html.includes(article.publishedAt));
    assert.ok(html.includes(article.updatedAt));
    assert.ok(html.includes(article.author.name));
    assert.ok(html.includes('Citations &amp; Reference Sources'));
    assert.ok(html.includes('Related Chambers in the Colophon'));
    const ld = buildFieldGuideArticleJsonLd(article, PUBLIC_KNOWLEDGE_ORIGIN) as { '@graph': Array<Record<string, unknown>> };
    const articleNode = ld['@graph'].find((n) => n['@type'] === 'Article') as Record<string, unknown>;
    assert.equal(articleNode.datePublished, article.publishedAt);
    assert.equal(articleNode.dateModified, article.updatedAt);
    assert.ok(Array.isArray(articleNode.citation) && articleNode.citation.length > 0);
  }
  assert.equal(getFieldGuideArticleBySlug('does-not-exist'), undefined);
});

test('public/llms.txt and public/llms-full.txt match canonical generator output with zero drift', () => {
  const diskLlms = fs.readFileSync(path.join(projectRoot, 'public/llms.txt'), 'utf8');
  const diskLlmsFull = fs.readFileSync(path.join(projectRoot, 'public/llms-full.txt'), 'utf8');

  assert.equal(diskLlms, renderLlmsTxt(PUBLIC_KNOWLEDGE_ORIGIN));
  assert.equal(diskLlmsFull, renderLlmsFullTxt(PUBLIC_KNOWLEDGE_ORIGIN));
  assert.ok(diskLlms.includes(`${PUBLIC_KNOWLEDGE_ORIGIN}/colophon`));
  assert.ok(diskLlms.includes(`${PUBLIC_KNOWLEDGE_ORIGIN}/field-guide`));
  assert.ok(diskLlmsFull.includes('An Intelligence of Intention'));
  assert.ok(diskLlmsFull.includes('Feature Availability'));
  assert.doesNotMatch(diskLlms, /https?:\/\/[^)\s]+\/s\//);
  assert.doesNotMatch(diskLlmsFull, /AIza[0-9A-Za-z_-]{20,}/);
});

test('robots.txt preserves existing policy and sitemap excludes private/unlisted routes', () => {
  const robots = fs.readFileSync(path.join(projectRoot, 'public/robots.txt'), 'utf8');
  assert.match(robots, /User-agent:\s*\*/);
  assert.match(robots, /Allow:\s*\/api\/publications\//);
  assert.match(robots, /Allow:\s*\/api\/stand\//);
  assert.match(robots, /Disallow:\s*\/api\//);
  assert.match(robots, /Sitemap:\s*https:\/\/www\.mimi\.you\/sitemap\.xml/);

  const sitemap = fs.readFileSync(path.join(projectRoot, 'public/sitemap.xml'), 'utf8');
  assert.ok(sitemap.includes('https://www.mimi.you/colophon'));
  assert.ok(sitemap.includes('https://www.mimi.you/field-guide'));
  assert.doesNotMatch(sitemap, /\/s\//);
  assert.doesNotMatch(sitemap, /\/profile|\/pocket|\/dossier|\/tailor|\/studio/);
});

test('unknown route 404 helper escapes path and applies noindex', () => {
  const html = buildUnknownRoute404Html('/bad"><script>alert(1)</script>');
  assert.ok(html.includes('noindex, nofollow, noarchive'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  buildStandEmbedSnippets,
  buildStandRssUrls,
  computeDomainVerificationToken,
  DEFAULT_STAND_THEME,
  deriveBrandLikenessThemeFromTailor,
  generateDnsRecordsForDomain,
  validateStandDomain,
  type PublicStandEditionSummary,
  type PublicStandSnapshot,
} from '../src/utils/standConfig';
import {
  buildStandJsonFeed,
  buildStandRssXml,
  decodeSafeRasterDataUrl,
  renderStandPrintHouseOgCard,
} from '../src/services/standOgRenderer';
import { injectStandMetaIntoHtml } from '../src/server/standRoutes';

test('validateStandDomain accepts valid subdomains/apex and rejects private/IP/mimi.you hosts', () => {
  const sub = validateStandDomain('https://Zine.Example.Studio/path');
  assert.equal(sub.valid, true);
  assert.equal(sub.normalized, 'zine.example.studio');
  assert.equal(sub.isApex, false);
  assert.equal(sub.subdomainLabel, 'zine');

  const apex = validateStandDomain('atelier.org');
  assert.equal(apex.valid, true);
  assert.equal(apex.isApex, true);
  assert.equal(apex.subdomainLabel, 'www');

  assert.equal(validateStandDomain('127.0.0.1').valid, false);
  assert.equal(validateStandDomain('localhost').valid, false);
  assert.equal(validateStandDomain('foo.mimi.you').valid, false);
  assert.equal(validateStandDomain('not_a_domain').valid, false);
});

test('generateDnsRecordsForDomain produces tailored CNAME + deterministic TXT records', () => {
  const rec = generateDnsRecordsForDomain('zine.claire.press', 'uid-42', 'ghs.googlehosted.com');
  assert.equal(rec.cname.type, 'CNAME');
  assert.equal(rec.cname.host, 'zine');
  assert.equal(rec.cname.target, 'ghs.googlehosted.com');
  assert.equal(rec.txt.type, 'TXT');
  assert.equal(rec.txt.host, '_mimi-verify.zine');
  assert.equal(rec.txt.value, computeDomainVerificationToken('uid-42', 'zine.claire.press'));
  assert.ok(rec.txt.value.startsWith('mimi-verify='));
});

test('buildStandRssUrls switches from mimi.you/@handle to custom domain once verified', () => {
  const unverified = buildStandRssUrls(
    {
      handle: 'claire',
      customDomain: {
        domain: 'zine.claire.press',
        status: 'pending_dns',
        cnameHost: 'zine',
        cnameTarget: 'ghs.googlehosted.com',
        txtHost: '_mimi-verify.zine',
        txtValue: 'mimi-verify=abc',
      },
    },
    'https://www.mimi.you'
  );
  assert.equal(unverified.isCustomDomain, false);
  assert.equal(unverified.rssXmlUrl, 'https://www.mimi.you/@claire/feed.xml');

  const verified = buildStandRssUrls(
    {
      handle: 'claire',
      customDomain: {
        domain: 'zine.claire.press',
        status: 'active_https',
        cnameHost: 'zine',
        cnameTarget: 'ghs.googlehosted.com',
        txtHost: '_mimi-verify.zine',
        txtValue: 'mimi-verify=abc',
      },
    },
    'https://www.mimi.you'
  );
  assert.equal(verified.isCustomDomain, true);
  assert.equal(verified.rssXmlUrl, 'https://zine.claire.press/feed.xml');
  assert.equal(verified.jsonFeedUrl, 'https://zine.claire.press/feed.json');
});

test('deriveBrandLikenessThemeFromTailor inherits Tailor swatches & buildStandEmbedSnippets outputs 2 iframes', () => {
  const theme = deriveBrandLikenessThemeFromTailor(null, {
    colorTokens: ['#F5EFE3', '#141311', '#8C2D2D'],
    typographyPairing: 'IM Fell English Antique',
  } as any);
  assert.equal(theme.paperTint, '#F5EFE3');
  assert.equal(theme.inkColor, '#141311');
  assert.equal(theme.accentColor, '#8C2D2D');
  assert.equal(theme.fontPairing, 'im_fell_ibm');

  const snippets = buildStandEmbedSnippets({
    handle: 'claire',
    publicationTitle: 'Claire Editions',
    canonicalBaseOrigin: 'https://www.mimi.you',
    latestIssue: { slug: 'vol-1-silk', title: 'Vol. 1: Silk & Iron' },
  });
  assert.ok(snippets.singleIssueFolioSnippet.includes('/embed/stand/claire/issue/vol-1-silk'));
  assert.ok(snippets.latestShelfSnippet.includes('/embed/stand/claire/shelf'));
});

test('RSS 2.0 XML and JSON Feed 1.1 include canonical links, enclosures, and XML escaping', () => {
  const stand: PublicStandSnapshot = {
    ownerId: 'uid-42',
    handle: 'claire',
    issnSerial: 'ISSN // @CLAIRE',
    publicationTitle: 'Claire & Co. <Press>',
    curatorStatement: 'Archival zines & plates.',
    outboundLinks: [],
    layoutMode: 'broadsheet',
    resolvedTheme: DEFAULT_STAND_THEME,
    customDomain: { domain: 'zine.claire.press', status: 'active_https' },
    ogConfig: { mode: 'brand_likeness', customTitle: '', customDescription: '', customImageUrl: '' },
    updatedAt: '2026-12-15T12:00:00.000Z',
  };
  const editions: PublicStandEditionSummary[] = [
    {
      id: 'ed-1',
      slug: 'issue-01-travertine',
      title: 'Travertine & Ash',
      subtitle: 'Monograph No. 1',
      issueNumber: 'NO. 01',
      publishedAt: '2026-12-14T10:00:00.000Z',
      coverImageUrl: 'https://www.mimi.you/assets/cover.png',
      plateCount: 8,
      specimenPlateUrls: ['https://www.mimi.you/assets/cover.png'],
      tags: ['travertine', 'brutalist'],
      editorsNote: 'Stone light in winter.',
      visibility: 'public',
    },
  ];

  const xml = buildStandRssXml({
    stand,
    editions,
    canonicalStandUrl: 'https://zine.claire.press',
    assetOrigin: 'https://www.mimi.you',
  });
  assert.ok(xml.includes('<rss version="2.0"'));
  assert.ok(xml.includes('Claire &amp; Co. &lt;Press&gt;'));
  assert.ok(xml.includes('https://zine.claire.press/issue-01-travertine'));
  assert.ok(xml.includes('Read Full Edition on Stand'));
  assert.ok(xml.includes('<media:content'));
  assert.ok(xml.includes('<enclosure'));

  const jsonFeed = buildStandJsonFeed({
    stand,
    editions,
    canonicalStandUrl: 'https://zine.claire.press',
    assetOrigin: 'https://www.mimi.you',
  });
  assert.equal(jsonFeed.version, 'https://jsonfeed.org/version/1.1');
  assert.equal(jsonFeed.feed_url, 'https://zine.claire.press/feed.json');
  assert.equal(jsonFeed.items.length, 1);
  assert.equal(jsonFeed.items[0].url, 'https://zine.claire.press/issue-01-travertine');
});

test('renderStandPrintHouseOgCard produces valid 1200x630 PNG without custom domain and caches cleanly', async () => {
  const stand: PublicStandSnapshot = {
    ownerId: 'uid-99',
    handle: 'mimi_atelier',
    issnSerial: 'ISSN // @MIMI_ATELIER',
    publicationTitle: 'Atelier Monograph Press',
    curatorStatement: 'High-contrast archival editions rendered dynamically.',
    outboundLinks: [],
    layoutMode: 'broadsheet',
    resolvedTheme: {
      ...DEFAULT_STAND_THEME,
      paperTint: '#F4EFE4',
      inkColor: '#191714',
      accentColor: '#0D7A53',
    },
    customDomain: null,
    ogConfig: { mode: 'brand_likeness', customTitle: '', customDescription: '', customImageUrl: '' },
    updatedAt: '2026-12-15T12:00:00.000Z',
  };

  const first = await renderStandPrintHouseOgCard({
    stand,
    editions: [],
    issue: null,
  });
  assert.equal(first.cacheHit, false);
  const meta = await sharp(first.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1200);
  assert.equal(meta.height, 630);

  const second = await renderStandPrintHouseOgCard({
    stand,
    editions: [],
    issue: null,
  });
  assert.equal(second.cacheHit, true);
  assert.equal(second.etag, first.etag);
});

test('injectStandMetaIntoHtml escapes XSS payloads and injects OG, theme-color, RSS, and custom domain boot', () => {
  const stand: PublicStandSnapshot = {
    ownerId: 'uid-1',
    handle: 'atelier',
    issnSerial: 'ISSN // @ATELIER',
    publicationTitle: 'Press "><script>alert(1)</script>',
    curatorStatement: 'Curator "notes" & <tag>',
    outboundLinks: [],
    layoutMode: 'archive_index',
    resolvedTheme: { ...DEFAULT_STAND_THEME, paperTint: '#EFEAE0' },
    customDomain: { domain: 'press.example.com', status: 'active_https' },
    ogConfig: { mode: 'brand_likeness', customTitle: '', customDescription: '', customImageUrl: '' },
    updatedAt: '2026-12-15T12:00:00.000Z',
  };

  const baseHtml = '<!doctype html><html><head><title>Default</title></head><body><div id="root"></div></body></html>';
  const result = injectStandMetaIntoHtml({
    html: baseHtml,
    stand,
    editions: [],
    canonicalUrl: 'https://press.example.com',
    rssXmlUrl: 'https://press.example.com/feed.xml',
    ogImageUrl: 'https://www.mimi.you/api/stand/atelier/og-image',
    resolvedBy: 'custom_domain',
  });

  assert.ok(!result.includes('<script>alert(1)</script>'));
  assert.ok(result.includes('property="og:url" content="https://press.example.com"'));
  assert.ok(result.includes('name="theme-color" content="#EFEAE0"'));
  assert.ok(result.includes('application/rss+xml'));
  assert.ok(result.includes('application/ld+json'));
  assert.ok(result.includes('"@type":"ProfilePage"'));
  assert.ok(result.includes('window.__MIMI_CUSTOM_DOMAIN_STAND__'));
});

test('decodeSafeRasterDataUrl accepts PNG/JPEG/WebP data URLs and blocks SVG data URLs', async () => {
  const pngBuf = await sharp({
    create: { width: 16, height: 16, channels: 3, background: { r: 22, g: 120, b: 90 } },
  })
    .png()
    .toBuffer();
  const dataUrl = `data:image/png;base64,${pngBuf.toString('base64')}`;

  const decoded = decodeSafeRasterDataUrl(dataUrl);
  assert.ok(decoded && decoded.byteLength === pngBuf.byteLength);

  const svgBlocked = decodeSafeRasterDataUrl(
    `data:image/svg+xml;base64,${Buffer.from('<svg><script>alert(1)</script></svg>').toString('base64')}`
  );
  assert.equal(svgBlocked, null);
});

test('renderStandPrintHouseOgCard renders full-bleed 1200x630 PNG from custom uploaded data URL', async () => {
  const customBuf = await sharp({
    create: { width: 400, height: 210, channels: 3, background: { r: 16, g: 158, b: 108 } },
  })
    .jpeg({ quality: 90 })
    .toBuffer();

  const stand: PublicStandSnapshot = {
    ownerId: 'uid-custom-og',
    handle: 'custom_card_test',
    issnSerial: 'ISSN // @CUSTOM_CARD_TEST',
    publicationTitle: 'Custom Card Press',
    curatorStatement: 'Custom uploaded 1200x630 artwork.',
    outboundLinks: [],
    layoutMode: 'broadsheet',
    resolvedTheme: { ...DEFAULT_STAND_THEME },
    customDomain: null,
    ogConfig: {
      mode: 'custom',
      customTitle: 'Custom Card Press',
      customDescription: 'Uploaded custom artwork.',
      customImageUrl: `data:image/jpeg;base64,${customBuf.toString('base64')}`,
    },
    updatedAt: '2026-12-20T12:00:00.000Z',
  };

  const rendered = await renderStandPrintHouseOgCard({
    stand,
    editions: [],
    issue: null,
  });
  const meta = await sharp(rendered.buffer).metadata();
  assert.equal(meta.format, 'png');
  assert.equal(meta.width, 1200);
  assert.equal(meta.height, 630);
  const stats = await sharp(rendered.buffer).stats();
  // Dominant green channel verifies the full-bleed custom image rendered instead of paperTint
  assert.ok(stats.channels[1].mean > 130 && stats.channels[0].mean < 50);
});


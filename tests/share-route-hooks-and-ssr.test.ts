import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { once } from 'node:events';
import React from 'react';
import {
  createPublicationFixtureServer,
  publishFixture,
} from './publication-fixtures';
import { buildFallbackZine } from '../src/utils/zineLogic';
import { buildSharedEditionJsonLd } from '../src/utils/semanticGraph';

test('PublishedZineReader maintains strictly consistent hook ordering with zero hooks after early returns', () => {
  const source = fs.readFileSync(
    path.join(process.cwd(), 'src/components/PublishedZineReader.tsx'),
    'utf8'
  );
  const lines = source.split('\n');
  const firstEarlyReturnLineIdx = lines.findIndex((line) =>
    line.includes('if (!zine && isCheckingCloud)')
  );
  assert.ok(firstEarlyReturnLineIdx > 0, 'Expected loading early return guard');

  const hookCallPattern =
    /\b(?:React\.)?(?:useState|useEffect|useLayoutEffect|useMemo|useCallback|useRef|useContext|useReducer|useId|useReducedMotion|useUser|useLiveTranslation)\b/;
  const hooksAfterEarlyReturn = lines
    .slice(firstEarlyReturnLineIdx)
    .map((line, offset) => ({ lineNumber: firstEarlyReturnLineIdx + offset + 1, line }))
    .filter(({ line }) => hookCallPattern.test(line));

  assert.deepEqual(
    hooksAfterEarlyReturn,
    [],
    `Found React hook calls after conditional return in PublishedZineReader.tsx: ${JSON.stringify(hooksAfterEarlyReturn)}`
  );

  // Also verify AppRoutes in src/App.tsx has zero hooks after its first conditional early return
  const appSource = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const appRoutesStart = appSource.indexOf('const AppRoutes: React.FC = () => {');
  assert.ok(appRoutesStart > 0);
  const appRoutesSection = appSource.slice(appRoutesStart);
  const firstRouteReturnIdx = appRoutesSection.indexOf("if (pathname.startsWith('/embed/stand/'))");
  assert.ok(firstRouteReturnIdx > 0);
  const afterFirstRouteReturn = appRoutesSection.slice(firstRouteReturnIdx);
  assert.equal(
    hookCallPattern.test(afterFirstRouteReturn),
    false,
    'AppRoutes must not invoke React hooks after conditional route returns'
  );
});

test('PublishedZineReader renders loading, error, and resolved states across /s/:shareToken transitions without React error #310', async () => {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', {
    url: 'https://www.mimi.you/s/shr_hook_order_transition_01',
  });

  const prevWindow = (globalThis as any).window;
  const prevDocument = (globalThis as any).document;
  const prevNavigator = (globalThis as any).navigator;
  const prevFetch = globalThis.fetch;
  const prevLocalStorage = (globalThis as any).localStorage;
  const prevMatchMedia = (globalThis as any).matchMedia;

  (globalThis as any).window = dom.window;
  (globalThis as any).document = dom.window.document;
  Object.defineProperty(globalThis, 'navigator', {
    value: dom.window.navigator,
    configurable: true,
  });
  (globalThis as any).localStorage = dom.window.localStorage;
  dom.window.matchMedia = () =>
    ({
      matches: false,
      media: '',
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as any;
  (globalThis as any).matchMedia = dom.window.matchMedia;
  (globalThis as any).HTMLElement = dom.window.HTMLElement;
  (globalThis as any).SVGElement = dom.window.SVGElement;
  (globalThis as any).Node = dom.window.Node;
  (globalThis as any).Event = dom.window.Event;
  (globalThis as any).CustomEvent = dom.window.CustomEvent;
  (globalThis as any).PopStateEvent = dom.window.PopStateEvent;
  (globalThis as any).requestAnimationFrame = (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0);
  (globalThis as any).cancelAnimationFrame = (id: number) => clearTimeout(id);
  (globalThis as any).IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  (globalThis as any).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  let resolveFetch!: (res: any) => void;
  const pendingFetch = new Promise((resolve) => {
    resolveFetch = resolve;
  });

  const sampleContent = buildFallbackZine('Porcelain Horizon', 'Editorial', 'avawitty');
  sampleContent.soundtrackUrl = 'https://cdn.example.com/audio/porcelain-theme.mp3';
  const resolvedPayload = {
    zine: {
      id: 'zine_hook_order_01',
      slug: 'porcelain-horizon',
      userId: 'public_edition',
      userHandle: 'avawitty',
      authorCredit: 'Ava Witty',
      title: 'Porcelain Horizon',
      subtitle: 'Notes on light and stillness',
      abstract: 'An architectural study in porcelain light.',
      tone: 'Editorial',
      timestamp: Date.now(),
      likes: 0,
      visibility: 'unlisted',
      isPublic: false,
      content: sampleContent,
    },
    publication: {
      slug: 'porcelain-horizon',
      shareToken: 'shr_hook_order_transition_01',
      visibility: 'unlisted',
      publishedAt: new Date().toISOString(),
    },
  };

  globalThis.fetch = (async (input: any) => {
    const url = String(input || '');
    if (url.includes('shr_hook_order_transition_01')) {
      return pendingFetch as any;
    }
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const consoleErrors: string[] = [];
  const origConsoleError = console.error;
  console.error = (...args: any[]) => {
    consoleErrors.push(args.map(String).join(' '));
  };

  try {
    const { render, act, waitFor, cleanup } = await import('@testing-library/react');
    const { ThemeProvider } = await import('../src/design-system/theme/ThemeProvider');
    const { UserProvider } = await import('../src/contexts/UserContext');
    const { LiveTranslationProvider } = await import('../src/contexts/LiveTranslationContext');
    const { PublishedZineReader } = await import('../src/components/PublishedZineReader');

    const wrap = (token: string) =>
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(
          UserProvider,
          null,
          React.createElement(
            LiveTranslationProvider,
            null,
            React.createElement(PublishedZineReader, { slugOrToken: token })
          )
        )
      );

    // 1. Mount in loading state ("RESOLVING CANONICAL EDITION")
    const view = render(wrap('shr_hook_order_transition_01'));
    assert.match(view.container.textContent || '', /RESOLVING CANONICAL EDITION/i);

    // 2. Transition loading -> resolved published reader (this previously threw React Error #310!)
    await act(async () => {
      resolveFetch(
        new Response(JSON.stringify(resolvedPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
      await new Promise((r) => setTimeout(r, 30));
    });

    await waitFor(() => {
      assert.match(view.container.textContent || '', /Porcelain Horizon/);
    });

    // Verify client head synced privacy-safe JSON-LD and noindex meta
    const schemaEl = dom.window.document.getElementById('mimi-publication-schema');
    assert.ok(schemaEl, 'Expected privacy-safe JSON-LD script in document.head on /s/ route');
    const parsedClientSchema = JSON.parse(schemaEl.textContent || '{}');
    assert.ok(
      parsedClientSchema['@graph'].some(
        (n: any) => n['@type'] === 'PublicationIssue' && n.headline === 'Porcelain Horizon'
      )
    );
    const robotsMeta = dom.window.document.querySelector('meta[name="robots"][data-mimi-unlisted="true"]');
    assert.equal(robotsMeta?.getAttribute('content'), 'noindex, nofollow, noarchive');

    // 3. Transition resolved -> error/404 state on missing/revoked token
    await act(async () => {
      view.rerender(wrap('shr_missing_or_revoked_token_99'));
      await new Promise((r) => setTimeout(r, 40));
    });

    await waitFor(() => {
      assert.match(view.container.textContent || '', /EDITION NOT FOUND OR PRIVATE/i);
    });
    assert.equal(
      dom.window.document.getElementById('mimi-publication-schema'),
      null,
      'JSON-LD must be cleared on missing/private edition'
    );

    view.unmount();
    cleanup();

    const hookErrors = consoleErrors.filter(
      (msg) => /rendered more hooks|rendered fewer hooks|error #310|310/i.test(msg)
    );
    assert.deepEqual(hookErrors, [], `Unexpected React hook errors: ${hookErrors.join('\n')}`);
  } finally {
    console.error = origConsoleError;
    globalThis.fetch = prevFetch;
    (globalThis as any).window = prevWindow;
    (globalThis as any).document = prevDocument;
    if (prevNavigator !== undefined) {
      Object.defineProperty(globalThis, 'navigator', {
        value: prevNavigator,
        configurable: true,
      });
    }
    (globalThis as any).localStorage = prevLocalStorage;
    (globalThis as any).matchMedia = prevMatchMedia;
    dom.window.close();
  }
});

after(async () => {
  try {
    const { getApps, deleteApp } = await import('firebase/app');
    await Promise.all(getApps().map((app) => deleteApp(app).catch(() => {})));
  } catch {
    // Ignore if firebase app was not initialized
  }
});

test('GET /s/:shareToken serves crawler-readable SSR semantic HTML, edition OG metadata, and JSON-LD while strictly enforcing privacy and XSS escaping', async (t) => {
  const server = await createPublicationFixtureServer({ serveFrontend: false });
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const base = `http://127.0.0.1:${addr.port}`;

  const content = buildFallbackZine('Glass Conservatory', 'Editorial', 'avawitty');
  content.title = 'Glass Conservatory </script><script>alert("xss")</script>';
  content.oracular_mirror = 'Botanical architecture seen through winter mist.';
  content.expanded_reflection = 'A quiet study of cast iron ribs, diffused skylight, and tropical ferns.';
  content.pages = [
    {
      pageNumber: 1,
      layoutType: 'editorial-spread',
      headline: 'Act I — Cast Iron Ribs',
      subhead: 'Morning condensation across glass panes',
      bodyCopy: 'Humidity gathers along the arched muntins before noon.',
      imageUrl: 'https://cdn.example.com/glass-conservatory-plate-1.jpg',
    } as any,
  ];
  content.structuralConclusion = 'Architecture becomes atmospheric when glass dissolves the boundary.';
  if (content.conclusionPlate) {
    content.conclusionPlate = {
      ...content.conclusionPlate,
      finalEditorialObservation: 'Architecture becomes atmospheric when glass dissolves the boundary.',
    };
  }

  const publishRes = await publishFixture(`${base}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_glass_conservatory_01',
        userId: 'user_ava',
        ownerEmail: 'SECRET_OWNER_EMAIL@private.example',
        privateNotes: 'SECRET_PRIVATE_NOTE_DO_NOT_LEAK',
        tailorDirectives: 'SECRET_TAILOR_DIRECTIVE_DO_NOT_LEAK',
        apiKey: 'SECRET_API_KEY_DO_NOT_LEAK',
        userHandle: 'avawitty',
        authorCredit: 'Ava Witty',
        timestamp: Date.now(),
        title: content.title,
        subtitle: 'Winter skylight monograph',
        slug: 'glass-conservatory',
        abstract: 'Botanical architecture seen through winter mist.',
        tone: 'Editorial',
        likes: 0,
        isPublic: false,
        shareSourceNotes: false,
        externalLinks: [
          { label: 'Botanical Archive', url: 'https://archive.example.org/conservatory' },
          { label: 'Unsafe Link', url: 'javascript:alert(1)' },
        ],
        content: {
          ...content,
          seedPrompt: 'SECRET_RAW_PROMPT_DO_NOT_LEAK',
          privateNotes: 'SECRET_CONTENT_NOTE_DO_NOT_LEAK',
        },
      },
      visibility: 'unlisted',
    }),
  });
  assert.equal(publishRes.status, 200);
  const { publication } = await publishRes.json();
  const shareToken = publication.shareToken as string;
  assert.ok(shareToken.startsWith('shr_'));

  // Request /s/:shareToken as an AI assistant or link-preview crawler (no JS execution)
  const htmlRes = await fetch(`${base}/s/${shareToken}`, {
    headers: {
      'x-forwarded-host': 'www.mimi.you',
      'x-forwarded-proto': 'https',
    },
  });
  assert.equal(htmlRes.status, 200);
  assert.equal(htmlRes.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
  assert.equal(htmlRes.headers.get('cache-control'), 'no-store');
  const html = await htmlRes.text();

  // 1. Edition-specific Open Graph & Twitter metadata
  assert.match(html, /<meta property="og:title" content="Glass Conservatory &lt;\/script&gt;&lt;script&gt;alert\(&quot;xss&quot;\)&lt;\/script&gt; — Mimi::you" \/>/);
  assert.match(html, /<meta property="og:description" content="Botanical architecture seen through winter mist\." \/>/);
  assert.match(html, new RegExp(`<meta property="og:url" content="https://www\\.mimi\\.you/s/${shareToken}" />`));
  assert.match(html, /<meta property="og:type" content="article" \/>/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image" \/>/);
  assert.match(html, /<meta name="robots" content="noindex, nofollow, noarchive" \/>/);
  assert.equal(html.includes('rel="canonical"'), false, 'Unlisted /s/ routes must omit canonical tag');

  // 2. Edition-specific JSON-LD safely escaped and scoped to /s/:shareToken
  const jsonLdMatch = html.match(/<script id="mimi-publication-schema" type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(jsonLdMatch, 'Authorized /s/:shareToken must include JSON-LD script');
  assert.equal(jsonLdMatch[1].includes('</script>'), false, 'JSON-LD must escape </script> sequences');
  const schema = JSON.parse(jsonLdMatch[1]);
  const issue = schema['@graph'].find((n: any) => n['@type'] === 'PublicationIssue');
  assert.ok(issue);
  assert.equal(issue.url, `https://www.mimi.you/s/${shareToken}`);
  assert.equal(issue.author?.name, 'Ava Witty');
  assert.match(issue.articleBody, /cast iron ribs/i);
  assert.equal(schema['@graph'].some((n: any) => n['@type'] === 'Periodical'), false);

  // 3. Server-rendered semantic HTML readable without client JS
  assert.match(html, /<article itemscope itemtype="https:\/\/schema\.org\/Article" data-mimi-visibility="unlisted">/);
  assert.match(html, /<h1 itemprop="headline">Glass Conservatory &lt;\/script&gt;&lt;script&gt;alert\("xss"\)&lt;\/script&gt;<\/h1>/);
  assert.match(html, /<h2>Act I — Cast Iron Ribs<\/h2>/);
  assert.match(html, /Humidity gathers along the arched muntins before noon\./);
  assert.match(html, /Architecture becomes atmospheric when glass dissolves the boundary\./);
  assert.match(html, /href="https:\/\/archive\.example\.org\/conservatory"/);

  // 4. Strict XSS and Private Field redaction checks
  assert.equal(html.includes('<script>alert("xss")</script>'), false);
  assert.equal(html.includes('javascript:alert(1)'), false);
  assert.equal(html.includes('SECRET_OWNER_EMAIL'), false);
  assert.equal(html.includes('SECRET_PRIVATE_NOTE'), false);
  assert.equal(html.includes('SECRET_TAILOR_DIRECTIVE'), false);
  assert.equal(html.includes('SECRET_API_KEY'), false);
  assert.equal(html.includes('SECRET_RAW_PROMPT'), false);
  assert.equal(html.includes('SECRET_CONTENT_NOTE'), false);

  // 5. buildSharedEditionJsonLd strictly rejects private visibility
  assert.throws(() =>
    buildSharedEditionJsonLd({
      zine: { id: 'p1', title: 'Secret', visibility: 'private' } as any,
      visibility: 'private',
      shareToken: 'shr_private_test',
      shareUrl: 'https://www.mimi.you/s/shr_private_test',
    })
  );

  // 6. Revoking to private immediately returns 404 with zero leaked title/JSON-LD/SSR HTML
  const revokeRes = await publishFixture(`${base}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_glass_conservatory_01',
        userId: 'user_ava',
        userHandle: 'avawitty',
        timestamp: Date.now(),
        title: content.title,
        slug: 'glass-conservatory',
        tone: 'Editorial',
        likes: 0,
        isPublic: false,
        content,
      },
      visibility: 'private',
    }),
  });
  assert.equal(revokeRes.status, 200);

  const revokedRes = await fetch(`${base}/s/${shareToken}`);
  assert.equal(revokedRes.status, 404);
  assert.equal(revokedRes.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
  const revokedHtml = await revokedRes.text();
  assert.equal(revokedHtml.includes('Glass Conservatory'), false);
  assert.equal(revokedHtml.includes('id="mimi-publication-schema"'), false);
  assert.equal(revokedHtml.includes('data-mimi-ssr-edition="true"'), false);
  assert.match(revokedHtml, /<meta name="robots" content="noindex, nofollow, noarchive" \/>/);

  // 7. Sitemap never leaks /s/ tokens
  const sitemapRes = await fetch(`${base}/sitemap.xml`);
  assert.equal(sitemapRes.status, 200);
  const sitemapXml = await sitemapRes.text();
  assert.equal(sitemapXml.includes(shareToken), false);
  assert.equal(sitemapXml.includes('/s/'), false);
});

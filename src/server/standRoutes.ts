import type express from 'express';
import {
  resolveCname,
  resolveTxt,
  lookup as dnsLookup,
} from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import {
  buildStandCanonicalUrl,
  buildStandOgImageUrl,
  buildStandRssUrls,
  computeDomainVerificationToken,
  DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET,
  DEFAULT_MIMI_ORIGIN,
  DEFAULT_STAND_THEME,
  formatIssnSerial,
  generateDnsRecordsForDomain,
  isCustomDomainVerified,
  normalizeStandDomain,
  normalizeStandHandle,
  sanitizeSafeHttpUrl,
  summarizeZineForStand,
  validateStandDomain,
  type PublicStandEditionSummary,
  type PublicStandSnapshot,
} from '../utils/standConfig';
import {
  buildStandJsonFeed,
  buildStandRssXml,
  escapeHtmlAttr,
  renderStandPrintHouseOgCard,
} from '../services/standOgRenderer';
import { verifyFirebaseIdToken } from '../services/firestoreV2AuthPoC';
import type { ZineMetadata } from '../types';

export interface StandServerContext {
  firestorePublicConfig: { projectId: string; databaseId: string } | null;
  publicZineStore: Map<string, { zine: ZineMetadata; publication: any }>;
  resolveRequestAssetOrigin: (req: express.Request) => string;
  publicDir: string;
}

interface CachedStandEntry {
  stand: PublicStandSnapshot;
  editions: PublicStandEditionSummary[];
  updatedAtMs: number;
}

const MAX_STAND_CACHE = 120;
const standCacheByHandle = new Map<string, CachedStandEntry>();
const domainToHandleCache = new Map<string, { handle: string; status: string; updatedAtMs: number }>();

function compactStandHandle(raw: string): string {
  return normalizeStandHandle(raw).replace(/[._-]/g, '');
}

/**
 * Evicts cached stand metadata/editions for a curator after publishing, revoking, or updating handle.
 */
export function invalidateStandCacheForCurator(params: {
  handle?: string;
  ownerId?: string;
}): number {
  const cleanHandle = normalizeStandHandle(params.handle || '');
  const cleanOwnerId = String(params.ownerId || '').trim();
  let removed = 0;

  if (cleanHandle && standCacheByHandle.has(cleanHandle)) {
    standCacheByHandle.delete(cleanHandle);
    removed += 1;
  }

  if (cleanOwnerId || cleanHandle) {
    for (const [cachedHandle, entry] of standCacheByHandle.entries()) {
      const ownerMatches = Boolean(cleanOwnerId && entry.stand?.ownerId === cleanOwnerId);
      const compactMatches = Boolean(
        cleanHandle &&
          compactStandHandle(cleanHandle).length >= 4 &&
          compactStandHandle(cachedHandle) === compactStandHandle(cleanHandle)
      );
      if (ownerMatches || compactMatches) {
        standCacheByHandle.delete(cachedHandle);
        removed += 1;
      }
    }
  }

  return removed;
}

const PLATFORM_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  'mimi.you',
  'www.mimi.you',
  'mimizine.app',
  'www.mimizine.app',
]);

function isPlatformHost(rawHost: string): boolean {
  const host = normalizeStandDomain(rawHost);
  if (!host) return true;
  if (PLATFORM_HOSTS.has(host)) return true;
  if (
    host.endsWith('.run.app') ||
    host.endsWith('.vercel.app') ||
    host.endsWith('.web.app') ||
    host.endsWith('.firebaseapp.com') ||
    host.endsWith('.mimi.you') ||
    host.endsWith('.localhost')
  ) {
    return true;
  }
  return false;
}

export function extractRequestHostname(req: express.Request): string {
  const forwarded = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim();
  const host = forwarded || String(req.headers.host || '').trim();
  return normalizeStandDomain(host);
}

function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (!clean) return true;
  if (clean.startsWith('::ffff:')) return isPrivateOrReservedIp(clean.slice(7));
  const version = net.isIP(clean);
  if (version === 4) {
    const [a, b] = clean.split('.').map(Number);
    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (version === 6) {
    return (
      clean === '::1' ||
      clean === '::' ||
      clean.startsWith('fc') ||
      clean.startsWith('fd') ||
      clean.startsWith('fe80')
    );
  }
  return true;
}

async function queryGoogleDoh(name: string, type: 'TXT' | 'CNAME'): Promise<string[]> {
  const cleanName = normalizeStandDomain(name);
  if (!cleanName) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const url = `https://dns.google/resolve?name=${encodeURIComponent(cleanName)}&type=${type}`;
    const resp = await fetch(url, {
      headers: { Accept: 'application/dns-json' },
      signal: controller.signal,
    });
    if (!resp.ok) return [];
    const data = (await resp.json()) as { Answer?: Array<{ data?: string }> };
    if (!Array.isArray(data?.Answer)) return [];
    return data.Answer.map((a) =>
      String(a?.data || '')
        .replace(/^"|"$/g, '')
        .replace(/\.$/, '')
        .trim()
    ).filter(Boolean);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function lookupTxtRecords(fqdn: string): Promise<string[]> {
  const found = new Set<string>();
  try {
    const native = await resolveTxt(fqdn);
    for (const chunks of native) {
      const joined = chunks.join('').trim();
      if (joined) found.add(joined);
    }
  } catch {
    // fallback to DoH
  }
  if (found.size === 0) {
    const doh = await queryGoogleDoh(fqdn, 'TXT');
    for (const r of doh) found.add(r);
  }
  return Array.from(found);
}

async function lookupCnameRecords(fqdn: string): Promise<string[]> {
  const found = new Set<string>();
  try {
    const native = await resolveCname(fqdn);
    for (const c of native) {
      const clean = c.replace(/\.$/, '').trim().toLowerCase();
      if (clean) found.add(clean);
    }
  } catch {
    // fallback to DoH
  }
  if (found.size === 0) {
    const doh = await queryGoogleDoh(fqdn, 'CNAME');
    for (const r of doh) {
      const clean = r.replace(/\.$/, '').trim().toLowerCase();
      if (clean) found.add(clean);
    }
  }
  return Array.from(found);
}

async function checkPublicHttpsReachable(domain: string): Promise<boolean> {
  try {
    const addrs = await dnsLookup(domain, { all: true });
    if (!addrs.length || addrs.some((a) => isPrivateOrReservedIp(a.address))) {
      return false;
    }
  } catch {
    return false;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const resp = await fetch(`https://${domain}/`, {
      method: 'HEAD',
      redirect: 'manual',
      signal: controller.signal,
    });
    return resp.status >= 200 && resp.status < 400;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFirestoreDocumentRest(
  cfg: { projectId: string; databaseId: string } | null,
  collectionPath: string,
  docId: string
): Promise<Record<string, any> | null> {
  if (!cfg || !docId) return null;
  const endpoint =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}` +
    `/databases/${encodeURIComponent(cfg.databaseId)}` +
    `/documents/${collectionPath}/${encodeURIComponent(docId)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const resp = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { fields?: Record<string, any> };
    return json?.fields || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPublicEditionsForHandle(
  ctx: StandServerContext,
  handle: string,
  ownerId?: string
): Promise<PublicStandEditionSummary[]> {
  const cleanHandle = normalizeStandHandle(handle);
  const bySlug = new Map<string, PublicStandEditionSummary>();

  // 1. In-memory stand preview cache editions
  const cached = standCacheByHandle.get(cleanHandle);
  if (cached?.editions?.length) {
    for (const e of cached.editions) {
      if (e.visibility === 'public') bySlug.set(e.slug, e);
    }
  }

  // 2. Live Firestore shared_publications matching ownerId or authorHandle (strictly public slugs only)
  if (ctx.firestorePublicConfig) {
    const queryEndpoint =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(ctx.firestorePublicConfig.projectId)}` +
      `/databases/${encodeURIComponent(ctx.firestorePublicConfig.databaseId)}` +
      `/documents:runQuery`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const resp = await fetch(queryEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'shared_publications' }],
            where: {
              compositeFilter: {
                op: 'AND',
                filters: [
                  { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'published' } } },
                  { fieldFilter: { field: { fieldPath: 'visibility' }, op: 'EQUAL', value: { stringValue: 'public' } } },
                  { fieldFilter: { field: { fieldPath: 'routeKind' }, op: 'EQUAL', value: { stringValue: 'slug' } } },
                ],
              },
            },
            limit: 200,
          },
        }),
      });
      if (resp.ok) {
        const rows = (await resp.json()) as Array<{ document?: { fields?: Record<string, any> } }>;
        let idx = bySlug.size;
        for (const row of Array.isArray(rows) ? rows : []) {
          const f = row?.document?.fields;
          if (!f) continue;
          const rowOwner = String(f.ownerId?.stringValue || '');
          const rowHandle = normalizeStandHandle(String(f.authorHandle?.stringValue || ''));
          const compactTarget = compactStandHandle(cleanHandle);
          const compactRow = compactStandHandle(rowHandle);
          const matchesCurator =
            (ownerId && rowOwner && rowOwner === ownerId) ||
            (rowHandle && rowHandle === cleanHandle) ||
            (compactTarget.length >= 4 && compactRow && compactRow === compactTarget);
          if (!matchesCurator) continue;

          const slug = String(f.routeKey?.stringValue || '').trim().toLowerCase();
          if (!slug || slug.startsWith('shr_')) continue;
          const title = String(f.title?.stringValue || 'Untitled Edition').trim();
          const cover = String(f.coverImageUrl?.stringValue || '').trim();
          const summary = String(
            f.summary?.stringValue || f.subtitle?.stringValue || f.editorialDescription?.stringValue || ''
          ).trim();
          const msRaw = Number(f.publishedAtMs?.integerValue ?? f.publishedAtMs?.doubleValue);
          const publishedAt = Number.isFinite(msRaw) && msRaw > 0
            ? new Date(msRaw).toISOString()
            : new Date().toISOString();
          const plateCount = Math.max(1, Number(f.pageCount?.integerValue || 6));

          if (!bySlug.has(slug)) {
            idx += 1;
            bySlug.set(slug, {
              id: String(f.zineId?.stringValue || slug),
              slug,
              title,
              subtitle: String(f.subtitle?.stringValue || '').trim(),
              issueNumber: `NO. ${String(idx).padStart(2, '0')}`,
              publishedAt,
              coverImageUrl: cover,
              plateCount,
              specimenPlateUrls: cover ? [cover] : [],
              tags: [],
              editorsNote: summary,
              visibility: 'public',
            });
          }
        }
      }
    } catch {
      // Fall back to in-memory/foundational editions
    } finally {
      clearTimeout(timer);
    }
  }

  // 3. Foundational / publicZineStore editions matching handle (or fallback showcase when curator has none yet)
  let fallbackIdx = bySlug.size;
  for (const [slug, entry] of ctx.publicZineStore.entries()) {
    if (entry.publication?.visibility !== 'public') continue;
    const authorHandle = normalizeStandHandle(
      String(entry.zine?.userHandle || entry.publication?.authorHandle || '')
    );
    const matchesStoreCurator =
      (ownerId && entry.zine?.userId && entry.zine.userId === ownerId) ||
      (authorHandle && authorHandle === cleanHandle) ||
      (compactStandHandle(cleanHandle).length >= 4 &&
        compactStandHandle(authorHandle) === compactStandHandle(cleanHandle));
    if (matchesStoreCurator && !bySlug.has(slug)) {
      fallbackIdx += 1;
      bySlug.set(slug, summarizeZineForStand(entry.zine, fallbackIdx - 1));
    }
  }

  // If this is a foundational demo handle or the curator hasn't published any yet, surface curated foundational editions for preview
  if (bySlug.size === 0 && (cleanHandle === 'mimi' || cleanHandle === 'ava' || cleanHandle === 'curator')) {
    let idx = 0;
    for (const [slug, entry] of ctx.publicZineStore.entries()) {
      if (entry.publication?.visibility !== 'public') continue;
      bySlug.set(slug, summarizeZineForStand(entry.zine, idx));
      idx += 1;
      if (idx >= 6) break;
    }
  }

  return Array.from(bySlug.values())
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .map((ed, idx) => ({
      ...ed,
      issueNumber: `NO. ${String(idx + 1).padStart(2, '0')}`,
    }));
}

export async function resolveStandPayload(
  ctx: StandServerContext,
  params: { handle?: string; host?: string; assetOrigin: string }
): Promise<{
  stand: PublicStandSnapshot;
  editions: PublicStandEditionSummary[];
  resolvedBy: 'handle' | 'custom_domain';
  canonicalUrl: string;
  rssXmlUrl: string;
  jsonFeedUrl: string;
  ogImageUrl: string;
} | null> {
  let targetHandle = normalizeStandHandle(params.handle || '');
  let resolvedBy: 'handle' | 'custom_domain' = 'handle';

  // 1. Custom domain host lookup
  if (!targetHandle && params.host) {
    const cleanHost = normalizeStandDomain(params.host);
    if (cleanHost && !isPlatformHost(cleanHost)) {
      const memRoute = domainToHandleCache.get(cleanHost);
      if (
        memRoute &&
        (memRoute.status === 'verified_ssl_provisioning' || memRoute.status === 'active_https')
      ) {
        targetHandle = memRoute.handle;
        resolvedBy = 'custom_domain';
      } else {
        const routeFields = await fetchFirestoreDocumentRest(
          ctx.firestorePublicConfig,
          'custom_domain_routes',
          cleanHost
        );
        const status = String(routeFields?.status?.stringValue || '');
        const handle = normalizeStandHandle(String(routeFields?.handle?.stringValue || ''));
        if (
          handle &&
          (status === 'verified_ssl_provisioning' || status === 'active_https')
        ) {
          targetHandle = handle;
          resolvedBy = 'custom_domain';
          domainToHandleCache.set(cleanHost, { handle, status, updatedAtMs: Date.now() });
        }
      }
    }
  }

  if (!targetHandle) return null;

  // 2. Resolve stand metadata from memory cache -> Firestore public_stands -> synthesized archival default
  let stand: PublicStandSnapshot | null = standCacheByHandle.get(targetHandle)?.stand || null;

  if (!stand) {
    const fields = await fetchFirestoreDocumentRest(
      ctx.firestorePublicConfig,
      'public_stands',
      targetHandle
    );
    const rawPayload = fields?.payload?.stringValue;
    if (typeof rawPayload === 'string') {
      try {
        stand = JSON.parse(rawPayload) as PublicStandSnapshot;
        if (stand?.customDomain?.domain) {
          domainToHandleCache.set(normalizeStandDomain(stand.customDomain.domain), {
            handle: targetHandle,
            status: stand.customDomain.status,
            updatedAtMs: Date.now(),
          });
        }
      } catch {
        stand = null;
      }
    }
  }

  const editions = await fetchPublicEditionsForHandle(ctx, targetHandle, stand?.ownerId);

  if (!stand) {
    // Allow any valid handle with editions (or direct /@handle preview) to render cleanly with Print-House defaults
    stand = {
      ownerId: '',
      handle: targetHandle,
      issnSerial: formatIssnSerial(targetHandle),
      publicationTitle: `@${targetHandle} Editions`,
      curatorStatement:
        'An archival print-house newsstand of bound zines, plate studies, and curatorial monographs on Mimi.',
      outboundLinks: [],
      layoutMode: 'broadsheet',
      resolvedTheme: { ...DEFAULT_STAND_THEME },
      customDomain: null,
      ogConfig: {
        mode: 'brand_likeness',
        customTitle: '',
        customDescription: '',
        customImageUrl: '',
      },
      updatedAt: new Date().toISOString(),
    };
  }

  const canonicalUrl = buildStandCanonicalUrl(
    {
      handle: stand.handle,
      customDomain: stand.customDomain
        ? {
            domain: stand.customDomain.domain,
            status: stand.customDomain.status,
            cnameHost: '',
            cnameTarget: DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET,
            txtHost: '_mimi-verify',
            txtValue: '',
          }
        : {
            domain: '',
            status: 'unconfigured',
            cnameHost: '',
            cnameTarget: DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET,
            txtHost: '_mimi-verify',
            txtValue: '',
          },
    },
    DEFAULT_MIMI_ORIGIN
  );

  const rss = buildStandRssUrls(
    {
      handle: stand.handle,
      customDomain: stand.customDomain
        ? {
            domain: stand.customDomain.domain,
            status: stand.customDomain.status,
            cnameHost: '',
            cnameTarget: DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET,
            txtHost: '_mimi-verify',
            txtValue: '',
          }
        : {
            domain: '',
            status: 'unconfigured',
            cnameHost: '',
            cnameTarget: DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET,
            txtHost: '_mimi-verify',
            txtValue: '',
          },
    },
    DEFAULT_MIMI_ORIGIN
  );

  const customOgImg =
    stand.ogConfig?.mode === 'custom'
      ? sanitizeSafeHttpUrl(stand.ogConfig.customImageUrl)
      : '';
  const ogImageUrl =
    customOgImg ||
    buildStandOgImageUrl(stand.handle, params.assetOrigin, stand.updatedAt.slice(0, 16));

  return {
    stand,
    editions,
    resolvedBy,
    canonicalUrl,
    rssXmlUrl: rss.rssXmlUrl,
    jsonFeedUrl: rss.jsonFeedUrl,
    ogImageUrl,
  };
}

export function injectStandMetaIntoHtml(params: {
  html: string;
  stand: PublicStandSnapshot;
  editions: PublicStandEditionSummary[];
  issue?: PublicStandEditionSummary | null;
  canonicalUrl: string;
  rssXmlUrl: string;
  ogImageUrl: string;
  resolvedBy: 'handle' | 'custom_domain';
}): string {
  const { html, stand, issue, canonicalUrl, rssXmlUrl, ogImageUrl, resolvedBy } = params;
  const customActive = isCustomDomainVerified(stand.customDomain);
  const siteName =
    customActive && stand.customDomain?.domain
      ? normalizeStandDomain(stand.customDomain.domain)
      : `mimi.you/@${stand.handle}`;

  const isCustomOg = !issue && stand.ogConfig?.mode === 'custom';
  const title = issue
    ? `${issue.title} — ${stand.publicationTitle}`
    : isCustomOg && stand.ogConfig.customTitle
    ? stand.ogConfig.customTitle
    : `${stand.publicationTitle} (${stand.issnSerial})`;

  const description = issue
    ? issue.editorsNote || issue.subtitle || stand.curatorStatement
    : isCustomOg && stand.ogConfig.customDescription
    ? stand.ogConfig.customDescription
    : stand.curatorStatement || 'Archival print-house zine stand on Mimi.';

  const targetUrl = issue
    ? `${canonicalUrl.replace(/\/+$/, '')}/${encodeURIComponent(issue.slug)}`
    : canonicalUrl;

  const themeColor = stand.resolvedTheme?.paperTint || DEFAULT_STAND_THEME.paperTint;

  const ogImageType =
    ogImageUrl.includes('/og-image') || /\.png(?:[?#]|$)/i.test(ogImageUrl)
      ? 'image/png'
      : /\.jpe?g(?:[?#]|$)/i.test(ogImageUrl)
      ? 'image/jpeg'
      : /\.webp(?:[?#]|$)/i.test(ogImageUrl)
      ? 'image/webp'
      : '';

  const structuredData = issue
    ? {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: issue.title,
        description,
        url: targetUrl,
        image: ogImageUrl,
        datePublished: issue.publishedAt,
        author: {
          '@type': 'Person',
          name: stand.publicationTitle || `@${stand.handle}`,
          alternateName: `@${stand.handle}`,
          url: canonicalUrl,
        },
        publisher: {
          '@type': 'Organization',
          name: 'Mimi.you',
          url: DEFAULT_MIMI_ORIGIN,
        },
      }
    : {
        '@context': 'https://schema.org',
        '@type': 'ProfilePage',
        name: title,
        description,
        url: targetUrl,
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: ogImageUrl,
          width: 1200,
          height: 630,
        },
        mainEntity: {
          '@type': 'Person',
          name: stand.publicationTitle || `@${stand.handle}`,
          alternateName: `@${stand.handle}`,
          description,
          url: targetUrl,
          image: ogImageUrl,
          identifier: stand.issnSerial,
        },
      };

  const safeJsonLd = JSON.stringify(structuredData).replace(/</g, '\\u003c');

  // Strip existing OG / Twitter / canonical / theme-color / RSS alternate / JSON-LD tags to avoid duplicates
  let cleaned = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+(?:property|name)="(?:og:[^"]+|twitter:[^"]+|description|theme-color)"[^>]*>/gi, '')
    .replace(/<link\s+rel="(?:canonical|alternate)"[^>]*>/gi, '')
    .replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '');

  const metaTags = [
    `<title>${escapeHtmlAttr(title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(description)}" />`,
    `<meta name="theme-color" content="${escapeHtmlAttr(themeColor)}" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(targetUrl)}" />`,
    `<link rel="alternate" type="application/rss+xml" title="${escapeHtmlAttr(stand.publicationTitle)} RSS Feed" href="${escapeHtmlAttr(rssXmlUrl)}" />`,
    `<meta property="og:type" content="${issue ? 'article' : 'profile'}" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(siteName)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(targetUrl)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    `<meta property="og:image:secure_url" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    ...(ogImageType ? [`<meta property="og:image:type" content="${ogImageType}" />`] : []),
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escapeHtmlAttr(title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtmlAttr(title)}" />`,
    `<script type="application/ld+json">${safeJsonLd}</script>`,
  ];

  if (resolvedBy === 'custom_domain') {
    const safeBootstrap = JSON.stringify({
      handle: stand.handle,
      domain: stand.customDomain?.domain || '',
      issueSlug: issue?.slug || '',
    }).replace(/</g, '\\u003c');
    metaTags.push(
      `<script>window.__MIMI_CUSTOM_DOMAIN_STAND__=${safeBootstrap};</script>`
    );
  }

  return cleaned.replace(/<\/head>/i, `  ${metaTags.join('\n  ')}\n</head>`);
}

export function registerStandApiAndFeedRoutes(
  app: express.Express,
  ctx: StandServerContext
): void {
  // 1. Live DNS verification endpoint for Custom Domain Setup Modal
  app.post('/api/stand/verify-dns', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const rawDomain = String(body.domain || '').trim();
      const validation = validateStandDomain(rawDomain);
      if (!validation.valid) {
        return res.status(400).json({ error: validation.error || 'Invalid domain format.' });
      }

      // Optional Firebase ID token verification; if provided, use verified uid as source of truth
      let callerUid = String(body.uid || '').trim();
      const authHeader = String(req.headers.authorization || '');
      if (authHeader.startsWith('Bearer ')) {
        try {
          const verified = await verifyFirebaseIdToken(authHeader.slice(7).trim());
          if (verified?.ok && verified.caller?.uid) {
            callerUid = verified.caller.uid;
          }
        } catch {
          return res.status(401).json({ error: 'Invalid authentication token.' });
        }
      }
      if (!callerUid) {
        return res.status(400).json({ error: 'Missing curator identity for DNS verification.' });
      }

      const cnameTarget = String(
        body.expectedCnameTarget ||
          process.env.CUSTOM_DOMAIN_CNAME_TARGET ||
          DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET
      )
        .trim()
        .toLowerCase();

      const records = generateDnsRecordsForDomain(validation.normalized, callerUid, cnameTarget);
      const expectedToken = computeDomainVerificationToken(callerUid, validation.normalized);

      const txtHostsToCheck = Array.from(
        new Set([records.txt.fqdn, `_mimi-verify.${validation.rootDomain}`])
      );
      const allFoundTxt: string[] = [];
      for (const fqdn of txtHostsToCheck) {
        const found = await lookupTxtRecords(fqdn);
        allFoundTxt.push(...found);
      }

      const foundCnames = await lookupCnameRecords(records.cname.fqdn);
      const acceptedTargets = new Set([
        cnameTarget.replace(/\.$/, '').toLowerCase(),
        'ghs.googlehosted.com',
        'cname.mimi.you',
      ]);

      const txtVerified = allFoundTxt.some((val) => val.includes(expectedToken));
      const cnameVerified = foundCnames.some((target) =>
        acceptedTargets.has(target.replace(/\.$/, '').toLowerCase())
      );

      let httpsReachable = false;
      if (txtVerified && cnameVerified) {
        httpsReachable = await checkPublicHttpsReachable(validation.normalized);
      }

      let status: 'pending_dns' | 'verified_ssl_provisioning' | 'active_https' = 'pending_dns';
      let detail = '';

      if (txtVerified && cnameVerified && httpsReachable) {
        status = 'active_https';
        detail = `Verified TXT and CNAME records for ${validation.normalized}. HTTPS certificate is active.`;
      } else if (txtVerified && cnameVerified) {
        status = 'verified_ssl_provisioning';
        detail = `TXT and CNAME records verified for ${validation.normalized}. Google Cloud Run SSL certificate provisioning is in progress (typically 5–15 minutes).`;
      } else if (txtVerified && !cnameVerified) {
        status = 'pending_dns';
        detail = `Ownership TXT record verified, but CNAME on ${records.cname.fqdn} does not yet point to ${records.cname.target}.`;
      } else if (!txtVerified && cnameVerified) {
        status = 'pending_dns';
        detail = `CNAME routing detected on ${records.cname.fqdn}, awaiting TXT record ${expectedToken} at ${records.txt.fqdn}.`;
      } else {
        status = 'pending_dns';
        detail = `No matching TXT or CNAME records found yet for ${validation.normalized}. DNS propagation can take 5–30 minutes (ensure Cloudflare proxy is set to DNS Only / Grey Cloud).`;
      }

      const handle = normalizeStandHandle(String(body.handle || ''));
      if (handle && (status === 'verified_ssl_provisioning' || status === 'active_https')) {
        domainToHandleCache.set(validation.normalized, {
          handle,
          status,
          updatedAtMs: Date.now(),
        });
      }

      return res.status(200).json({
        ok: txtVerified && cnameVerified,
        domain: validation.normalized,
        status,
        txtVerified,
        cnameVerified,
        httpsReachable,
        foundTxtRecords: allFoundTxt.slice(0, 8),
        foundCnameRecords: foundCnames.slice(0, 6),
        expectedTxtHost: records.txt.host,
        expectedTxtValue: expectedToken,
        expectedCnameHost: records.cname.host,
        expectedCnameTarget: records.cname.target,
        detail,
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.warn('[Mimi Stand DNS Verify] Lookup error:', err);
      return res.status(500).json({ error: 'DNS verification lookup failed.' });
    }
  });

  // 2. Preview / runtime cache sync when curator saves Stand settings
  app.post('/api/stand/sync-preview', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const snapshot = body.snapshot as PublicStandSnapshot | undefined;
      if (!snapshot || typeof snapshot !== 'object') {
        return res.status(400).json({ error: 'Invalid stand snapshot.' });
      }
      const handle = normalizeStandHandle(snapshot.handle || '');
      if (!handle) {
        return res.status(400).json({ error: 'Missing valid stand handle.' });
      }

      // If Bearer token present, verify ownership matches snapshot.ownerId
      const authHeader = String(req.headers.authorization || '');
      if (authHeader.startsWith('Bearer ')) {
        try {
          const verified = await verifyFirebaseIdToken(authHeader.slice(7).trim());
          if (verified?.ok && verified.caller?.uid && snapshot.ownerId && verified.caller.uid !== snapshot.ownerId) {
            return res.status(403).json({ error: 'Cannot update another curator stand.' });
          }
        } catch {
          return res.status(401).json({ error: 'Invalid authentication token.' });
        }
      }

      const safeEditions: PublicStandEditionSummary[] = Array.isArray(body.editions)
        ? body.editions
            .filter((e: any) => e && typeof e === 'object' && e.visibility === 'public')
            .slice(0, 30)
            .map((e: any, idx: number) => ({
              id: String(e.id || e.slug || `ed-${idx + 1}`).slice(0, 120),
              slug: String(e.slug || e.id || `issue-${idx + 1}`).slice(0, 120),
              title: String(e.title || 'Untitled Edition').slice(0, 140),
              subtitle: String(e.subtitle || '').slice(0, 180),
              issueNumber: String(e.issueNumber || `NO. ${String(idx + 1).padStart(2, '0')}`).slice(0, 24),
              publishedAt: String(e.publishedAt || new Date().toISOString()),
              coverImageUrl: String(e.coverImageUrl || '').slice(0, 1200),
              plateCount: Math.max(1, Math.min(200, Number(e.plateCount || 1))),
              specimenPlateUrls: Array.isArray(e.specimenPlateUrls)
                ? e.specimenPlateUrls.slice(0, 4).map((u: unknown) => String(u || '').slice(0, 1200))
                : [],
              tags: Array.isArray(e.tags)
                ? e.tags.slice(0, 6).map((t: unknown) => String(t || '').slice(0, 40))
                : [],
              editorsNote: String(e.editorsNote || '').slice(0, 400),
              visibility: 'public',
            }))
        : standCacheByHandle.get(handle)?.editions || [];

      const rawHandshake = snapshot.handshakeCard;
      const safeHandshakeCard =
        rawHandshake &&
        typeof rawHandshake === 'object' &&
        rawHandshake.enabled === true &&
        rawHandshake.tasteReading &&
        typeof rawHandshake.tasteReading === 'object' &&
        rawHandshake.tasteReading.enabled === true &&
        rawHandshake.tasteReading.showOnStand !== false
          ? {
              enabled: true,
              displayName: String(rawHandshake.displayName || `@${handle}`).slice(0, 80),
              handle,
              ...(sanitizeSafeHttpUrl(rawHandshake.avatarUrl || '')
                ? { avatarUrl: sanitizeSafeHttpUrl(rawHandshake.avatarUrl || '') }
                : {}),
              ...(rawHandshake.isSwan ? { isSwan: true } : {}),
              ...(rawHandshake.celestialLine
                ? { celestialLine: String(rawHandshake.celestialLine).slice(0, 100) }
                : {}),
              tasteReading: {
                ...rawHandshake.tasteReading,
                enabled: true,
                curatorHandle: handle,
                ...(rawHandshake.tasteReading.includePromptBlock === true &&
                typeof rawHandshake.tasteReading.tailorPromptBlock === 'string'
                  ? { tailorPromptBlock: rawHandshake.tasteReading.tailorPromptBlock.slice(0, 1800) }
                  : { tailorPromptBlock: undefined }),
              },
            }
          : null;

      standCacheByHandle.set(handle, {
        stand: {
          ...snapshot,
          handle,
          issnSerial: formatIssnSerial(handle),
          handshakeCard: safeHandshakeCard,
          outboundLinks: Array.isArray(snapshot.outboundLinks)
            ? snapshot.outboundLinks
                .map((l) => ({
                  label: String(l?.label || '').slice(0, 48),
                  url: sanitizeSafeHttpUrl(l?.url),
                }))
                .filter((l) => l.label && l.url)
                .slice(0, 6)
            : [],
        },
        editions: safeEditions,
        updatedAtMs: Date.now(),
      });

      while (standCacheByHandle.size > MAX_STAND_CACHE) {
        const oldestKey = standCacheByHandle.keys().next().value;
        if (!oldestKey) break;
        standCacheByHandle.delete(oldestKey);
      }

      if (snapshot.customDomain?.domain) {
        const cleanDom = normalizeStandDomain(snapshot.customDomain.domain);
        if (cleanDom) {
          domainToHandleCache.set(cleanDom, {
            handle,
            status: snapshot.customDomain.status,
            updatedAtMs: Date.now(),
          });
        }
      }

      return res.status(200).json({ ok: true, handle });
    } catch {
      return res.status(500).json({ error: 'Could not sync stand snapshot.' });
    }
  });

  // 3. Public Stand Resolution API (?handle= or ?host=)
  app.get('/api/stand/resolve', async (req, res) => {
    try {
      const handle = String(req.query.handle || '').trim();
      const host = String(req.query.host || '').trim() || extractRequestHostname(req);
      const assetOrigin = ctx.resolveRequestAssetOrigin(req);
      const resolved = await resolveStandPayload(ctx, {
        handle: handle || undefined,
        host: handle ? undefined : host,
        assetOrigin,
      });
      if (!resolved) {
        return res.status(404).json({ error: 'User Stand not found.' });
      }
      res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
      return res.status(200).json(resolved);
    } catch (err) {
      console.warn('[Mimi Stand Resolve] Error:', err);
      return res.status(500).json({ error: 'Failed to resolve User Stand.' });
    }
  });

  // 4. Dynamic 1200x630 Print-House OG PNG Card (works WITH OR WITHOUT custom domain!)
  app.get('/api/stand/:handle/og-image', async (req, res) => {
    try {
      const cleanHandle = normalizeStandHandle(String(req.params.handle || ''));
      if (!cleanHandle) {
        return res.status(404).type('text/plain').send('Stand not found.');
      }
      const assetOrigin = ctx.resolveRequestAssetOrigin(req);
      const resolved = await resolveStandPayload(ctx, {
        handle: cleanHandle,
        assetOrigin,
      });
      if (!resolved) {
        return res.status(404).type('text/plain').send('Stand not found.');
      }
      const issueSlug = String(req.query.issue || '').trim().toLowerCase();
      const issue = issueSlug
        ? resolved.editions.find((e) => e.slug.toLowerCase() === issueSlug) || null
        : null;

      const rendered = await renderStandPrintHouseOgCard({
        stand: resolved.stand,
        editions: resolved.editions,
        issue,
        publicDir: path.resolve(ctx.publicDir),
      });

      res.setHeader('ETag', rendered.etag);
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=1800');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('X-Mimi-Stand-OG-Render-Ms', String(rendered.renderMs));
      res.setHeader('X-Mimi-Stand-OG-Cache', rendered.cacheHit ? 'hit' : 'miss');
      if (req.headers['if-none-match'] === rendered.etag) {
        return res.status(304).end();
      }
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Content-Length', String(rendered.buffer.byteLength));
      return res.status(200).send(rendered.buffer);
    } catch (err) {
      console.warn('[Mimi Stand OG PNG] Render error:', err);
      return res.status(500).type('text/plain').send('Failed to render Open Graph card.');
    }
  });

  // 5. Auto-Generated RSS 2.0 & JSON Feed 1.1 endpoints for /@:handle
  app.get('/@:handle/feed.xml', async (req, res) => {
    try {
      const cleanHandle = normalizeStandHandle(String(req.params.handle || ''));
      const assetOrigin = ctx.resolveRequestAssetOrigin(req);
      const resolved = await resolveStandPayload(ctx, { handle: cleanHandle, assetOrigin });
      if (!resolved) {
        return res.status(404).type('text/plain').send('Stand RSS feed not found.');
      }
      const xml = buildStandRssXml({
        stand: resolved.stand,
        editions: resolved.editions,
        canonicalStandUrl: resolved.canonicalUrl,
        assetOrigin,
      });
      res
        .status(200)
        .setHeader('Content-Type', 'application/rss+xml; charset=utf-8')
        .setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600')
        .send(xml);
    } catch (err) {
      console.warn('[Mimi Stand RSS] Error:', err);
      return res.status(500).type('text/plain').send('Failed to generate RSS feed.');
    }
  });

  app.get('/@:handle/feed.json', async (req, res) => {
    try {
      const cleanHandle = normalizeStandHandle(String(req.params.handle || ''));
      const assetOrigin = ctx.resolveRequestAssetOrigin(req);
      const resolved = await resolveStandPayload(ctx, { handle: cleanHandle, assetOrigin });
      if (!resolved) {
        return res.status(404).json({ error: 'Stand JSON feed not found.' });
      }
      const feed = buildStandJsonFeed({
        stand: resolved.stand,
        editions: resolved.editions,
        canonicalStandUrl: resolved.canonicalUrl,
        assetOrigin,
      });
      res
        .status(200)
        .setHeader('Content-Type', 'application/feed+json; charset=utf-8')
        .setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600')
        .json(feed);
    } catch (err) {
      console.warn('[Mimi Stand JSON Feed] Error:', err);
      return res.status(500).json({ error: 'Failed to generate JSON feed.' });
    }
  });

  // 6. Custom-Domain Root /feed.xml & /feed.json (dynamically resolved via Host header)
  app.get('/feed.xml', async (req, res) => {
    try {
      const host = extractRequestHostname(req);
      const assetOrigin = ctx.resolveRequestAssetOrigin(req);
      const resolved = !isPlatformHost(host)
        ? await resolveStandPayload(ctx, { host, assetOrigin })
        : await resolveStandPayload(ctx, { handle: 'mimi', assetOrigin });
      if (!resolved) {
        return res.status(404).type('text/plain').send('No verified Stand found for this host.');
      }
      const xml = buildStandRssXml({
        stand: resolved.stand,
        editions: resolved.editions,
        canonicalStandUrl: resolved.canonicalUrl,
        assetOrigin,
      });
      res
        .status(200)
        .setHeader('Content-Type', 'application/rss+xml; charset=utf-8')
        .setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600')
        .send(xml);
    } catch (err) {
      console.warn('[Mimi Root RSS] Error:', err);
      return res.status(500).type('text/plain').send('Failed to generate RSS feed.');
    }
  });

  app.get('/feed.json', async (req, res) => {
    try {
      const host = extractRequestHostname(req);
      const assetOrigin = ctx.resolveRequestAssetOrigin(req);
      const resolved = !isPlatformHost(host)
        ? await resolveStandPayload(ctx, { host, assetOrigin })
        : await resolveStandPayload(ctx, { handle: 'mimi', assetOrigin });
      if (!resolved) {
        return res.status(404).json({ error: 'No verified Stand found for this host.' });
      }
      const feed = buildStandJsonFeed({
        stand: resolved.stand,
        editions: resolved.editions,
        canonicalStandUrl: resolved.canonicalUrl,
        assetOrigin,
      });
      res
        .status(200)
        .setHeader('Content-Type', 'application/feed+json; charset=utf-8')
        .setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600')
        .json(feed);
    } catch (err) {
      console.warn('[Mimi Root JSON Feed] Error:', err);
      return res.status(500).json({ error: 'Failed to generate JSON feed.' });
    }
  });
}

export async function tryInjectStandHtmlResponse(params: {
  ctx: StandServerContext;
  req: express.Request;
  html: string;
  handle?: string;
  issueSlug?: string;
}): Promise<{ matched: boolean; html: string }> {
  const { ctx, req, html, handle, issueSlug } = params;
  const host = extractRequestHostname(req);
  const assetOrigin = ctx.resolveRequestAssetOrigin(req);

  const resolved = handle
    ? await resolveStandPayload(ctx, { handle, assetOrigin })
    : !isPlatformHost(host)
    ? await resolveStandPayload(ctx, { host, assetOrigin })
    : null;

  if (!resolved) return { matched: false, html };

  const cleanIssue = String(issueSlug || '').trim().toLowerCase();
  const matchedIssue = cleanIssue
    ? resolved.editions.find((e) => e.slug.toLowerCase() === cleanIssue) || null
    : null;

  const ogImageUrl = matchedIssue
    ? `${assetOrigin}/api/stand/${encodeURIComponent(resolved.stand.handle)}/og-image?issue=${encodeURIComponent(matchedIssue.slug)}`
    : resolved.ogImageUrl;

  const injected = injectStandMetaIntoHtml({
    html,
    stand: resolved.stand,
    editions: resolved.editions,
    issue: matchedIssue,
    canonicalUrl: resolved.canonicalUrl,
    rssXmlUrl: resolved.rssXmlUrl,
    ogImageUrl,
    resolvedBy: resolved.resolvedBy,
  });

  return { matched: true, html: injected };
}

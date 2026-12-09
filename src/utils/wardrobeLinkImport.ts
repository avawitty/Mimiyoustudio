import type { WardrobeCategory } from '../types';
import { deriveMetadataFromFilename } from './wardrobeBatchImport';

export type WardrobeLinkImportMode = 'auto' | 'single' | 'collection';

export interface ExtractedWardrobeLinkItem {
  title: string;
  brandOrMaker?: string;
  category: WardrobeCategory;
  color?: string;
  materials?: string;
  fiber?: string;
  season?: string;
  silhouette?: string;
  purchasePrice?: number;
  currency?: string;
  imageUrl?: string;
  assetDataUrl?: string;
  assetMimeType?: string;
  sourceUrl: string;
  affiliateUrl?: string;
  description?: string;
  tags?: string[];
}

export interface WardrobeLinkImportResult {
  mode: 'single' | 'collection';
  sourceUrl: string;
  resolvedUrl: string;
  domain: string;
  collectionTitle?: string;
  items: ExtractedWardrobeLinkItem[];
  warnings?: string[];
}

const ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&middot;': '·',
};

export function decodeHtmlText(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:amp|lt|gt|quot|#39|#x27|apos|nbsp|mdash|ndash|middot);/gi, (m) => {
      return ENTITY_MAP[m.toLowerCase()] ?? m;
    })
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Validates and normalizes user-supplied external links.
 * Strictly permits only http: and https: URLs to prevent javascript:/data: injection.
 */
export function sanitizeExternalHttpUrl(raw?: string | null): string | undefined {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return undefined;
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export interface ParsedExternalLink {
  originalUrl: string;
  fetchUrl: string;
  canonicalSourceUrl: string;
  affiliateUrl?: string;
  isAffiliate: boolean;
  hostLabel: string;
}

const AFFILIATE_HOST_PATTERN =
  /(?:^|\.)(?:rstyle\.me|shopltk\.com|shopmy\.us|howl\.me|narrativ\.com|skimresources\.com|linksynergy\.com|awin1\.com|pjtra\.com|pntra\.com|gopjn\.com|dpbolvw\.net|tkqlhce\.com|anrdoezrs\.net|jdoqocy\.com|kqzyfj\.com|shareasale\.com|go\.magik\.ly|bit\.ly|amzn\.to)$/i;

const AFFILIATE_PARAM_KEYS = new Set([
  'aff',
  'aff_id',
  'affiliate',
  'affiliate_id',
  'tag',
  'ref',
  'ref_id',
  'cjevent',
  'irclickid',
  'irgwc',
  'ranmid',
  'raneaid',
  'ransiteid',
  'clickid',
  'partner',
  'partner_id',
  'subid',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_affiliate',
  'mkt_tok',
]);

const TRACKING_STRIP_KEYS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_affiliate',
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
  'igshid',
]);

/**
 * Parses a user-supplied external or affiliate URL into:
 * - `fetchUrl`: unwrapped destination URL if embedded safely in known redirect params, else original URL
 * - `canonicalSourceUrl`: clean archival reference URL with tracking query noise stripped
 * - `affiliateUrl`: preserved original URL when affiliate host/params are detected
 */
export function parseExternalAffiliateLink(raw?: string | null): ParsedExternalLink | null {
  const sanitized = sanitizeExternalHttpUrl(raw);
  if (!sanitized) return null;

  let parsed: URL;
  try {
    parsed = new URL(sanitized);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./i, '');
  let isAffiliate = AFFILIATE_HOST_PATTERN.test(host);

  for (const key of parsed.searchParams.keys()) {
    if (AFFILIATE_PARAM_KEYS.has(key.toLowerCase())) {
      isAffiliate = true;
      break;
    }
  }

  // Safely unwrap embedded destination URL in common affiliate redirect parameters
  let unwrappedDestination: string | undefined;
  for (const paramKey of ['murl', 'url', 'u', 'ued', 'redirect', 'dest', 'target']) {
    const rawDest = parsed.searchParams.get(paramKey);
    if (!rawDest) continue;
    const safeDest = sanitizeExternalHttpUrl(rawDest);
    if (safeDest && safeDest !== sanitized) {
      unwrappedDestination = safeDest;
      isAffiliate = true;
      break;
    }
  }

  const fetchUrl = unwrappedDestination || sanitized;
  let canonicalSourceUrl = fetchUrl;
  try {
    const cleanTarget = new URL(fetchUrl);
    for (const key of Array.from(cleanTarget.searchParams.keys())) {
      if (TRACKING_STRIP_KEYS.has(key.toLowerCase())) {
        cleanTarget.searchParams.delete(key);
      }
    }
    canonicalSourceUrl = cleanTarget.toString();
  } catch {
    canonicalSourceUrl = fetchUrl;
  }

  const hostLabel = new URL(canonicalSourceUrl).hostname.replace(/^www\./i, '');
  return {
    originalUrl: sanitized,
    fetchUrl,
    canonicalSourceUrl,
    affiliateUrl: isAffiliate ? sanitized : undefined,
    isAffiliate,
    hostLabel,
  };
}

export function resolveSafeRelativeUrl(
  rawUrl: string | undefined | null,
  baseUrl: string
): string | undefined {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return undefined;
  if (/^(?:javascript|vbscript|data):/i.test(trimmed)) return undefined;
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return undefined;
    }
    return resolved.toString();
  } catch {
    return undefined;
  }
}

function formatBrandFromDomain(domain: string): string {
  const cleaned = domain
    .replace(/^www\./i, '')
    .replace(/^shop\./i, '')
    .replace(/^store\./i, '')
    .split('.')[0]
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((w) => (w.length <= 2 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

function parseNumericPrice(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.round(raw * 100) / 100;
  }
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.replace(/,/g, '').match(/\d+(?:\.\d{1,2})?/);
  if (!cleaned) return undefined;
  const parsed = Number(cleaned[0]);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : undefined;
}

function extractSeasonCue(text: string): string | undefined {
  const m = text.match(/\b((?:AW|FW|SS|PF|RS|Spring|Summer|Autumn|Fall|Winter|Resort|Pre-Fall)\s*['’]?\d{2,4})\b/i);
  return m?.[1]?.trim();
}

function extractSilhouetteCue(text: string): string | undefined {
  const m = text.match(
    /\b(oversized|relaxed|tailored|boxy|cropped|column|draped|sculptural|slim[- ]fit|wide[- ]leg|straight[- ]leg|a[- ]line|double[- ]breasted|single[- ]breasted|belted|pleated)\b/i
  );
  if (!m?.[1]) return undefined;
  const label = m[1].trim();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function extractMetaTag(html: string, attr: 'property' | 'name', key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const r1 = new RegExp(
    `<meta\\b[^>]*\\b${attr}=["']${escaped}["'][^>]*\\bcontent=["']([^"']*)["'][^>]*>`,
    'i'
  );
  const r2 = new RegExp(
    `<meta\\b[^>]*\\bcontent=["']([^"']*)["'][^>]*\\b${attr}=["']${escaped}["'][^>]*>`,
    'i'
  );
  const match = html.match(r1) || html.match(r2);
  return match?.[1] ? decodeHtmlText(match[1]) : null;
}

function pickImageUrlFromJsonLd(rawImage: unknown, baseUrl: string): string | undefined {
  if (!rawImage) return undefined;
  if (typeof rawImage === 'string') return resolveSafeRelativeUrl(rawImage, baseUrl);
  if (Array.isArray(rawImage)) {
    for (const entry of rawImage) {
      const resolved = pickImageUrlFromJsonLd(entry, baseUrl);
      if (resolved) return resolved;
    }
    return undefined;
  }
  if (typeof rawImage === 'object') {
    const obj = rawImage as Record<string, unknown>;
    return (
      resolveSafeRelativeUrl(typeof obj.url === 'string' ? obj.url : undefined, baseUrl) ||
      resolveSafeRelativeUrl(typeof obj.contentUrl === 'string' ? obj.contentUrl : undefined, baseUrl)
    );
  }
  return undefined;
}

function extractBrandFromNode(brandNode: unknown): string | undefined {
  if (!brandNode) return undefined;
  if (typeof brandNode === 'string') return decodeHtmlText(brandNode) || undefined;
  if (typeof brandNode === 'object') {
    const obj = brandNode as Record<string, unknown>;
    if (typeof obj.name === 'string') return decodeHtmlText(obj.name) || undefined;
  }
  return undefined;
}

function extractOfferPrice(offersNode: unknown): { price?: number; currency?: string; url?: string } {
  if (!offersNode) return {};
  const list = Array.isArray(offersNode) ? offersNode : [offersNode];
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const price =
      parseNumericPrice(obj.price) ??
      parseNumericPrice(obj.lowPrice) ??
      parseNumericPrice(obj.highPrice);
    const currency = typeof obj.priceCurrency === 'string' ? obj.priceCurrency.trim() : undefined;
    const url = typeof obj.url === 'string' ? obj.url.trim() : undefined;
    if (price !== undefined || url) {
      return { price, currency, url };
    }
  }
  return {};
}

function normalizeJsonLdProduct(
  node: Record<string, unknown>,
  baseUrl: string,
  fallbackBrand: string
): ExtractedWardrobeLinkItem | null {
  const rawName = typeof node.name === 'string' ? decodeHtmlText(node.name) : '';
  if (!rawName || rawName.length < 2) return null;

  const rawDesc = typeof node.description === 'string' ? decodeHtmlText(node.description) : '';
  const rawCategory = typeof node.category === 'string' ? decodeHtmlText(node.category) : '';
  const combinedHint = `${rawName} ${rawCategory} ${rawDesc}`;
  const inferred = deriveMetadataFromFilename(combinedHint, 'Outerwear');

  const offer = extractOfferPrice(node.offers);
  const itemUrl =
    resolveSafeRelativeUrl(typeof node.url === 'string' ? node.url : offer.url, baseUrl) || baseUrl;
  const imageUrl = pickImageUrlFromJsonLd(node.image, baseUrl);
  const brandOrMaker = extractBrandFromNode(node.brand) || fallbackBrand || undefined;
  const color =
    (typeof node.color === 'string' ? decodeHtmlText(node.color) : '') || inferred.color || undefined;
  const materials =
    (typeof node.material === 'string' ? decodeHtmlText(node.material) : '') ||
    inferred.materials ||
    undefined;

  return {
    title: rawName.slice(0, 140),
    brandOrMaker,
    category: inferred.category,
    color,
    materials,
    fiber: materials,
    season: extractSeasonCue(combinedHint),
    silhouette: extractSilhouetteCue(combinedHint),
    purchasePrice: offer.price,
    currency: offer.currency,
    imageUrl,
    sourceUrl: itemUrl,
    description: rawDesc ? rawDesc.slice(0, 260) : undefined,
  };
}

function isLikelyUiNoiseImage(url: string): boolean {
  return /(?:sprite|favicon|logo|icon|badge|pixel|spacer|blank|avatar|facebook_share_image|apple-touch-icon|\.svg(?:\?|$))/i.test(
    url
  );
}

function cleanPageTitle(rawTitle: string, siteName?: string): string {
  let cleaned = decodeHtmlText(rawTitle);
  if (siteName) {
    const escaped = siteName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(`\\s*[|\\-–—·•:]\\s*${escaped}\\s*$`, 'i'), '').trim();
  }
  return cleaned.replace(/\s*[|\\-–—]\s*(?:Official Site|Online Store|Shop Online)\s*$/i, '').trim();
}

export function extractWardrobeItemsFromShopifyJson(
  payload: unknown,
  baseUrl: string,
  fallbackBrand: string,
  maxItems = 24
): ExtractedWardrobeLinkItem[] {
  if (!payload || typeof payload !== 'object') return [];
  const root = payload as Record<string, unknown>;
  const rawProducts: Record<string, unknown>[] = Array.isArray(root.products)
    ? (root.products as Record<string, unknown>[])
    : root.product && typeof root.product === 'object'
    ? [root.product as Record<string, unknown>]
    : [];

  const results: ExtractedWardrobeLinkItem[] = [];
  const origin = new URL(baseUrl).origin;

  for (const prod of rawProducts) {
    if (results.length >= maxItems) break;
    const title = typeof prod.title === 'string' ? decodeHtmlText(prod.title) : '';
    if (!title) continue;
    const handle = typeof prod.handle === 'string' ? prod.handle.trim() : '';
    const sourceUrl = handle
      ? resolveSafeRelativeUrl(`/products/${encodeURIComponent(handle)}`, origin) || baseUrl
      : baseUrl;
    const vendor = typeof prod.vendor === 'string' ? decodeHtmlText(prod.vendor) : fallbackBrand;
    const productType = typeof prod.product_type === 'string' ? decodeHtmlText(prod.product_type) : '';
    const bodyText = typeof prod.body_html === 'string' ? decodeHtmlText(prod.body_html) : '';
    const combinedHint = `${title} ${productType} ${bodyText}`;
    const inferred = deriveMetadataFromFilename(combinedHint, 'Outerwear');

    const variants = Array.isArray(prod.variants) ? (prod.variants as Record<string, unknown>[]) : [];
    const firstVariant = variants[0];
    const price = parseNumericPrice(firstVariant?.price);

    const images = Array.isArray(prod.images) ? (prod.images as Record<string, unknown>[]) : [];
    const imageUrl =
      resolveSafeRelativeUrl(
        typeof images[0]?.src === 'string'
          ? images[0].src
          : typeof (prod.image as Record<string, unknown> | undefined)?.src === 'string'
          ? String((prod.image as Record<string, unknown>).src)
          : undefined,
        origin
      ) || undefined;

    const rawTags = Array.isArray(prod.tags)
      ? prod.tags.map((t) => decodeHtmlText(String(t))).filter(Boolean)
      : typeof prod.tags === 'string'
      ? prod.tags
          .split(',')
          .map((t) => decodeHtmlText(t))
          .filter(Boolean)
      : [];

    results.push({
      title: title.slice(0, 140),
      brandOrMaker: vendor || undefined,
      category: inferred.category,
      color: inferred.color || undefined,
      materials: inferred.materials || undefined,
      fiber: inferred.materials || undefined,
      season: extractSeasonCue(combinedHint),
      silhouette: extractSilhouetteCue(combinedHint),
      purchasePrice: price,
      imageUrl,
      sourceUrl,
      description: bodyText ? bodyText.slice(0, 260) : undefined,
      tags: rawTags.slice(0, 6),
    });
  }

  return results;
}

/**
 * Parses an HTML document (single product page, fashion collection, lookbook,
 * or curated list) into structured wardrobe items without executing scripts.
 */
export function extractWardrobeItemsFromHtml(
  html: string,
  finalUrl: URL,
  options?: { mode?: WardrobeLinkImportMode; maxItems?: number }
): WardrobeLinkImportResult {
  const mode = options?.mode || 'auto';
  const maxItems = Math.max(1, Math.min(options?.maxItems ?? 20, 24));
  const baseUrl = finalUrl.toString();
  const domain = finalUrl.hostname.replace(/^www\./i, '');

  const ogSiteName = extractMetaTag(html, 'property', 'og:site_name') || '';
  const fallbackBrand = ogSiteName || formatBrandFromDomain(domain);

  const rawPageTitle =
    extractMetaTag(html, 'property', 'og:title') ||
    extractMetaTag(html, 'name', 'twitter:title') ||
    decodeHtmlText(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '') ||
    domain;
  const cleanedPageTitle = cleanPageTitle(rawPageTitle, ogSiteName);

  const ogDescription =
    extractMetaTag(html, 'property', 'og:description') ||
    extractMetaTag(html, 'name', 'description') ||
    '';

  const ogImage = resolveSafeRelativeUrl(
    extractMetaTag(html, 'property', 'og:image:secure_url') ||
      extractMetaTag(html, 'property', 'og:image') ||
      extractMetaTag(html, 'name', 'twitter:image'),
    baseUrl
  );

  const ogPrice = parseNumericPrice(
    extractMetaTag(html, 'property', 'product:price:amount') ||
      extractMetaTag(html, 'property', 'og:price:amount') ||
      extractMetaTag(html, 'name', 'twitter:data1')
  );
  const ogCurrency =
    extractMetaTag(html, 'property', 'product:price:currency') ||
    extractMetaTag(html, 'property', 'og:price:currency') ||
    undefined;
  const ogBrand =
    extractMetaTag(html, 'property', 'product:brand') ||
    extractMetaTag(html, 'property', 'og:brand') ||
    fallbackBrand;

  const dedupeKey = (item: ExtractedWardrobeLinkItem): string => {
    return `${item.title.toLowerCase()}::${(item.imageUrl || item.sourceUrl).toLowerCase()}`;
  };

  const discovered: ExtractedWardrobeLinkItem[] = [];
  const seen = new Set<string>();
  const pushItem = (item: ExtractedWardrobeLinkItem | null) => {
    if (!item || discovered.length >= maxItems) return;
    const key = dedupeKey(item);
    if (seen.has(key)) return;
    seen.add(key);
    discovered.push(item);
  };

  // 1. Structured JSON-LD extraction (Product, ProductGroup, ItemList, CollectionPage)
  const jsonLdBlocks = html.matchAll(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  let collectionTitleFromLd: string | undefined;

  for (const block of jsonLdBlocks) {
    try {
      const parsed = JSON.parse(block[1]);
      const queue: unknown[] = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length > 0 && discovered.length < maxItems) {
        const node = queue.shift();
        if (!node || typeof node !== 'object') continue;
        const obj = node as Record<string, unknown>;
        if (Array.isArray(obj['@graph'])) queue.push(...obj['@graph']);

        const rawType = obj['@type'];
        const types = (Array.isArray(rawType) ? rawType : [rawType])
          .map((t) => String(t || '').toLowerCase())
          .filter(Boolean);

        if (types.some((t) => t === 'collectionpage' || t === 'itemlist')) {
          if (typeof obj.name === 'string' && !collectionTitleFromLd) {
            collectionTitleFromLd = decodeHtmlText(obj.name);
          }
          if (Array.isArray(obj.itemListElement)) {
            for (const entry of obj.itemListElement) {
              if (!entry || typeof entry !== 'object') continue;
              const el = entry as Record<string, unknown>;
              if (el.item && typeof el.item === 'object') {
                queue.push(el.item);
              } else if (typeof el.name === 'string' && (el.url || el.image)) {
                pushItem(normalizeJsonLdProduct(el, baseUrl, ogBrand));
              }
            }
          }
          if (obj.mainEntity && typeof obj.mainEntity === 'object') {
            queue.push(obj.mainEntity);
          }
        }

        if (types.some((t) => t === 'product' || t === 'productgroup')) {
          pushItem(normalizeJsonLdProduct(obj, baseUrl, ogBrand));
        }
      }
    } catch {
      // Ignore malformed third-party JSON-LD
    }
  }

  // 2. HTML product/collection card anchors (when collection mode or multi-card page)
  const shouldScanCollectionCards =
    mode === 'collection' || (mode === 'auto' && discovered.length < 2);

  if (shouldScanCollectionCards) {
    const anchorMatches = html.matchAll(/<a\b([^>]*href=["']([^"']+)["'][^>]*)>([\s\S]{1,1800}?)<\/a>/gi);
    const cardCandidates: ExtractedWardrobeLinkItem[] = [];
    const cardSeenUrls = new Set<string>();

    for (const match of anchorMatches) {
      if (cardCandidates.length >= maxItems) break;
      const anchorAttrs = match[1] || '';
      const rawHref = match[2] || '';
      const innerHtml = match[3] || '';

      const imgMatch = innerHtml.match(/<img\b([^>]+)>/i);
      if (!imgMatch) continue;
      const imgAttrs = imgMatch[1] || '';

      const rawSrc =
        imgAttrs.match(/\b(?:data-src|data-lazy-src|src)=["']([^"']+)["']/i)?.[1] ||
        imgAttrs.match(/\bsrcset=["']([^"'\s,]+)/i)?.[1];
      const resolvedImg = resolveSafeRelativeUrl(rawSrc, baseUrl);
      if (!resolvedImg || isLikelyUiNoiseImage(resolvedImg)) continue;

      const resolvedHref = resolveSafeRelativeUrl(rawHref, baseUrl);
      if (!resolvedHref || cardSeenUrls.has(resolvedHref)) continue;

      const imgAlt = decodeHtmlText(imgAttrs.match(/\balt=["']([^"']*)["']/i)?.[1] || '');
      const ariaTitle = decodeHtmlText(
        anchorAttrs.match(/\b(?:aria-label|title)=["']([^"']*)["']/i)?.[1] || ''
      );
      const innerText = decodeHtmlText(innerHtml);
      const candidateTitle =
        (imgAlt.length >= 4 && imgAlt.length <= 120 ? imgAlt : '') ||
        (ariaTitle.length >= 4 && ariaTitle.length <= 120 ? ariaTitle : '') ||
        (innerText.length >= 4 && innerText.length <= 120 ? innerText : '');

      if (!candidateTitle || /^(?:home|shop|menu|cart|search|sign in|login|view all)$/i.test(candidateTitle)) {
        continue;
      }

      const priceMatch = innerText.match(/(?:\$|USD\s*|€|£)\s*(\d[\d,]*(?:\.\d{2})?)/i);
      const cardPrice = priceMatch ? parseNumericPrice(priceMatch[1]) : undefined;
      const cleanCardTitle = candidateTitle
        .replace(/(?:\$|USD\s*|€|£)\s*\d[\d,]*(?:\.\d{2})?/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!cleanCardTitle || cleanCardTitle.length < 3) continue;

      const inferred = deriveMetadataFromFilename(cleanCardTitle, 'Outerwear');
      cardSeenUrls.add(resolvedHref);
      cardCandidates.push({
        title: cleanCardTitle.slice(0, 140),
        brandOrMaker: ogBrand || undefined,
        category: inferred.category,
        color: inferred.color || undefined,
        materials: inferred.materials || undefined,
        fiber: inferred.materials || undefined,
        season: extractSeasonCue(cleanCardTitle),
        silhouette: extractSilhouetteCue(cleanCardTitle),
        purchasePrice: cardPrice,
        imageUrl: resolvedImg,
        sourceUrl: resolvedHref,
      });
    }

    // Only accept scanned card candidates when explicitly in collection mode or when >= 2 distinct product cards exist
    if (mode === 'collection' || cardCandidates.length >= 2) {
      for (const candidate of cardCandidates) {
        pushItem(candidate);
      }
    }
  }

  // 3. Single-page OpenGraph fallback if nothing structured was found (or mode === 'single')
  const ogHint = `${cleanedPageTitle} ${ogDescription}`;
  const ogInferred = deriveMetadataFromFilename(ogHint, 'Outerwear');
  const primaryFallbackItem: ExtractedWardrobeLinkItem = {
    title: (cleanedPageTitle || domain).slice(0, 140),
    brandOrMaker: ogBrand || undefined,
    category: ogInferred.category,
    color: ogInferred.color || undefined,
    materials: ogInferred.materials || undefined,
    fiber: ogInferred.materials || undefined,
    season: extractSeasonCue(ogHint),
    silhouette: extractSilhouetteCue(ogHint),
    purchasePrice: ogPrice,
    currency: ogCurrency,
    imageUrl: ogImage,
    sourceUrl: baseUrl,
    description: ogDescription ? ogDescription.slice(0, 260) : undefined,
  };

  if (mode === 'single') {
    const chosen = discovered[0] || primaryFallbackItem;
    if (!chosen.imageUrl && ogImage) chosen.imageUrl = ogImage;
    if (!chosen.purchasePrice && ogPrice !== undefined) chosen.purchasePrice = ogPrice;
    return {
      mode: 'single',
      sourceUrl: baseUrl,
      resolvedUrl: baseUrl,
      domain,
      items: [chosen],
    };
  }

  if (discovered.length === 0) {
    discovered.push(primaryFallbackItem);
  } else if (discovered.length === 1 && !discovered[0].imageUrl && ogImage) {
    discovered[0].imageUrl = ogImage;
  }

  const resolvedMode: 'single' | 'collection' = discovered.length > 1 ? 'collection' : 'single';
  return {
    mode: resolvedMode,
    sourceUrl: baseUrl,
    resolvedUrl: baseUrl,
    domain,
    collectionTitle:
      resolvedMode === 'collection' ? collectionTitleFromLd || cleanedPageTitle || domain : undefined,
    items: discovered.slice(0, maxItems),
  };
}

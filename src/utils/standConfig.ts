import type {
  TailorCalibrationInput,
  TasteReadingProfile,
  UserProfile,
  ZineMetadata,
} from '../types';
import { resolveZineContinuumBridge } from './continuumBridge';

export type StandLayoutMode = 'broadsheet' | 'archive_index' | 'gallery_table';

export type CustomDomainStatus =
  | 'unconfigured'
  | 'pending_dns'
  | 'verified_ssl_provisioning'
  | 'active_https';

export type StandFontPairing = 'cormorant_jetbrains' | 'im_fell_ibm' | 'editorial_classic';

export type StandBorderRadius = 'none' | 'sm' | 'md';

export interface StandBrandLikenessTheme {
  paperTint: string;
  inkColor: string;
  accentColor: string;
  mutedInkColor: string;
  borderColor: string;
  fontPairing: StandFontPairing;
  borderRadius: StandBorderRadius;
  paperGrain: number; // 0 to 1
}

export interface StandOutboundLink {
  label: string;
  url: string;
}

export interface StandCustomDomainConfig {
  domain: string;
  status: CustomDomainStatus;
  cnameHost: string;
  cnameTarget: string;
  txtHost: string;
  txtValue: string;
  verifiedAt?: string | null;
  lastCheckedAt?: string | null;
  lastCheckDetail?: string | null;
}

export interface StandOgConfig {
  mode: 'brand_likeness' | 'custom';
  customTitle: string;
  customDescription: string;
  customImageUrl: string;
}

export interface UserStandConfig {
  ownerId: string;
  handle: string;
  publicationTitle: string;
  curatorStatement: string;
  outboundLinks: StandOutboundLink[];
  layoutMode: StandLayoutMode;
  pinnedIssueSlug?: string;
  syncWithBrandLikeness: boolean;
  themeOverride: StandBrandLikenessTheme;
  customDomain: StandCustomDomainConfig;
  ogConfig: StandOgConfig;
  updatedAt: string;
}

export interface PublicStandEditionSummary {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  issueNumber: string;
  publishedAt: string;
  coverImageUrl: string;
  plateCount: number;
  specimenPlateUrls: string[];
  tags: string[];
  editorsNote: string;
  visibility: 'public' | 'unlisted' | 'private';
  forkedFrom?: {
    kind: 'bridged_fork' | 'continuum_bridge';
    title: string;
    handle?: string;
    slug?: string;
    generation: number;
  };
}

export interface PublicStandHandshakeCard {
  enabled: boolean;
  displayName: string;
  handle: string;
  avatarUrl?: string;
  isSwan?: boolean;
  celestialLine?: string;
  tasteReading: TasteReadingProfile;
}

export interface PublicStandSnapshot {
  ownerId: string;
  handle: string;
  issnSerial: string;
  publicationTitle: string;
  curatorStatement: string;
  outboundLinks: StandOutboundLink[];
  layoutMode: StandLayoutMode;
  pinnedIssueSlug?: string;
  resolvedTheme: StandBrandLikenessTheme;
  customDomain: {
    domain: string;
    status: CustomDomainStatus;
  } | null;
  ogConfig: StandOgConfig;
  handshakeCard?: PublicStandHandshakeCard | null;
  updatedAt: string;
}

export const DEFAULT_MIMI_ORIGIN = 'https://www.mimi.you';

export const DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET: string =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_CUSTOM_DOMAIN_CNAME_TARGET) ||
  (typeof process !== 'undefined' && process.env?.CUSTOM_DOMAIN_CNAME_TARGET) ||
  'ghs.googlehosted.com';

export const DEFAULT_STAND_THEME: StandBrandLikenessTheme = {
  paperTint: '#F6F3EC',
  inkColor: '#171614',
  accentColor: '#0D7A53',
  mutedInkColor: '#5C5850',
  borderColor: '#DDD6C9',
  fontPairing: 'cormorant_jetbrains',
  borderRadius: 'md',
  paperGrain: 0.28,
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const DOMAIN_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const IPV4_RE = /^\d{1,3}(\.\d{1,3}){3}$/;

export function sanitizeHexColor(input: unknown, fallback: string): string {
  const s = String(input || '').trim();
  return HEX_COLOR_RE.test(s) ? s.toUpperCase() : fallback;
}

export function sanitizeSafeHttpUrl(raw: unknown): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function normalizeStandHandle(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 30);
}

export function formatIssnSerial(handle: string): string {
  const clean = normalizeStandHandle(handle) || 'CURATOR';
  return `ISSN // @${clean.toUpperCase()}`;
}

export function normalizeStandDomain(raw: string): string {
  let value = String(raw || '').trim().toLowerCase();
  value = value.replace(/^https?:\/\//, '');
  value = value.replace(/\/.*$/, '');
  value = value.replace(/:\d+$/, '');
  value = value.replace(/\.+$/, '');
  return value;
}

export interface DomainValidationResult {
  valid: boolean;
  normalized: string;
  isApex: boolean;
  subdomainLabel: string;
  rootDomain: string;
  error?: string;
}

export function validateStandDomain(raw: string): DomainValidationResult {
  const normalized = normalizeStandDomain(raw);
  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      isApex: false,
      subdomainLabel: '',
      rootDomain: '',
      error: 'Enter a domain or subdomain such as zine.yourname.com.',
    };
  }
  if (normalized.length > 253) {
    return {
      valid: false,
      normalized,
      isApex: false,
      subdomainLabel: '',
      rootDomain: '',
      error: 'Domain name exceeds the 253-character DNS limit.',
    };
  }
  if (
    normalized === 'localhost' ||
    normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.internal') ||
    IPV4_RE.test(normalized) ||
    normalized.includes(':')
  ) {
    return {
      valid: false,
      normalized,
      isApex: false,
      subdomainLabel: '',
      rootDomain: '',
      error: 'Enter a public domain name (IP addresses and local hostnames are not supported).',
    };
  }
  if (normalized === 'mimi.you' || normalized.endsWith('.mimi.you')) {
    return {
      valid: false,
      normalized,
      isApex: false,
      subdomainLabel: '',
      rootDomain: '',
      error: 'Use an external domain you own rather than a mimi.you address.',
    };
  }

  const labels = normalized.split('.');
  if (labels.length < 2) {
    return {
      valid: false,
      normalized,
      isApex: false,
      subdomainLabel: '',
      rootDomain: '',
      error: 'Include a valid top-level domain (for example .com, .org, or .studio).',
    };
  }

  for (const label of labels) {
    if (!DOMAIN_LABEL_RE.test(label)) {
      return {
        valid: false,
        normalized,
        isApex: false,
        subdomainLabel: '',
        rootDomain: '',
        error: `Invalid DNS label "${label}". Use letters, numbers, and interior hyphens only.`,
      };
    }
  }

  const tld = labels[labels.length - 1];
  if (tld.length < 2 || /^\d+$/.test(tld)) {
    return {
      valid: false,
      normalized,
      isApex: false,
      subdomainLabel: '',
      rootDomain: '',
      error: 'Domain must end with a valid alphabetic TLD.',
    };
  }

  const isApex = labels.length === 2;
  const subdomainLabel = isApex ? 'www' : labels.slice(0, -2).join('.');
  const rootDomain = labels.slice(-2).join('.');

  return {
    valid: true,
    normalized,
    isApex,
    subdomainLabel,
    rootDomain,
  };
}

/**
 * Deterministic, collision-resistant verification token derived from uid + domain.
 * Avoids relying on Node crypto so it runs identically in browser and server.
 */
export function computeDomainVerificationToken(uid: string, domain: string): string {
  const input = `mimi-stand-v1:${String(uid || 'anon').trim()}:${normalizeStandDomain(domain)}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((i + 1) * 31);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `mimi-verify=${part1}${part2}`;
}

export interface GeneratedDnsRecords {
  domain: string;
  isApex: boolean;
  cname: {
    type: 'CNAME';
    host: string;
    fqdn: string;
    target: string;
    note: string;
  };
  txt: {
    type: 'TXT';
    host: string;
    fqdn: string;
    value: string;
    note: string;
  };
}

export function generateDnsRecordsForDomain(
  rawDomain: string,
  uid: string,
  cnameTarget: string = DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET
): GeneratedDnsRecords {
  const parsed = validateStandDomain(rawDomain);
  const domain = parsed.normalized || normalizeStandDomain(rawDomain);
  const token = computeDomainVerificationToken(uid, domain);
  const cleanTarget = String(cnameTarget || DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET).trim();

  if (parsed.isApex) {
    return {
      domain,
      isApex: true,
      cname: {
        type: 'CNAME',
        host: 'www',
        fqdn: `www.${domain}`,
        target: cleanTarget,
        note: `Point www.${domain} (or use CNAME flattening / ALIAS on @ at Cloudflare) to ${cleanTarget} for Google Cloud Run routing.`,
      },
      txt: {
        type: 'TXT',
        host: '_mimi-verify',
        fqdn: `_mimi-verify.${domain}`,
        value: token,
        note: 'Verifies domain ownership before Mimi binds your Stand route and provisions HTTPS.',
      },
    };
  }

  return {
    domain,
    isApex: false,
    cname: {
      type: 'CNAME',
      host: parsed.subdomainLabel || 'zine',
      fqdn: domain,
      target: cleanTarget,
      note: `Routes ${domain} directly to mimi.you on Google Cloud Run.`,
    },
    txt: {
      type: 'TXT',
      host: parsed.subdomainLabel ? `_mimi-verify.${parsed.subdomainLabel}` : '_mimi-verify',
      fqdn: `_mimi-verify.${domain}`,
      value: token,
      note: 'Also accepted at _mimi-verify on your root domain if your DNS host prefers root TXT records.',
    },
  };
}

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.9;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function deriveBrandLikenessThemeFromTailor(
  profile?: UserProfile | null,
  calibration?: TailorCalibrationInput | null
): StandBrandLikenessTheme {
  const brand = calibration?.brandIdentity;
  const calibrationRecord = calibration as unknown as Record<string, unknown> | null | undefined;
  const legacyTokens = Array.isArray(calibrationRecord?.colorTokens)
    ? (calibrationRecord.colorTokens as string[])
    : [];
  const swatches: string[] = [
    brand?.primarySwatch || '',
    brand?.accentSwatch || '',
    ...(calibration?.chromatics?.favoriteColors || []),
    ...(profile?.tasteProfile?.primary_palette || []),
    ...legacyTokens,
  ].filter((c): c is string => typeof c === 'string' && c.trim().length > 0);

  let paperTint = DEFAULT_STAND_THEME.paperTint;
  let inkColor = DEFAULT_STAND_THEME.inkColor;
  let accentColor = DEFAULT_STAND_THEME.accentColor;

  const validHexes: string[] = swatches
    .map((c: string) => sanitizeHexColor(c, ''))
    .filter(Boolean);

  if (validHexes.length > 0) {
    // Pick lightest tint for paper stock if reasonably bright, darkest for ink, most saturated/mid for accent
    const sortedByLum = [...validHexes].sort(
      (a, b) => getRelativeLuminance(b) - getRelativeLuminance(a)
    );
    const lightest = sortedByLum[0];
    const darkest = sortedByLum[sortedByLum.length - 1];
    if (getRelativeLuminance(lightest) > 0.72) {
      paperTint = lightest;
    }
    if (getRelativeLuminance(darkest) < 0.35) {
      inkColor = darkest;
    }
    const accentCandidate = validHexes.find(
      (hex: string) => hex !== paperTint && hex !== inkColor
    );
    if (accentCandidate) {
      accentColor = accentCandidate;
    }
  }

  const isDarkPaper = getRelativeLuminance(paperTint) < 0.3;
  if (isDarkPaper && getRelativeLuminance(inkColor) < 0.5) {
    inkColor = '#F4F0E8';
  } else if (!isDarkPaper && getRelativeLuminance(inkColor) > 0.55) {
    inkColor = '#171614';
  }

  const mutedInkColor = isDarkPaper ? '#A8A298' : '#5E5A52';
  const borderColor = isDarkPaper ? '#2F2C27' : '#DDD6C8';

  const typoPref = String(
    brand?.typographySystem ||
      (typeof calibrationRecord?.typographyPairing === 'string'
        ? calibrationRecord.typographyPairing
        : '') ||
      ''
  ).toLowerCase();
  let fontPairing: StandFontPairing = 'cormorant_jetbrains';
  if (typoPref.includes('fell') || typoPref.includes('antique') || typoPref.includes('woodcut')) {
    fontPairing = 'im_fell_ibm';
  } else if (typoPref.includes('classic') || typoPref.includes('garamond')) {
    fontPairing = 'editorial_classic';
  }

  const grainPref = String(
    brand?.likenessConditioning?.sensoryLanguage || ''
  ).toLowerCase();
  const paperGrain =
    grainPref.includes('smooth') || grainPref.includes('gloss')
      ? 0.1
      : grainPref.includes('raw') || grainPref.includes('linen') || grainPref.includes('newsprint')
      ? 0.42
      : 0.28;

  return {
    paperTint,
    inkColor,
    accentColor,
    mutedInkColor,
    borderColor,
    fontPairing,
    borderRadius: 'md',
    paperGrain,
  };
}

export function buildDefaultUserStandConfig(
  uid: string,
  profile?: UserProfile | null,
  calibration?: TailorCalibrationInput | null
): UserStandConfig {
  const handle = normalizeStandHandle(profile?.handle || 'curator');
  const brandTitle =
    calibration?.brandIdentity?.brandName?.trim() ||
    profile?.displayName?.trim() ||
    (handle ? `@${handle} Editions` : 'Mimi Stand');
  const statement =
    calibration?.brandIdentity?.brandThesis?.trim() ||
    profile?.tasteProfile?.inspirations?.trim() ||
    'An archival newsstand of bound monographs, plate studies, and curatorial dispatches.';

  return {
    ownerId: uid,
    handle,
    publicationTitle: brandTitle.slice(0, 90),
    curatorStatement: statement.slice(0, 280),
    outboundLinks: [],
    layoutMode: 'broadsheet',
    pinnedIssueSlug: '',
    syncWithBrandLikeness: true,
    themeOverride: deriveBrandLikenessThemeFromTailor(profile, calibration),
    customDomain: {
      domain: '',
      status: 'unconfigured',
      cnameHost: '',
      cnameTarget: DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET,
      txtHost: '_mimi-verify',
      txtValue: '',
      verifiedAt: null,
      lastCheckedAt: null,
      lastCheckDetail: null,
    },
    ogConfig: {
      mode: 'brand_likeness',
      customTitle: '',
      customDescription: '',
      customImageUrl: '',
    },
    updatedAt: new Date().toISOString(),
  };
}

export function resolveActiveStandTheme(
  config: UserStandConfig,
  profile?: UserProfile | null,
  calibration?: TailorCalibrationInput | null
): StandBrandLikenessTheme {
  if (config.syncWithBrandLikeness) {
    return deriveBrandLikenessThemeFromTailor(profile, calibration);
  }
  return {
    paperTint: sanitizeHexColor(config.themeOverride?.paperTint, DEFAULT_STAND_THEME.paperTint),
    inkColor: sanitizeHexColor(config.themeOverride?.inkColor, DEFAULT_STAND_THEME.inkColor),
    accentColor: sanitizeHexColor(config.themeOverride?.accentColor, DEFAULT_STAND_THEME.accentColor),
    mutedInkColor: sanitizeHexColor(
      config.themeOverride?.mutedInkColor,
      getRelativeLuminance(
        sanitizeHexColor(config.themeOverride?.paperTint, DEFAULT_STAND_THEME.paperTint)
      ) < 0.3
        ? '#A8A298'
        : '#5E5A52'
    ),
    borderColor: sanitizeHexColor(
      config.themeOverride?.borderColor,
      getRelativeLuminance(
        sanitizeHexColor(config.themeOverride?.paperTint, DEFAULT_STAND_THEME.paperTint)
      ) < 0.3
        ? '#2F2C27'
        : '#DDD6C8'
    ),
    fontPairing: config.themeOverride?.fontPairing || 'cormorant_jetbrains',
    borderRadius: config.themeOverride?.borderRadius || 'md',
    paperGrain: Math.max(0, Math.min(1, Number(config.themeOverride?.paperGrain ?? 0.28))),
  };
}

export function isCustomDomainVerified(
  domainCfg?: { domain?: string; status?: CustomDomainStatus } | null
): boolean {
  return Boolean(
    domainCfg?.domain &&
      (domainCfg.status === 'verified_ssl_provisioning' ||
        domainCfg.status === 'active_https')
  );
}

export function buildStandCanonicalUrl(
  config: Pick<UserStandConfig, 'handle' | 'customDomain'>,
  fallbackOrigin: string = DEFAULT_MIMI_ORIGIN
): string {
  if (isCustomDomainVerified(config.customDomain)) {
    return `https://${normalizeStandDomain(config.customDomain.domain)}`;
  }
  const cleanHandle = normalizeStandHandle(config.handle || 'curator');
  return `${fallbackOrigin.replace(/\/+$/, '')}/@${encodeURIComponent(cleanHandle)}`;
}

export function buildStandRssUrls(
  config: Pick<UserStandConfig, 'handle' | 'customDomain'>,
  fallbackOrigin: string = DEFAULT_MIMI_ORIGIN
): { rssXmlUrl: string; jsonFeedUrl: string; isCustomDomain: boolean } {
  const customActive = isCustomDomainVerified(config.customDomain);
  const base = buildStandCanonicalUrl(config, fallbackOrigin).replace(/\/+$/, '');
  return {
    rssXmlUrl: `${base}/feed.xml`,
    jsonFeedUrl: `${base}/feed.json`,
    isCustomDomain: customActive,
  };
}

export function buildStandOgImageUrl(
  handle: string,
  origin: string = DEFAULT_MIMI_ORIGIN,
  versionSeed?: string
): string {
  const cleanHandle = normalizeStandHandle(handle || 'curator');
  const base = `${origin.replace(/\/+$/, '')}/api/stand/${encodeURIComponent(cleanHandle)}/og-image`;
  return versionSeed ? `${base}?v=${encodeURIComponent(versionSeed)}` : base;
}

export function buildStandEmbedSnippets(params: {
  handle: string;
  publicationTitle: string;
  canonicalBaseOrigin?: string;
  latestIssue?: { slug: string; title: string } | null;
}): {
  singleIssueFolioSnippet: string;
  latestShelfSnippet: string;
} {
  const cleanHandle = normalizeStandHandle(params.handle || 'curator');
  const origin = (params.canonicalBaseOrigin || DEFAULT_MIMI_ORIGIN).replace(/\/+$/, '');
  const issueSlug = params.latestIssue?.slug || 'latest';
  const issueTitle = (params.latestIssue?.title || `${params.publicationTitle} — Featured Issue`)
    .replace(/"/g, '&quot;');
  const pubTitle = (params.publicationTitle || `@${cleanHandle} Stand`).replace(/"/g, '&quot;');

  const singleIssueSrc = `${origin}/embed/stand/${encodeURIComponent(cleanHandle)}/issue/${encodeURIComponent(issueSlug)}`;
  const shelfSrc = `${origin}/embed/stand/${encodeURIComponent(cleanHandle)}/shelf`;

  return {
    singleIssueFolioSnippet: `<iframe src="${singleIssueSrc}" title="${issueTitle}" width="100%" height="360" style="max-width:440px;border:1px solid #ddd6c8;border-radius:6px;overflow:hidden;background:#f6f3ec;" loading="lazy"></iframe>`,
    latestShelfSnippet: `<iframe src="${shelfSrc}" title="${pubTitle} — Latest Editions Shelf" width="100%" height="390" style="border:1px solid #ddd6c8;border-radius:6px;overflow:hidden;background:#f6f3ec;" loading="lazy"></iframe>`,
  };
}

export function summarizeZineForStand(
  zine: ZineMetadata,
  index: number
): PublicStandEditionSummary {
  const slug = String(zine.slug || zine.id || `issue-${index + 1}`).trim();
  const pages = Array.isArray(zine.content?.pages) ? zine.content.pages : [];
  const plateUrls = pages
    .map((p) => p.originalMediaUrl || '')
    .filter((u: string): u is string => typeof u === 'string' && u.trim().length > 0)
    .slice(0, 4);
  const rawTags = [
    ...(Array.isArray(zine.tags) ? zine.tags : []),
    zine.tone || '',
  ]
    .map((t) => String(t || '').trim())
    .filter(Boolean);
  const uniqueTags = Array.from(new Set(rawTags)).slice(0, 5);

  const publishedAt = String(
    zine.publicationDate ||
      (typeof zine.timestamp === 'number'
        ? new Date(zine.timestamp).toISOString()
        : new Date().toISOString())
  );

  const bridgeLineage = resolveZineContinuumBridge(zine);
  const forkedFrom = bridgeLineage
    ? {
        kind: bridgeLineage.kind,
        title: bridgeLineage.parentTitle,
        ...(bridgeLineage.parentHandle ? { handle: bridgeLineage.parentHandle } : {}),
        ...(bridgeLineage.parentSlug ? { slug: bridgeLineage.parentSlug } : {}),
        generation: bridgeLineage.generation,
      }
    : undefined;

  return {
    id: String(zine.id || slug),
    slug,
    title: String(zine.title || 'Untitled Edition').trim(),
    subtitle: String(zine.subtitle || pages[0]?.subhead || '').trim(),
    issueNumber: `NO. ${String(index + 1).padStart(2, '0')}`,
    publishedAt,
    coverImageUrl: String(
      zine.coverImageUrl || zine.mediaBindings?.coverPlateUrl || plateUrls[0] || ''
    ),
    plateCount: Math.max(pages.length, plateUrls.length),
    specimenPlateUrls: plateUrls,
    tags: uniqueTags,
    editorsNote: String(
      zine.abstract ||
        zine.conceptualThesis ||
        pages[0]?.bodyCopy?.slice(0, 220) ||
        ''
    ).trim(),
    visibility:
      zine.visibility === 'public'
        ? 'public'
        : zine.visibility === 'unlisted'
        ? 'unlisted'
        : 'private',
    ...(forkedFrom ? { forkedFrom } : {}),
  };
}

export function getFontPairingCss(pairing: StandFontPairing): {
  displayFamily: string;
  monoFamily: string;
  label: string;
} {
  switch (pairing) {
    case 'im_fell_ibm':
      return {
        displayFamily: '"IM Fell English", "Cormorant Garamond", Georgia, serif',
        monoFamily: '"IBM Plex Mono", "JetBrains Mono", monospace',
        label: 'IM Fell English + IBM Plex Mono',
      };
    case 'editorial_classic':
      return {
        displayFamily: '"Cormorant Garamond", "Playfair Display", Georgia, serif',
        monoFamily: '"IBM Plex Mono", "JetBrains Mono", monospace',
        label: 'Cormorant Classic + IBM Plex Mono',
      };
    default:
      return {
        displayFamily: '"Cormorant Garamond", "IM Fell English", Georgia, serif',
        monoFamily: '"JetBrains Mono", "IBM Plex Mono", monospace',
        label: 'Cormorant Garamond + JetBrains Mono',
      };
  }
}

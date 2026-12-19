// jszip is loaded dynamically on demand when exporting a share kit archive
import type { PocketItem, ZineMetadata, ZinePage } from '../types';
import {
  escapeXmlHtml,
  generateZineQrMatrix,
  QrErrorCorrectionLevel,
  resolvePrintableZinePublicUrl,
} from './zineQrCode';
import { getZinePublication } from '../services/localArchive';

export type ShareCardAspectPreset = '9:16' | '1:1' | '4:5' | '16:9';
export type ShareCardTemplateId = 'broadsheet' | 'full-bleed' | 'pull-quote' | 'obsidian';
export type SharePromotionAngle = 'teaser' | 'curatorial' | 'direct';
export type ShareExecutionChannelId = 'story_reel' | 'feed_grid' | 'newsletter_editorial' | 'proscenium_dispatch';
export type QrDestinationType = 'zine_reader' | 'proscenium_stand' | 'share_landing' | 'custom';
export type QrModuleStyle = 'square' | 'rounded' | 'dots';
export type QrCornerStyle = 'sharp' | 'rounded' | 'framed';
export type QrCenterMarkMode = 'none' | 'monogram' | 'edition';

export interface ShareKitPlateSource {
  id: string;
  label: string;
  plateNumber: number;
  isCover: boolean;
  imageUrl: string | null;
  headline: string;
  excerpt: string;
  starTags: string[];
}

export interface ShareKitCardStamps {
  showIssueTag: boolean;
  showHandleCredit: boolean;
  showExcerpt: boolean;
  showStarTags: boolean;
  includeQrCode: boolean;
}

export interface QrPalettePreset {
  id: string;
  label: string;
  fgHex: string;
  bgHex: string;
  frameBgHex: string;
  borderHex: string;
  mutedHex: string;
}

export interface StyledQrConfig {
  destinationType: QrDestinationType;
  customUrl: string;
  paletteId: string;
  fgHex: string;
  bgHex: string;
  moduleStyle: QrModuleStyle;
  cornerStyle: QrCornerStyle;
  quietZone: number;
  errorCorrectionLevel: QrErrorCorrectionLevel;
  centerMarkMode: QrCenterMarkMode;
  centerLabel: string;
  includeFrameCaption: boolean;
}

export interface QrScannabilityAssessment {
  contrastRatio: number;
  status: 'optimal' | 'caution' | 'risk';
  label: string;
  issues: string[];
  isInverted: boolean;
  effectiveEcc: QrErrorCorrectionLevel;
}

export interface ShareExecutionVariant {
  id: ShareExecutionChannelId;
  channelLabel: string;
  formatNote: string;
  recommendedAspect: ShareCardAspectPreset;
  headline: string;
  copy: string;
  ctaLine: string;
  destinationUrl: string;
}

export interface ShareKitStateSnapshot {
  zineId: string;
  selectedPlateIds: string[];
  activePlateId: string;
  templateId: ShareCardTemplateId;
  aspect: ShareCardAspectPreset;
  stamps: ShareKitCardStamps;
  promotionAngle: SharePromotionAngle;
  customPullQuotes: Record<string, string>;
  customChannelCopy: Partial<Record<ShareExecutionChannelId, string>>;
  qr: StyledQrConfig;
  updatedAt: number;
}

export interface ResolvedZineShareContext {
  zineId: string;
  title: string;
  subtitle: string;
  thesis: string;
  issueLabel: string;
  issueShortCode: string;
  authorHandle: string;
  slug: string;
  publicationDate: string;
  starTags: string[];
  specimenNames: string[];
  plates: ShareKitPlateSource[];
  urls: {
    zineReader: string;
    prosceniumStand: string;
    shareLanding: string;
  };
}

export const SHARE_CARD_ASPECTS: Record<
  ShareCardAspectPreset,
  {
    id: ShareCardAspectPreset;
    label: string;
    shortLabel: string;
    usage: string;
    width: number;
    height: number;
  }
> = {
  '9:16': {
    id: '9:16',
    label: '9:16 Story / Reel',
    shortLabel: '9:16',
    usage: 'Vertical stories & reels',
    width: 1080,
    height: 1920,
  },
  '1:1': {
    id: '1:1',
    label: '1:1 Square Grid',
    shortLabel: '1:1',
    usage: 'Feed grid & carousel',
    width: 1080,
    height: 1080,
  },
  '4:5': {
    id: '4:5',
    label: '4:5 Editorial Portrait',
    shortLabel: '4:5',
    usage: 'Editorial feed & print card',
    width: 1080,
    height: 1350,
  },
  '16:9': {
    id: '16:9',
    label: '16:9 Link Preview',
    shortLabel: '16:9',
    usage: 'Newsletter & link card',
    width: 1600,
    height: 900,
  },
};

export const SHARE_CARD_TEMPLATES: Record<
  ShareCardTemplateId,
  {
    id: ShareCardTemplateId;
    label: string;
    summary: string;
    bgHex: string;
    surfaceHex: string;
    inkHex: string;
    mutedHex: string;
    ruleHex: string;
    accentHex: string;
  }
> = {
  broadsheet: {
    id: 'broadsheet',
    label: 'Gallery Broadsheet',
    summary: 'Warm alabaster paper, framed plate, editorial serif hierarchy',
    bgHex: '#FAF8F4',
    surfaceHex: '#F2EEE6',
    inkHex: '#181614',
    mutedHex: '#665F57',
    ruleHex: '#D8D1C5',
    accentHex: '#0D7A53',
  },
  'full-bleed': {
    id: 'full-bleed',
    label: 'Full-Bleed Plate',
    summary: 'Edge-to-edge plate with measured contrast scrim and colophon',
    bgHex: '#121211',
    surfaceHex: '#1E1D1B',
    inkHex: '#FAF8F5',
    mutedHex: '#D6D2C9',
    ruleHex: 'rgba(255,255,255,0.24)',
    accentHex: '#34D399',
  },
  'pull-quote': {
    id: 'pull-quote',
    label: 'Pull-Quote Specimen',
    summary: 'Print-house ephemera centered on thesis, quote, and credit',
    bgHex: '#FFFFFF',
    surfaceHex: '#F5F4F0',
    inkHex: '#111110',
    mutedHex: '#605D57',
    ruleHex: '#DCD8CF',
    accentHex: '#0D7A53',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian Folio',
    summary: 'Deep archival charcoal ground with ivory display typography',
    bgHex: '#141312',
    surfaceHex: '#1F1E1C',
    inkHex: '#F7F4EE',
    mutedHex: '#A6A096',
    ruleHex: '#32302C',
    accentHex: '#34D399',
  },
};

export const QR_PALETTE_PRESETS: QrPalettePreset[] = [
  {
    id: 'archival_alabaster',
    label: 'Charcoal on Alabaster',
    fgHex: '#161513',
    bgHex: '#FAF8F4',
    frameBgHex: '#FAF8F4',
    borderHex: '#D8D1C5',
    mutedHex: '#665F57',
  },
  {
    id: 'stark_gallery',
    label: 'Pure Ink on White',
    fgHex: '#0A0A0A',
    bgHex: '#FFFFFF',
    frameBgHex: '#FFFFFF',
    borderHex: '#D6D3D1',
    mutedHex: '#57534E',
  },
  {
    id: 'forest_press',
    label: 'Forest Ink on Cream',
    fgHex: '#123B2B',
    bgHex: '#F8F6F0',
    frameBgHex: '#F8F6F0',
    borderHex: '#CBD5CE',
    mutedHex: '#476255',
  },
  {
    id: 'lapis_monograph',
    label: 'Deep Lapis on Paper',
    fgHex: '#182C5C',
    bgHex: '#F9F8F5',
    frameBgHex: '#F9F8F5',
    borderHex: '#CFD4DF',
    mutedHex: '#4F5C7A',
  },
  {
    id: 'oxblood_linen',
    label: 'Oxblood on Linen',
    fgHex: '#5C1B1B',
    bgHex: '#FAF6F2',
    frameBgHex: '#FAF6F2',
    borderHex: '#DECBC6',
    mutedHex: '#7A5450',
  },
  {
    id: 'obsidian_plate',
    label: 'Ivory on Obsidian',
    fgHex: '#FAF8F4',
    bgHex: '#141312',
    frameBgHex: '#141312',
    borderHex: '#34322E',
    mutedHex: '#A6A096',
  },
];

export const DEFAULT_STYLED_QR_CONFIG: StyledQrConfig = {
  destinationType: 'zine_reader',
  customUrl: '',
  paletteId: 'archival_alabaster',
  fgHex: '#161513',
  bgHex: '#FAF8F4',
  moduleStyle: 'rounded',
  cornerStyle: 'framed',
  quietZone: 4,
  errorCorrectionLevel: 'H',
  centerMarkMode: 'monogram',
  centerLabel: 'M',
  includeFrameCaption: true,
};

export const DEFAULT_CARD_STAMPS: ShareKitCardStamps = {
  showIssueTag: true,
  showHandleCredit: true,
  showExcerpt: true,
  showStarTags: true,
  includeQrCode: true,
};

function cleanEditorialText(raw: unknown, maxLen: number): string {
  const cleaned = String(raw || '')
    .replace(/\[[A-Z0-9 _:/|-]{3,}\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;
  const slice = cleaned.slice(0, Math.max(1, maxLen - 1));
  const lastSpace = slice.lastIndexOf(' ');
  const base = lastSpace > maxLen * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${base.replace(/[,.;:!?-]+$/, '').trim()}…`;
}

function isRenderableImageUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const t = url.trim();
  return (
    t.startsWith('data:image/') ||
    t.startsWith('http://') ||
    t.startsWith('https://') ||
    t.startsWith('/')
  );
}

function normalizeStarTag(raw: string): string {
  const trimmed = raw.trim().replace(/^[*#@]+/, '');
  return trimmed ? `*${trimmed}` : '';
}

export function extractZineShareContext(
  zine: ZineMetadata | null,
  pocketItems: PocketItem[] = [],
  originOverride?: string
): ResolvedZineShareContext {
  const runtimeOrigin =
    originOverride ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.mimi.you');
  const cleanOrigin = runtimeOrigin.replace(/\/+$/, '');

  if (!zine) {
    const fallbackUrl = `${cleanOrigin}/proscenium`;
    return {
      zineId: 'preview_edition',
      title: 'Untitled Monograph',
      subtitle: 'Curated editorial study ready for circulation.',
      thesis: 'Assemble share cards, promotional angles, and styled QR marks once an edition is bound in Studio.',
      issueLabel: 'EDITION 01',
      issueShortCode: '01',
      authorHandle: 'mimi',
      slug: 'edition-01',
      publicationDate: new Date().toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      }),
      starTags: ['*print-house', '*monograph'],
      specimenNames: [],
      plates: [
        {
          id: 'cover_fallback',
          label: 'Cover Plate',
          plateNumber: 0,
          isCover: true,
          imageUrl: null,
          headline: 'Untitled Monograph',
          excerpt: 'Bind a zine in Studio or pick an existing issue to populate cover artwork, plates, and linked star-tags.',
          starTags: ['*print-house', '*monograph'],
        },
      ],
      urls: {
        zineReader: `${cleanOrigin}/z/edition-01`,
        prosceniumStand: fallbackUrl,
        shareLanding: `${cleanOrigin}/z/edition-01?view=share`,
      },
    };
  }

  const existingPub =
    typeof window !== 'undefined' && zine.id ? getZinePublication(zine.id) : null;
  const resolved = resolvePrintableZinePublicUrl(
    {
      id: zine.id,
      title: zine.title || 'Untitled Zine',
      slug: existingPub?.slug || zine.slug,
      authorHandle: zine.userHandle,
    },
    { origin: cleanOrigin }
  );

  const issueNumeral = zine.content?.coverComposite?.issueNumeral;
  const issueLabel = issueNumeral
    ? `NO. ${issueNumeral}`
    : `EDITION ${String(zine.revisionNumber || 1).padStart(2, '0')}`;
  const issueShortCode = issueNumeral
    ? String(issueNumeral).slice(0, 4).toUpperCase()
    : `E${zine.revisionNumber || 1}`;

  const authorHandle = (zine.userHandle || 'mimi').replace(/^@/, '');
  const title = cleanEditorialText(zine.title || 'Untitled Edition', 90);
  const subtitle = cleanEditorialText(
    zine.subtitle ||
      zine.content?.coverComposite?.titleHierarchy?.subtitle ||
      zine.content?.oracular_mirror ||
      zine.abstract ||
      '',
    160
  );
  const thesis = cleanEditorialText(
    zine.conceptualThesis ||
      zine.abstract ||
      zine.content?.oracular_mirror ||
      subtitle ||
      `${title} — an edition composed in Mimi::you.`,
    220
  );

  // Collect star-tags & specimen names from referenceManifest, tags, and linked pocket items
  const starTagSet = new Set<string>();
  const specimenSet = new Set<string>();

  if (Array.isArray(zine.referenceManifest)) {
    for (const ref of zine.referenceManifest) {
      if (ref.visibility && !ref.visibility.showInlineInZine) continue;
      if (ref.starTag) {
        const tag = normalizeStarTag(ref.starTag);
        if (tag) starTagSet.add(tag);
      }
      if (ref.title) {
        specimenSet.add(ref.title.trim());
      }
    }
  }
  if (Array.isArray(zine.tags)) {
    for (const tag of zine.tags) {
      const normalized = normalizeStarTag(tag);
      if (normalized) starTagSet.add(normalized);
    }
  }
  if (Array.isArray(zine.disciplines)) {
    for (const d of zine.disciplines) {
      const normalized = normalizeStarTag(d);
      if (normalized) starTagSet.add(normalized);
    }
  }
  // Enrich with Pocket items linked to this zine or pinned in Trophy Case
  if (starTagSet.size < 4 && pocketItems.length > 0) {
    for (const item of pocketItems) {
      if (item.content?.zineId === zine.id || item.pinned) {
        if (Array.isArray(item.content?.tags)) {
          for (const t of item.content.tags.slice(0, 2)) {
            const norm = normalizeStarTag(t);
            if (norm) starTagSet.add(norm);
          }
        }
      }
      if (starTagSet.size >= 6) break;
    }
  }

  const starTags = Array.from(starTagSet).slice(0, 5);
  const specimenNames = Array.from(specimenSet).slice(0, 4);

  // Extract cover + page plates
  const plates: ShareKitPlateSource[] = [];
  const rawPages: ZinePage[] = Array.isArray(zine.content?.pages) ? zine.content.pages : [];

  const coverCandidate =
    zine.coverImageUrl ||
    zine.mediaBindings?.coverPlateUrl ||
    (zine.content as any)?.coverMediaUrl ||
    (zine.content as any)?.coverImageUrl ||
    rawPages.find((p) => p.layoutType === 'cover')?.originalMediaUrl ||
    (rawPages.find((p) => p.layoutType === 'cover') as any)?.imageUrl ||
    rawPages[0]?.originalMediaUrl ||
    (rawPages[0] as any)?.imageUrl ||
    null;

  plates.push({
    id: `cover_${zine.id}`,
    label: 'Cover Plate',
    plateNumber: 0,
    isCover: true,
    imageUrl: isRenderableImageUrl(coverCandidate) ? coverCandidate : null,
    headline: title,
    excerpt: thesis || subtitle,
    starTags,
  });

  rawPages.forEach((page, index) => {
    const imgCandidate = (page as any)?.imageUrl || page.originalMediaUrl || null;
    const pageHeadline = cleanEditorialText(
      page.headline || page.subhead || `Plate ${String(page.pageNumber || index + 1).padStart(2, '0')}`,
      80
    );
    const pageExcerpt = cleanEditorialText(
      page.bodyCopy || page.subhead || page.epistemicSummary || thesis,
      190
    );
    const plateTags = new Set<string>(starTags.slice(0, 2));
    if (Array.isArray(page.references)) {
      for (const ref of page.references) {
        const refLabel = ref.displayName || ref.handle;
        if (refLabel) {
          const norm = normalizeStarTag(refLabel);
          if (norm) plateTags.add(norm);
        }
      }
    }

    // Avoid duplicating an identical cover-only page if plate 1 is the cover
    if (
      index === 0 &&
      page.layoutType === 'cover' &&
      imgCandidate === coverCandidate &&
      (!page.bodyCopy || page.bodyCopy.trim().length < 15)
    ) {
      return;
    }

    plates.push({
      id: page.id || `plate_${zine.id}_${index + 1}`,
      label: `Plate ${String(page.pageNumber || index + 1).padStart(2, '0')}`,
      plateNumber: page.pageNumber || index + 1,
      isCover: false,
      imageUrl: isRenderableImageUrl(imgCandidate) ? imgCandidate : null,
      headline: pageHeadline,
      excerpt: pageExcerpt,
      starTags: Array.from(plateTags).slice(0, 4),
    });
  });

  const publicationDate =
    zine.publicationDate ||
    new Date(zine.timestamp || Date.now()).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });

  const prosceniumStand =
    authorHandle && authorHandle !== 'mimi' && authorHandle !== 'ghost_user'
      ? `${cleanOrigin}/proscenium?stand=${encodeURIComponent(authorHandle)}`
      : `${cleanOrigin}/proscenium`;

  const shareLanding = `${resolved.url}?view=share`;

  return {
    zineId: zine.id,
    title,
    subtitle,
    thesis,
    issueLabel,
    issueShortCode,
    authorHandle,
    slug: resolved.slug,
    publicationDate,
    starTags,
    specimenNames,
    plates,
    urls: {
      zineReader: resolved.url,
      prosceniumStand,
      shareLanding,
    },
  };
}

export function resolveQrDestinationUrl(
  ctx: ResolvedZineShareContext,
  qr: Pick<StyledQrConfig, 'destinationType' | 'customUrl'>
): string {
  if (qr.destinationType === 'proscenium_stand') return ctx.urls.prosceniumStand;
  if (qr.destinationType === 'share_landing') return ctx.urls.shareLanding;
  if (qr.destinationType === 'custom') {
    const raw = (qr.customUrl || '').trim();
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.length > 3) return `https://${raw.replace(/^\/+/, '')}`;
  }
  return ctx.urls.zineReader;
}

// ============================================================================
// WCAG Luminance & Live QR Scannability Evaluation
// ============================================================================

function parseHexToRgb(hex: string): [number, number, number] {
  const cleaned = String(hex || '').replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 0, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function evaluateQrScannability(qr: StyledQrConfig): QrScannabilityAssessment {
  const contrastRatio = computeContrastRatio(qr.fgHex, qr.bgHex);
  const fgLum = relativeLuminance(qr.fgHex);
  const bgLum = relativeLuminance(qr.bgHex);
  const isInverted = fgLum > bgLum;
  const effectiveEcc: QrErrorCorrectionLevel =
    qr.centerMarkMode !== 'none' ? 'H' : qr.errorCorrectionLevel;

  const issues: string[] = [];

  if (contrastRatio < 3.5) {
    issues.push(
      `Contrast is ${contrastRatio.toFixed(1)}:1 — camera scanners need at least 4.5:1 (7:1+ recommended for print).`
    );
  } else if (contrastRatio < 6.5) {
    issues.push(
      `Moderate contrast (${contrastRatio.toFixed(1)}:1). Works on bright screens; raise contrast for matte print.`
    );
  }

  if (qr.quietZone < 3) {
    issues.push('Quiet zone is tighter than 3 modules — increase to 4 modules so edges scan cleanly.');
  } else if (qr.quietZone < 4) {
    issues.push('Quiet zone of 4 modules is recommended for physical inserts and textured paper.');
  }

  if (isInverted) {
    issues.push('Light-on-dark polarity works on modern iOS/Android cameras; test once before mass printing.');
  }

  if (qr.moduleStyle === 'dots' && contrastRatio < 7) {
    issues.push('Dot modules benefit from high contrast (7:1+) to keep optical recognition sharp.');
  }

  let status: 'optimal' | 'caution' | 'risk' = 'optimal';
  let label = 'High Scannability';

  if (contrastRatio < 3.5 || qr.quietZone < 2) {
    status = 'risk';
    label = 'Scan Risk — Adjust Contrast';
  } else if (contrastRatio < 6.5 || qr.quietZone < 4 || isInverted) {
    status = 'caution';
    label = 'Scannable with Care';
  }

  return {
    contrastRatio,
    status,
    label,
    issues,
    isInverted,
    effectiveEcc,
  };
}

// ============================================================================
// Styled Vector QR SVG Generator (Modules, Finder Eyes, Center Emblem, Placard)
// ============================================================================

function isFinderModule(row: number, col: number, size: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= size - 7;
  const inBottomLeft = row >= size - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function buildFinderEyeSvg(
  originX: number,
  originY: number,
  cornerStyle: QrCornerStyle,
  fgHex: string,
  bgHex: string
): string {
  if (cornerStyle === 'sharp') {
    return [
      `<rect x="${originX}" y="${originY}" width="7" height="7" fill="${fgHex}"/>`,
      `<rect x="${originX + 1}" y="${originY + 1}" width="5" height="5" fill="${bgHex}"/>`,
      `<rect x="${originX + 2}" y="${originY + 2}" width="3" height="3" fill="${fgHex}"/>`,
    ].join('');
  }
  if (cornerStyle === 'rounded') {
    return [
      `<rect x="${originX}" y="${originY}" width="7" height="7" rx="1.8" ry="1.8" fill="${fgHex}"/>`,
      `<rect x="${originX + 1}" y="${originY + 1}" width="5" height="5" rx="1.15" ry="1.15" fill="${bgHex}"/>`,
      `<rect x="${originX + 2}" y="${originY + 2}" width="3" height="3" rx="0.8" ry="0.8" fill="${fgHex}"/>`,
    ].join('');
  }
  // 'framed' editorial corner style: crisp chamfered outer frame + circular pupil
  return [
    `<rect x="${originX}" y="${originY}" width="7" height="7" rx="0.9" ry="0.9" fill="${fgHex}"/>`,
    `<rect x="${originX + 1}" y="${originY + 1}" width="5" height="5" rx="0.5" ry="0.5" fill="${bgHex}"/>`,
    `<circle cx="${originX + 3.5}" cy="${originY + 3.5}" r="1.5" fill="${fgHex}"/>`,
  ].join('');
}

export function buildStyledQrSvg(
  url: string,
  qr: StyledQrConfig,
  meta?: {
    title?: string;
    issueLabel?: string;
    authorHandle?: string;
    destinationLabel?: string;
    includeFrame?: boolean;
  }
): string {
  const effectiveEcc: QrErrorCorrectionLevel =
    qr.centerMarkMode !== 'none' ? 'H' : qr.errorCorrectionLevel;
  const quiet = Math.max(2, Math.min(6, Math.round(qr.quietZone || 4)));
  const { size, modules } = generateZineQrMatrix(url || 'https://www.mimi.you', effectiveEcc);
  const totalModules = size + quiet * 2;

  // Protected center zone for optional emblem (max ~17% width so ECC H remains rock-solid)
  const hasCenterMark = qr.centerMarkMode !== 'none';
  const badgeSpan = hasCenterMark ? Math.max(5, Math.min(7, Math.floor(size * 0.21) | 1)) : 0;
  const centerStart = Math.floor((size - badgeSpan) / 2);
  const centerEnd = centerStart + badgeSpan;

  const moduleShapes: string[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!modules[r][c]) continue;
      if (isFinderModule(r, c, size)) continue;
      if (
        hasCenterMark &&
        r >= centerStart &&
        r < centerEnd &&
        c >= centerStart &&
        c < centerEnd
      ) {
        continue;
      }
      const x = c + quiet;
      const y = r + quiet;
      if (qr.moduleStyle === 'dots') {
        moduleShapes.push(
          `<circle cx="${(x + 0.5).toFixed(2)}" cy="${(y + 0.5).toFixed(2)}" r="0.41" fill="${qr.fgHex}"/>`
        );
      } else if (qr.moduleStyle === 'rounded') {
        moduleShapes.push(
          `<rect x="${(x + 0.05).toFixed(2)}" y="${(y + 0.05).toFixed(2)}" width="0.9" height="0.9" rx="0.28" ry="0.28" fill="${qr.fgHex}"/>`
        );
      } else {
        moduleShapes.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${qr.fgHex}"/>`);
      }
    }
  }

  const finders = [
    buildFinderEyeSvg(quiet, quiet, qr.cornerStyle, qr.fgHex, qr.bgHex),
    buildFinderEyeSvg(quiet + size - 7, quiet, qr.cornerStyle, qr.fgHex, qr.bgHex),
    buildFinderEyeSvg(quiet, quiet + size - 7, qr.cornerStyle, qr.fgHex, qr.bgHex),
  ].join('');

  let centerMarkSvg = '';
  if (hasCenterMark) {
    const bx = quiet + centerStart;
    const by = quiet + centerStart;
    const textVal = escapeXmlHtml(
      (qr.centerLabel || (qr.centerMarkMode === 'edition' ? '01' : 'M'))
        .trim()
        .slice(0, 5)
        .toUpperCase()
    );
    const fontSize = textVal.length <= 2 ? badgeSpan * 0.44 : badgeSpan * 0.28;
    centerMarkSvg = [
      `<rect x="${(bx - 0.35).toFixed(2)}" y="${(by - 0.35).toFixed(2)}" width="${(badgeSpan + 0.7).toFixed(2)}" height="${(badgeSpan + 0.7).toFixed(2)}" rx="0.9" ry="0.9" fill="${qr.bgHex}"/>`,
      `<rect x="${(bx + 0.15).toFixed(2)}" y="${(by + 0.15).toFixed(2)}" width="${(badgeSpan - 0.3).toFixed(2)}" height="${(badgeSpan - 0.3).toFixed(2)}" rx="0.65" ry="0.65" fill="none" stroke="${qr.fgHex}" stroke-width="0.32"/>`,
      `<text x="${(bx + badgeSpan / 2).toFixed(2)}" y="${(by + badgeSpan / 2 + fontSize * 0.36).toFixed(2)}" text-anchor="middle" fill="${qr.fgHex}" font-family="Georgia, 'Times New Roman', serif" font-size="${fontSize.toFixed(2)}" font-weight="600">${textVal}</text>`,
    ].join('');
  }

  const includeFrame = Boolean(meta?.includeFrame);
  if (!includeFrame) {
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModules} ${totalModules}" role="img" aria-label="${escapeXmlHtml(`Styled QR code for ${meta?.title || url}`)}">`,
      `<rect width="${totalModules}" height="${totalModules}" fill="${qr.bgHex}"/>`,
      finders,
      moduleShapes.join(''),
      centerMarkSvg,
      `</svg>`,
    ].join('');
  }

  const palette =
    QR_PALETTE_PRESETS.find((p) => p.id === qr.paletteId) || QR_PALETTE_PRESETS[0];
  const frameBg = qr.bgHex;
  const borderColor =
    computeContrastRatio(palette.borderHex, frameBg) > 1.3 ? palette.borderHex : qr.fgHex;
  const mutedColor =
    computeContrastRatio(palette.mutedHex, frameBg) >= 3.2 ? palette.mutedHex : qr.fgHex;

  const cardW = 1000;
  const cardH = 1280;
  const qrBoxSize = 680;
  const qrX = (cardW - qrBoxSize) / 2;
  const qrY = 235;
  const scale = qrBoxSize / totalModules;

  const safeTitle = escapeXmlHtml((meta?.title || 'Untitled Edition').slice(0, 56));
  const safeMeta = escapeXmlHtml(
    [
      meta?.issueLabel || '',
      meta?.authorHandle ? `@${meta.authorHandle.replace(/^@/, '')}` : '',
      'Mimi::you',
    ]
      .filter(Boolean)
      .join('  ·  ')
  );
  const safeRoute = escapeXmlHtml(
    (meta?.destinationLabel || 'SCAN TO OPEN EDITION').toUpperCase()
  );
  const displayUrl = escapeXmlHtml(
    url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').slice(0, 62)
  );

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cardW} ${cardH}" role="img" aria-label="${escapeXmlHtml(`Editorial QR placard for ${meta?.title || url}`)}">`,
    `<rect width="${cardW}" height="${cardH}" fill="${frameBg}"/>`,
    `<rect x="44" y="44" width="${cardW - 88}" height="${cardH - 88}" fill="none" stroke="${borderColor}" stroke-opacity="0.5" stroke-width="2"/>`,
    `<text x="${cardW / 2}" y="118" text-anchor="middle" fill="${mutedColor}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="21" letter-spacing="3">${safeMeta}</text>`,
    `<text x="${cardW / 2}" y="182" text-anchor="middle" fill="${qr.fgHex}" font-family="Georgia, 'Times New Roman', serif" font-size="40" font-weight="500">${safeTitle}</text>`,
    `<rect x="${qrX}" y="${qrY}" width="${qrBoxSize}" height="${qrBoxSize}" fill="${qr.bgHex}" stroke="${borderColor}" stroke-opacity="0.45" stroke-width="1.5"/>`,
    `<g transform="translate(${qrX}, ${qrY}) scale(${scale.toFixed(6)})">`,
    finders,
    moduleShapes.join(''),
    centerMarkSvg,
    `</g>`,
    `<line x1="160" y1="980" x2="840" y2="980" stroke="${borderColor}" stroke-opacity="0.45" stroke-width="1.5"/>`,
    `<text x="${cardW / 2}" y="1048" text-anchor="middle" fill="${qr.fgHex}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="21" letter-spacing="3">${safeRoute}</text>`,
    `<text x="${cardW / 2}" y="1104" text-anchor="middle" fill="${mutedColor}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="20">${displayUrl}</text>`,
    `</svg>`,
  ].join('');
}

export async function renderStyledQrPngDataUrl(
  url: string,
  qr: StyledQrConfig,
  meta?: {
    title?: string;
    issueLabel?: string;
    authorHandle?: string;
    destinationLabel?: string;
    includeFrame?: boolean;
  }
): Promise<string> {
  const svgStr = buildStyledQrSvg(url, qr, meta);
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
  const width = meta?.includeFrame ? 1500 : 1200;
  const height = meta?.includeFrame ? 1920 : 1200;

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Unable to acquire 2D canvas context.'));
        return;
      }
      ctx.fillStyle = qr.bgHex;
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Failed to rasterize QR SVG.'));
    img.src = svgUrl;
  });
}

// ============================================================================
// High-Resolution Editorial Share Card Canvas Renderer
// ============================================================================

function loadImageSafe(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    const timer = window.setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawFallbackEditorialPlate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accentHex: string,
  surfaceHex: string,
  ruleHex: string,
  label: string
): void {
  ctx.save();
  ctx.fillStyle = surfaceHex;
  ctx.fillRect(x, y, w, h);

  // Subtle architectural grid lines & print-house registration crosshairs
  ctx.strokeStyle = ruleHex;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 24, y + 24, w - 48, h - 48);

  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) * 0.24;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - r * 1.4, cy);
  ctx.lineTo(cx + r * 1.4, cy);
  ctx.moveTo(cx, cy - r * 1.4);
  ctx.lineTo(cx, cy + r * 1.4);
  ctx.stroke();

  ctx.fillStyle = accentHex;
  ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label.toUpperCase(), cx, cy + r + 48);
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  // Ellipsis if truncated
  const consumed = lines.join(' ').split(/\s+/).length;
  if (consumed < words.length && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 4 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last.replace(/[,.;:!?-]+$/, '')}…`;
  }
  return lines;
}

export interface RenderShareCardInput {
  ctxData: ResolvedZineShareContext;
  plate: ShareKitPlateSource;
  pullQuoteOverride?: string;
  aspect: ShareCardAspectPreset;
  templateId: ShareCardTemplateId;
  stamps: ShareKitCardStamps;
  qrConfig: StyledQrConfig;
  qrDestinationUrl: string;
}

export async function renderShareCardToCanvas(
  canvas: HTMLCanvasElement,
  input: RenderShareCardInput
): Promise<void> {
  const dims = SHARE_CARD_ASPECTS[input.aspect];
  const tpl = SHARE_CARD_TEMPLATES[input.templateId];
  canvas.width = dims.width;
  canvas.height = dims.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = dims.width;
  const H = dims.height;
  const isLandscape = input.aspect === '16:9';
  const isStory = input.aspect === '9:16';

  const pad = isLandscape ? 64 : 76;
  const plateImage = await loadImageSafe(input.plate.imageUrl);

  // Load embedded QR image if enabled
  let qrImg: HTMLImageElement | null = null;
  if (input.stamps.includeQrCode) {
    const qrSvg = buildStyledQrSvg(input.qrDestinationUrl, input.qrConfig, {
      title: input.ctxData.title,
      includeFrame: false,
    });
    qrImg = await loadImageSafe(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`);
  }

  const headline = input.plate.isCover
    ? input.ctxData.title
    : input.plate.headline || input.ctxData.title;
  const quote = (input.pullQuoteOverride ?? input.plate.excerpt ?? input.ctxData.thesis).trim();

  const metaParts: string[] = [];
  if (input.stamps.showIssueTag) metaParts.push(input.ctxData.issueLabel);
  if (!input.plate.isCover) metaParts.push(input.plate.label.toUpperCase());
  if (input.stamps.showHandleCredit) {
    metaParts.push(`@${input.ctxData.authorHandle}`);
  }
  const metaHeader = metaParts.join('  ·  ');
  const starTagLine =
    input.stamps.showStarTags && input.plate.starTags.length > 0
      ? input.plate.starTags.slice(0, 4).join('  ·  ')
      : '';

  // Base background
  ctx.fillStyle = tpl.bgHex;
  ctx.fillRect(0, 0, W, H);

  // ==========================================================================
  // TEMPLATE: FULL-BLEED PLATE
  // ==========================================================================
  if (input.templateId === 'full-bleed') {
    if (plateImage) {
      drawCoverImage(ctx, plateImage, 0, 0, W, H);
    } else {
      drawFallbackEditorialPlate(
        ctx,
        0,
        0,
        W,
        H,
        tpl.accentHex,
        tpl.surfaceHex,
        'rgba(255,255,255,0.14)',
        input.plate.label
      );
    }

    // Measured contrast scrim (top subtle + bottom rich)
    const topGrad = ctx.createLinearGradient(0, 0, 0, H * 0.25);
    topGrad.addColorStop(0, 'rgba(10,10,10,0.68)');
    topGrad.addColorStop(1, 'rgba(10,10,10,0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, H * 0.25);

    const botGrad = ctx.createLinearGradient(0, H * 0.36, 0, H);
    botGrad.addColorStop(0, 'rgba(10,10,10,0)');
    botGrad.addColorStop(0.55, 'rgba(10,10,10,0.72)');
    botGrad.addColorStop(1, 'rgba(10,10,10,0.92)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, H * 0.36, W, H * 0.64);

    // Top metadata line
    if (metaHeader) {
      ctx.fillStyle = 'rgba(250,248,245,0.88)';
      ctx.font = '500 24px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(metaHeader, pad, pad + 12);
    }

    // Optional QR in bottom-right
    const qrSize = isLandscape ? 176 : isStory ? 210 : 180;
    const qrX = W - pad - qrSize;
    const qrY = H - pad - qrSize;
    if (qrImg) {
      ctx.fillStyle = input.qrConfig.bgHex;
      ctx.fillRect(qrX - 8, qrY - 8, qrSize + 16, qrSize + 16);
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
    }

    const textMaxW = qrImg ? W - pad * 2 - qrSize - 44 : W - pad * 2;
    let cursorY = H - pad;

    if (starTagLine) {
      ctx.fillStyle = tpl.accentHex;
      ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(starTagLine, pad, cursorY);
      cursorY -= 44;
    }

    if (input.stamps.showExcerpt && quote) {
      ctx.fillStyle = 'rgba(250,248,245,0.88)';
      ctx.font = `400 ${isLandscape ? 28 : 30}px Georgia, 'Times New Roman', serif`;
      const qLines = wrapTextLines(ctx, quote, textMaxW, isLandscape ? 2 : 3);
      for (let i = qLines.length - 1; i >= 0; i--) {
        ctx.fillText(qLines[i], pad, cursorY);
        cursorY -= 40;
      }
      cursorY -= 16;
    }

    ctx.fillStyle = '#FAF8F5';
    const titleSize = isLandscape ? 60 : isStory ? 74 : 64;
    ctx.font = `500 ${titleSize}px Georgia, 'Times New Roman', serif`;
    const tLines = wrapTextLines(ctx, headline, textMaxW, 3);
    for (let i = tLines.length - 1; i >= 0; i--) {
      ctx.fillText(tLines[i], pad, cursorY);
      cursorY -= titleSize * 1.14;
    }
    return;
  }

  // Outer museum hairline border for paper / folio templates
  ctx.strokeStyle = tpl.ruleHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, W - 64, H - 64);

  // Top editorial strip
  ctx.textAlign = 'left';
  if (metaHeader) {
    ctx.fillStyle = tpl.mutedHex;
    ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(metaHeader, pad, pad + 8);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = tpl.mutedHex;
  ctx.font = '500 21px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(input.ctxData.publicationDate.toUpperCase(), W - pad, pad + 8);

  // Hairline rule under header
  const headerRuleY = pad + 32;
  ctx.strokeStyle = tpl.ruleHex;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, headerRuleY);
  ctx.lineTo(W - pad, headerRuleY);
  ctx.stroke();

  // ==========================================================================
  // TEMPLATE: PULL-QUOTE SPECIMEN (Typography-Led Print-House Ephemera)
  // ==========================================================================
  if (input.templateId === 'pull-quote') {
    const footerH = qrImg ? 200 : 90;
    const contentTop = headerRuleY + 56;
    const contentBottom = H - pad - footerH;
    const contentH = contentBottom - contentTop;

    // Optional compact plate thumbnail at top-right (landscape) or top-left
    let quoteY = contentTop + 56;
    if (plateImage) {
      const thumbW = isLandscape ? 380 : isStory ? W - pad * 2 : 300;
      const thumbH = isLandscape ? Math.min(contentH - 20, 420) : isStory ? 540 : 280;
      if (isLandscape) {
        const tx = W - pad - thumbW;
        const ty = contentTop;
        drawCoverImage(ctx, plateImage, tx, ty, thumbW, thumbH);
        ctx.strokeStyle = tpl.ruleHex;
        ctx.strokeRect(tx, ty, thumbW, thumbH);
      } else if (isStory) {
        drawCoverImage(ctx, plateImage, pad, contentTop, thumbW, thumbH);
        ctx.strokeStyle = tpl.ruleHex;
        ctx.strokeRect(pad, contentTop, thumbW, thumbH);
        quoteY = contentTop + thumbH + 92;
      } else {
        drawCoverImage(ctx, plateImage, pad, contentTop, thumbW, thumbH);
        ctx.strokeStyle = tpl.ruleHex;
        ctx.strokeRect(pad, contentTop, thumbW, thumbH);
        quoteY = contentTop + thumbH + 74;
      }
    }

    const textColW = isLandscape && plateImage ? W - pad * 2 - 430 : W - pad * 2;
    ctx.textAlign = 'left';

    // Large italic serif pull-quote
    const quoteText = quote ? `“${quote}”` : `“${headline}”`;
    const qSize = isLandscape ? 42 : isStory ? 52 : 44;
    ctx.fillStyle = tpl.inkHex;
    ctx.font = `italic 400 ${qSize}px Georgia, 'Times New Roman', serif`;
    const qLines = wrapTextLines(ctx, quoteText, textColW, isStory ? 6 : 4);
    let cy = quoteY;
    for (const line of qLines) {
      ctx.fillText(line, pad, cy);
      cy += qSize * 1.32;
    }

    // Edition Title attribution below pull-quote
    cy += 24;
    ctx.fillStyle = tpl.mutedHex;
    ctx.font = '500 24px ui-monospace, SFMono-Regular, Menlo, monospace';
    const titleAttribution = `— ${input.ctxData.title}`;
    ctx.fillText(cleanEditorialText(titleAttribution, 54), pad, Math.min(cy, contentBottom - 16));

    // Footer bar + QR
    const footRuleY = H - pad - footerH + 16;
    ctx.strokeStyle = tpl.ruleHex;
    ctx.beginPath();
    ctx.moveTo(pad, footRuleY);
    ctx.lineTo(W - pad, footRuleY);
    ctx.stroke();

    if (qrImg) {
      const qrSize = 156;
      const qrX = W - pad - qrSize;
      const qrY = H - pad - qrSize;
      ctx.fillStyle = input.qrConfig.bgHex;
      ctx.fillRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
      ctx.strokeStyle = tpl.ruleHex;
      ctx.strokeRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
    }

    ctx.textAlign = 'left';
    if (starTagLine) {
      ctx.fillStyle = tpl.accentHex;
      ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(starTagLine, pad, H - pad - 54);
    }
    ctx.fillStyle = tpl.mutedHex;
    ctx.font = '400 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    const cleanDisplayUrl = input.qrDestinationUrl
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '');
    ctx.fillText(cleanEditorialText(cleanDisplayUrl, 48), pad, H - pad - 14);
    return;
  }

  // ==========================================================================
  // TEMPLATES: GALLERY BROADSHEET & OBSIDIAN FOLIO
  // ==========================================================================
  if (isLandscape) {
    // 2-column horizontal composition: Left Artwork Plate | Right Editorial Copy + QR
    const innerTop = headerRuleY + 42;
    const innerH = H - innerTop - pad;
    const plateW = Math.round((W - pad * 2) * 0.46);
    const colGap = 56;
    const rightX = pad + plateW + colGap;
    const rightW = W - pad - rightX;

    if (plateImage) {
      drawCoverImage(ctx, plateImage, pad, innerTop, plateW, innerH);
    } else {
      drawFallbackEditorialPlate(
        ctx,
        pad,
        innerTop,
        plateW,
        innerH,
        tpl.accentHex,
        tpl.surfaceHex,
        tpl.ruleHex,
        input.plate.label
      );
    }
    ctx.strokeStyle = tpl.ruleHex;
    ctx.strokeRect(pad, innerTop, plateW, innerH);

    // Right column text
    ctx.textAlign = 'left';
    let ry = innerTop + 62;
    ctx.fillStyle = tpl.inkHex;
    ctx.font = "500 58px Georgia, 'Times New Roman', serif";
    const tLines = wrapTextLines(ctx, headline, rightW, 3);
    for (const line of tLines) {
      ctx.fillText(line, rightX, ry);
      ry += 68;
    }

    if (input.stamps.showExcerpt && quote) {
      ry += 14;
      ctx.fillStyle = tpl.mutedHex;
      ctx.font = "400 27px Georgia, 'Times New Roman', serif";
      const qLines = wrapTextLines(ctx, quote, rightW, 4);
      for (const line of qLines) {
        ctx.fillText(line, rightX, ry);
        ry += 38;
      }
    }

    // Bottom right QR + Star tags
    const qrSize = 158;
    if (qrImg) {
      const qrX = W - pad - qrSize;
      const qrY = H - pad - qrSize;
      ctx.fillStyle = input.qrConfig.bgHex;
      ctx.fillRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
      ctx.strokeStyle = tpl.ruleHex;
      ctx.strokeRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
    }

    const footTextW = qrImg ? rightW - qrSize - 24 : rightW;
    if (starTagLine) {
      ctx.fillStyle = tpl.accentHex;
      ctx.font = '500 21px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(cleanEditorialText(starTagLine, 38), rightX, H - pad - 48);
    }
    ctx.fillStyle = tpl.mutedHex;
    ctx.font = '400 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    const shortUrl = input.qrDestinationUrl.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
    ctx.fillText(
      cleanEditorialText(shortUrl, Math.max(20, Math.floor(footTextW / 12))),
      rightX,
      H - pad - 12
    );
    return;
  }

  // Vertical / Square / Portrait Broadsheet & Obsidian Folio
  const plateTop = headerRuleY + 40;
  const plateW = W - pad * 2;
  const plateH = isStory ? 920 : input.aspect === '4:5' ? 620 : 470;

  if (plateImage) {
    drawCoverImage(ctx, plateImage, pad, plateTop, plateW, plateH);
  } else {
    drawFallbackEditorialPlate(
      ctx,
      pad,
      plateTop,
      plateW,
      plateH,
      tpl.accentHex,
      tpl.surfaceHex,
      tpl.ruleHex,
      input.plate.label
    );
  }
  ctx.strokeStyle = tpl.ruleHex;
  ctx.strokeRect(pad, plateTop, plateW, plateH);

  // Editorial typography block below plate
  const qrSize = isStory ? 196 : 152;
  const qrX = W - pad - qrSize;
  const qrY = H - pad - qrSize;
  const copyW = qrImg ? W - pad * 2 - qrSize - 36 : W - pad * 2;

  let ty = plateTop + plateH + (isStory ? 84 : 66);
  ctx.textAlign = 'left';
  const titlePx = isStory ? 66 : input.aspect === '4:5' ? 54 : 46;
  ctx.fillStyle = tpl.inkHex;
  ctx.font = `500 ${titlePx}px Georgia, 'Times New Roman', serif`;
  const titleLines = wrapTextLines(ctx, headline, W - pad * 2, isStory ? 3 : 2);
  for (const line of titleLines) {
    ctx.fillText(line, pad, ty);
    ty += titlePx * 1.18;
  }

  if (input.stamps.showExcerpt && quote) {
    ty += 12;
    ctx.fillStyle = tpl.mutedHex;
    const exPx = isStory ? 30 : 25;
    ctx.font = `400 ${exPx}px Georgia, 'Times New Roman', serif`;
    const exLines = wrapTextLines(ctx, quote, copyW, isStory ? 4 : 3);
    for (const line of exLines) {
      if (ty > H - pad - 60) break;
      ctx.fillText(line, pad, ty);
      ty += exPx * 1.38;
    }
  }

  if (qrImg) {
    ctx.fillStyle = input.qrConfig.bgHex;
    ctx.fillRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
    ctx.strokeStyle = tpl.ruleHex;
    ctx.strokeRect(qrX - 6, qrY - 6, qrSize + 12, qrSize + 12);
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  }

  if (starTagLine) {
    ctx.fillStyle = tpl.accentHex;
    ctx.font = '500 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(cleanEditorialText(starTagLine, 42), pad, H - pad - 44);
  }
  ctx.fillStyle = tpl.mutedHex;
  ctx.font = '400 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  const displayUrl = input.qrDestinationUrl.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
  ctx.fillText(cleanEditorialText(displayUrl, 44), pad, H - pad - 10);
}

export async function renderShareCardPngDataUrl(input: RenderShareCardInput): Promise<string> {
  const canvas = document.createElement('canvas');
  await renderShareCardToCanvas(canvas, input);
  return canvas.toDataURL('image/png');
}

// ============================================================================
// Cross-Functional Share Executions & Promotion Playbooks
// ============================================================================

export function buildChannelExecutions(
  ctx: ResolvedZineShareContext,
  angle: SharePromotionAngle,
  primaryDestinationUrl: string,
  customOverrides?: Partial<Record<ShareExecutionChannelId, string>>
): ShareExecutionVariant[] {
  const starString = ctx.starTags.slice(0, 3).join(' · ');
  const specimenNote =
    ctx.specimenNames.length > 0
      ? `Linked specimens: ${ctx.specimenNames.slice(0, 3).join(', ')}.`
      : '';
  const leadExcerpt = ctx.thesis || ctx.subtitle || ctx.title;

  const angleOpeners: Record<SharePromotionAngle, { story: string; feed: string; newsletter: string; dispatch: string; cta: string }> = {
    teaser: {
      story: `New from @${ctx.authorHandle}: ${ctx.title} (${ctx.issueLabel}).`,
      feed: `${ctx.title} — ${ctx.issueLabel}.\n\n${leadExcerpt}`,
      newsletter: `In ${ctx.title} (${ctx.issueLabel}), @${ctx.authorHandle} opens a visual inquiry into ${ctx.subtitle || leadExcerpt}`,
      dispatch: `Just bound ${ctx.title} (${ctx.issueLabel}) on Mimi::you — sharing the live edition directly.`,
      cta: 'Scan the QR or open the full edition.',
    },
    curatorial: {
      story: `${ctx.issueLabel} · ${ctx.title}. ${starString || 'Editorial study.'}`,
      feed: `Curatorial Note — ${ctx.title} (${ctx.issueLabel})\n\n${leadExcerpt}${specimenNote ? `\n\n${specimenNote}` : ''}${starString ? `\n\nFiled under ${starString}` : ''}`,
      newsletter: `Editorial Dispatch · ${ctx.title} (${ctx.issueLabel})\n\n${leadExcerpt}${specimenNote ? ` ${specimenNote}` : ''}${starString ? ` Anchored by ${starString}.` : ''}`,
      dispatch: `Sharing our curatorial edition of ${ctx.title} (${ctx.issueLabel}) on Proscenium.${starString ? ` Reference markers: ${starString}.` : ''}`,
      cta: 'Read the annotated monograph and plates.',
    },
    direct: {
      story: `Out now: ${ctx.title}. Tap or scan to read ${ctx.issueLabel}.`,
      feed: `${ctx.title} (${ctx.issueLabel}) is now live.\n\nRead all ${Math.max(1, ctx.plates.length)} plates and notes directly on Mimi::you.${starString ? `\n${starString}` : ''}`,
      newsletter: `${ctx.title} (${ctx.issueLabel}) is published and ready to read. ${leadExcerpt} Open the digital issue below or visit the Proscenium stand.`,
      dispatch: `${ctx.title} is live. Direct reader link below, plus our Proscenium stand.`,
      cta: 'Read now on Mimi::you.',
    },
  };

  const a = angleOpeners[angle];

  const base: ShareExecutionVariant[] = [
    {
      id: 'story_reel',
      channelLabel: 'Vertical Story & Reel',
      formatNote: '9:16 vertical card + punchy caption overlay',
      recommendedAspect: '9:16',
      headline: ctx.title,
      copy: `${a.story}\n${a.cta}\n${primaryDestinationUrl}`,
      ctaLine: a.cta,
      destinationUrl: primaryDestinationUrl,
    },
    {
      id: 'feed_grid',
      channelLabel: 'Feed Carousel & Grid',
      formatNote: '1:1 or 4:5 multi-card mini-set + full caption',
      recommendedAspect: '4:5',
      headline: `${ctx.title} · ${ctx.issueLabel}`,
      copy: `${a.feed}\n\n${a.cta}\n${primaryDestinationUrl}`,
      ctaLine: a.cta,
      destinationUrl: primaryDestinationUrl,
    },
    {
      id: 'newsletter_editorial',
      channelLabel: 'Newsletter & Editorial Blurb',
      formatNote: '16:9 link preview card + ready-to-paste paragraph',
      recommendedAspect: '16:9',
      headline: `${ctx.title} (${ctx.issueLabel})`,
      copy: `${a.newsletter}\n\nRead the full edition: ${primaryDestinationUrl}\nBrowse the Proscenium stand: ${ctx.urls.prosceniumStand}`,
      ctaLine: 'Read the full edition',
      destinationUrl: primaryDestinationUrl,
    },
    {
      id: 'proscenium_dispatch',
      channelLabel: 'Direct Zine & Proscenium Link',
      formatNote: 'Direct message, press kit, or stand circulation',
      recommendedAspect: '1:1',
      headline: `Proscenium Dispatch — ${ctx.title}`,
      copy: `${a.dispatch}\n\nEdition Reader: ${ctx.urls.zineReader}\nProscenium Stand: ${ctx.urls.prosceniumStand}`,
      ctaLine: 'Open Proscenium Stand',
      destinationUrl: ctx.urls.prosceniumStand,
    },
  ];

  return base.map((item) => ({
    ...item,
    copy: customOverrides?.[item.id] ?? item.copy,
  }));
}

// ============================================================================
// Share Kit ZIP Bundle Builder & Persistence Helpers
// ============================================================================

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function buildShareKitCopyMarkdown(
  ctx: ResolvedZineShareContext,
  executions: ShareExecutionVariant[],
  primaryUrl: string
): string {
  const lines: string[] = [
    `# Share Kit — ${ctx.title}`,
    ``,
    `- Edition: ${ctx.issueLabel}`,
    `- Credit: @${ctx.authorHandle}`,
    `- Primary Destination URL: ${primaryUrl}`,
    `- Zine Reader URL: ${ctx.urls.zineReader}`,
    `- Proscenium Stand URL: ${ctx.urls.prosceniumStand}`,
    ...(ctx.starTags.length > 0 ? [`- Star Tags: ${ctx.starTags.join(' · ')}`] : []),
    ``,
    `---`,
    ``,
  ];

  for (const ex of executions) {
    lines.push(`## ${ex.channelLabel} (${ex.recommendedAspect})`);
    lines.push(``);
    lines.push(ex.copy);
    lines.push(``);
    lines.push(`---`);
    lines.push(``);
  }

  return lines.join('\n');
}

export async function buildShareKitZipBundle(params: {
  ctx: ResolvedZineShareContext;
  selectedPlates: ShareKitPlateSource[];
  customPullQuotes: Record<string, string>;
  aspect: ShareCardAspectPreset;
  templateId: ShareCardTemplateId;
  stamps: ShareKitCardStamps;
  qrConfig: StyledQrConfig;
  qrDestinationUrl: string;
  executions: ShareExecutionVariant[];
}): Promise<{
  zipBlob: Blob;
  filename: string;
  filesForDrive: Array<{ name: string; mimeType: string; content: Blob | string }>;
}> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const safeSlug = params.ctx.slug || 'edition';
  const filesForDrive: Array<{ name: string; mimeType: string; content: Blob | string }> = [];

  for (let i = 0; i < params.selectedPlates.length; i++) {
    const plate = params.selectedPlates[i];
    const dataUrl = await renderShareCardPngDataUrl({
      ctxData: params.ctx,
      plate,
      pullQuoteOverride: params.customPullQuotes[plate.id],
      aspect: params.aspect,
      templateId: params.templateId,
      stamps: params.stamps,
      qrConfig: params.qrConfig,
      qrDestinationUrl: params.qrDestinationUrl,
    });
    const blob = dataUrlToBlob(dataUrl);
    const cardName = `${safeSlug}-card-${i + 1}-${params.aspect.replace(':', 'x')}.png`;
    zip.file(cardName, blob);
    filesForDrive.push({ name: cardName, mimeType: 'image/png', content: blob });
  }

  // Standalone SVG + PNG styled QR mark
  const qrSvg = buildStyledQrSvg(params.qrDestinationUrl, params.qrConfig, {
    title: params.ctx.title,
    issueLabel: params.ctx.issueLabel,
    authorHandle: params.ctx.authorHandle,
    includeFrame: params.qrConfig.includeFrameCaption,
  });
  const qrSvgName = `${safeSlug}-qr-mark.svg`;
  zip.file(qrSvgName, qrSvg);
  filesForDrive.push({ name: qrSvgName, mimeType: 'image/svg+xml', content: qrSvg });

  const qrPngUrl = await renderStyledQrPngDataUrl(params.qrDestinationUrl, params.qrConfig, {
    title: params.ctx.title,
    issueLabel: params.ctx.issueLabel,
    authorHandle: params.ctx.authorHandle,
    includeFrame: params.qrConfig.includeFrameCaption,
  });
  const qrPngBlob = dataUrlToBlob(qrPngUrl);
  const qrPngName = `${safeSlug}-qr-mark.png`;
  zip.file(qrPngName, qrPngBlob);
  filesForDrive.push({ name: qrPngName, mimeType: 'image/png', content: qrPngBlob });

  // Copy Playbook Markdown
  const copyMd = buildShareKitCopyMarkdown(
    params.ctx,
    params.executions,
    params.qrDestinationUrl
  );
  const copyName = `${safeSlug}-share-copy.md`;
  zip.file(copyName, copyMd);
  filesForDrive.push({ name: copyName, mimeType: 'text/markdown', content: copyMd });

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return {
    zipBlob,
    filename: `${safeSlug}-share-kit.zip`,
    filesForDrive,
  };
}

const SHARE_KIT_STORAGE_PREFIX = 'mimi_loom_share_kit_v1_';

export function loadSavedShareKitSnapshot(
  uid: string,
  zineId: string
): ShareKitStateSnapshot | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${SHARE_KIT_STORAGE_PREFIX}${uid}_${zineId}`);
    return raw ? (JSON.parse(raw) as ShareKitStateSnapshot) : null;
  } catch {
    return null;
  }
}

export function saveShareKitSnapshot(uid: string, snapshot: ShareKitStateSnapshot): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      `${SHARE_KIT_STORAGE_PREFIX}${uid}_${snapshot.zineId}`,
      JSON.stringify({ ...snapshot, updatedAt: Date.now() })
    );
  } catch {
    // Non-fatal storage quota guard
  }
}

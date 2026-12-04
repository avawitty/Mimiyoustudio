import {
  PocketItem,
  PublicationEditionManifest,
  ResearchFinding,
  WardrobeItem,
  ZineMetadata,
} from '../types';
import {
  buildEditionShareProvenanceLine,
  sanitizeShareText,
} from './editorialShareCard';
import {
  canvasToPngBlob,
  ExportOrientation,
  ExportSocialAspect,
  ExportVisualTheme,
  loadCorsSafeImage,
  openPngExportConfigurator,
  PngDistributionOutcome,
  PngDistributionRequest,
  PngExportAsset,
  resolveExportDimensions,
  sanitizePngFilename,
  SocialSharePreviewContext,
} from './pngExportEngine';
import {
  compileEditionContextColophon,
  stripPrivateColophonForPublicAperture,
} from './intellectualLineage';
import { resolveExportPlatesWithImages } from './exportRenderer';
import { normalizeEditorialSentenceCase, toEditorialTitleCase } from './zineLogic';
import { sanitizeEditorialCopy } from './zineReaderHelpers';

export type SocialShareItemKind =
  | 'zine'
  | 'wardrobe'
  | 'pocket'
  | 'darkroom'
  | 'scry'
  | 'motif';

export interface SocialShareCardSpec {
  kind: SocialShareItemKind;
  eyebrow: string;
  title: string;
  subtitle?: string;
  excerpt?: string;
  creatorLine?: string;
  provenanceLine: string;
  canonicalUrl: string;
  imageUrl?: string | null;
  swatchColors?: string[];
  filenameBase: string;
  shareText: string;
  slideIndex?: number;
  totalSlides?: number;
}

export interface PocketShareableItem {
  id?: string;
  title?: string;
  sourceLabel?: string;
  note?: string;
  content?: string;
  url?: string;
  imageUrl?: string;
  mediaUrl?: string;
  type?: string;
  tags?: string[];
  savedAt?: number;
  createdAt?: number;
}

export interface DarkroomShareableItem {
  id?: string;
  title?: string;
  label?: string;
  prompt?: string;
  url?: string;
  imageUrl?: string;
  treatmentCode?: string;
  treatmentName?: string;
  stockLabel?: string;
  palette?: string[];
  createdAt?: number;
}

function clampSingleLine(input: string | undefined | null, maxLen: number): string {
  const clean = String(input || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function formatShortDate(ts?: number): string {
  if (!ts || !Number.isFinite(ts)) return '';
  try {
    return new Date(ts)
      .toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
      .toUpperCase();
  } catch {
    return '';
  }
}

function extractDomain(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./i, '').toUpperCase();
  } catch {
    return '';
  }
}

/**
 * Builds a strictly Public-Aperture-safe 9:16 Social Share Card spec for a Zine Edition.
 * Carries edition number + approved references + Continuum lineage off-platform without
 * leaking private workspace notes or unapproved references.
 */
export function buildZineSocialShareSpec(
  zine?: Partial<ZineMetadata> | null,
  manifest?: Partial<PublicationEditionManifest> | null
): SocialShareCardSpec {
  const rawTitle = manifest?.title || zine?.title || zine?.content?.title || 'Untitled Monograph';
  const title = sanitizeShareText(rawTitle, 110) || 'Untitled Monograph';

  const rawExcerpt =
    manifest?.abstract ||
    manifest?.conceptualThesis ||
    zine?.content?.expanded_reflection ||
    zine?.content?.oracular_mirror ||
    zine?.content?.provocation ||
    '';
  const excerpt = sanitizeShareText(rawExcerpt, 190);

  const publicColophon = manifest?.contextColophon
    ? stripPrivateColophonForPublicAperture(manifest.contextColophon)
    : zine?.id
    ? stripPrivateColophonForPublicAperture(
        compileEditionContextColophon({
          zine: zine as ZineMetadata,
          visibility: zine.visibility || (zine.isPublic ? 'public' : 'private'),
        })
      )
    : null;

  const approvedReferencesCount = publicColophon?.publicLayer?.approvedReferences?.length ?? 0;
  const predecessorCount = Array.from(
    new Set(
      [
        ...(publicColophon?.publicLayer?.predecessorEditionIds || []),
        ...(Array.isArray(zine?.relatedPublicationIds) ? zine.relatedPublicationIds : []),
        ...(zine?.parentZineId ? [zine.parentZineId] : []),
      ].filter(Boolean)
    )
  ).length;
  const plateCount =
    manifest?.plates?.length ?? zine?.content?.pages?.length ?? 0;

  const provenance = buildEditionShareProvenanceLine({
    revisionNumber: zine?.revisionNumber,
    approvedReferencesCount,
    predecessorCount,
    plateCount,
  });

  const handle = String(zine?.userHandle || manifest?.authorHandle || 'curator').replace(/^@+/, '');
  const slug = manifest?.slug || zine?.slug || zine?.id || 'edition';
  const canonicalUrl = `mimi.you/z/${slug}`;
  const coverImageUrl =
    manifest?.coverMediaUrl ||
    zine?.coverImageUrl ||
    zine?.content?.coverMediaUrl ||
    manifest?.plates?.find((p) => Boolean(p.imageUrl))?.imageUrl ||
    zine?.content?.pages?.find((p) => Boolean(p.originalMediaUrl))?.originalMediaUrl ||
    null;

  const subtitle = clampSingleLine(
    manifest?.subtitle || zine?.subtitle || zine?.tone || 'ARCHIVAL EDITION',
    72
  );

  return {
    kind: 'zine',
    eyebrow: 'MIMI::YOU · ARCHIVAL EDITION',
    title,
    subtitle,
    excerpt,
    creatorLine: `CURATED BY @${handle.toUpperCase()}`,
    provenanceLine: provenance.provenanceLine,
    canonicalUrl,
    imageUrl: coverImageUrl,
    filenameBase: `mimi-story-${slug}`,
    shareText: `${title} — ${provenance.provenanceLine} · https://${canonicalUrl}`,
  };
}

/**
 * Builds a 9:16 Social Share Card spec for a Wardrobe / The Edit garment or object.
 */
export function buildWardrobeSocialShareSpec(item: Partial<WardrobeItem>): SocialShareCardSpec {
  const title = clampSingleLine(item.title || 'Curated Archive Piece', 84);
  const designer = clampSingleLine(item.brandOrMaker || item.category || 'THE EDIT ARCHIVE', 56);
  const seasonText = Array.isArray(item.season) ? item.season.join('/') : item.season || '';
  const silhouetteBits = [item.category, item.color, seasonText].filter(Boolean).join(' · ');
  const excerpt = clampSingleLine(
    item.stylingNotes ||
      item.userCommentary ||
      item.materials ||
      (item.aestheticTags && item.aestheticTags.length > 0
        ? `Archival tags: ${item.aestheticTags.slice(0, 5).join(', ')}`
        : ''),
    170
  );
  const provenanceParts = [
    item.specimenCode ? item.specimenCode.toUpperCase() : 'THE EDIT ARCHIVE',
    designer ? designer.toUpperCase() : '',
    item.status ? String(item.status).toUpperCase() : '',
    item.silhouette ? clampSingleLine(item.silhouette, 24).toUpperCase() : '',
  ].filter(Boolean);

  return {
    kind: 'wardrobe',
    eyebrow: 'THE EDIT · WARDROBE SPECIMEN',
    title,
    subtitle: silhouetteBits ? silhouetteBits.toUpperCase() : designer.toUpperCase(),
    excerpt,
    creatorLine: designer ? `HOUSE // ${designer.toUpperCase()}` : 'CURATED IN MIMI WARDROBE',
    provenanceLine: provenanceParts.join(' · '),
    canonicalUrl: 'mimi.you/wardrobe',
    imageUrl: item.assetDataUrl || item.imageUrl || null,
    filenameBase: `mimi-edit-9x16-${item.id || title}`,
    shareText: `${title} (${designer}) — Curated via Mimi::you The Edit`,
  };
}

/**
 * Builds a 9:16 Social Share Card spec for a Pocket saved fragment (PocketItem or lightweight fragment).
 */
export function buildPocketSocialShareSpec(
  item: PocketItem | PocketShareableItem,
  resolvedMeta?: { title?: string; subtitle?: string; imageUrl?: string | null }
): SocialShareCardSpec {
  const isPocketRecord = Boolean(
    item && typeof (item as PocketItem).content === 'object' && (item as PocketItem).content !== null
  );
  const pItem = isPocketRecord ? (item as PocketItem) : null;
  const sItem = !isPocketRecord ? (item as PocketShareableItem) : null;

  const rawTitle =
    resolvedMeta?.title ||
    pItem?.content?.zineTitle ||
    pItem?.content?.plateHeadline ||
    pItem?.content?.scriptHeadline ||
    pItem?.content?.metaphor ||
    sItem?.title ||
    sItem?.sourceLabel ||
    'Saved Pocket Fragment';
  const title = clampSingleLine(rawTitle, 84);

  const rawExcerpt =
    pItem?.content?.prompt ||
    pItem?.content?.scriptBody ||
    pItem?.content?.omenText ||
    pItem?.content?.colorTheory ||
    sItem?.note ||
    sItem?.content ||
    '';
  const excerpt = clampSingleLine(rawExcerpt, 190);

  const imageUrl =
    resolvedMeta?.imageUrl ??
    pItem?.content?.imageUrl ??
    pItem?.content?.coverImageUrl ??
    sItem?.imageUrl ??
    sItem?.mediaUrl ??
    null;

  const domain = extractDomain(sItem?.url);
  const kindLabel = String(item.type || 'FRAGMENT')
    .replace(/_/g, ' ')
    .toUpperCase();
  const dateLabel = formatShortDate(pItem?.savedAt || sItem?.savedAt || sItem?.createdAt);
  const sourceLabel = pItem?.source || sItem?.sourceLabel || '';

  const provenanceParts = [
    `POCKET ${kindLabel}`,
    domain || (sourceLabel ? clampSingleLine(sourceLabel, 24).toUpperCase() : ''),
    dateLabel,
  ].filter(Boolean);

  return {
    kind: 'pocket',
    eyebrow: 'POCKET · CURATED FRAGMENT',
    title,
    subtitle:
      resolvedMeta?.subtitle?.toUpperCase() ||
      domain ||
      (sItem?.tags && sItem.tags.length > 0
        ? sItem.tags.slice(0, 3).join(' · ').toUpperCase()
        : kindLabel),
    excerpt,
    creatorLine: sourceLabel
      ? `SOURCE // ${clampSingleLine(sourceLabel, 48).toUpperCase()}`
      : 'COLLECTED IN MIMI POCKET',
    provenanceLine: provenanceParts.join(' · '),
    canonicalUrl: sItem?.url
      ? sItem.url.replace(/^https?:\/\//i, '').slice(0, 56)
      : 'mimi.you/pocket',
    imageUrl,
    swatchColors: Array.isArray(pItem?.content?.colors)
      ? pItem.content.colors.slice(0, 5)
      : undefined,
    filenameBase: `mimi-pocket-9x16-${item.id || title}`,
    shareText: `${title} — Collected in Mimi::you Pocket`,
  };
}

/**
 * Builds a 9:16 Social Share Card spec for a Darkroom treatment study or derivative print.
 */
export function buildDarkroomSocialShareSpec(item: DarkroomShareableItem): SocialShareCardSpec {
  const title = clampSingleLine(item.title || item.label || 'Darkroom Archival Study', 84);
  const treatmentCode = clampSingleLine(item.treatmentCode || 'TN-RAW', 28).toUpperCase();
  const treatmentName = clampSingleLine(item.treatmentName || item.stockLabel || 'Optical Treatment', 56);
  const dateLabel = formatShortDate(item.createdAt);
  const excerpt = clampSingleLine(item.prompt || '', 160);
  const provenanceParts = [
    'DARKROOM STUDY',
    treatmentCode,
    treatmentName.toUpperCase(),
    dateLabel,
  ].filter(Boolean);

  return {
    kind: 'darkroom',
    eyebrow: 'DARKROOM · OPTICAL TREATMENT',
    title,
    subtitle: `${treatmentCode} // ${treatmentName.toUpperCase()}`,
    excerpt,
    creatorLine: 'DEVELOPED IN MIMI DARKROOM',
    provenanceLine: provenanceParts.join(' · '),
    canonicalUrl: 'mimi.you/darkroom',
    imageUrl: item.imageUrl || item.url || null,
    swatchColors: Array.isArray(item.palette) ? item.palette.slice(0, 5) : undefined,
    filenameBase: `mimi-darkroom-9x16-${item.id || treatmentCode}`,
    shareText: `${title} (${treatmentCode}) — Developed in Mimi::you Darkroom`,
  };
}

/**
 * Builds a 9:16 Social Share Card spec for a Scry visual research finding.
 */
export function buildScrySocialShareSpec(
  finding: Partial<ResearchFinding> & {
    queryContext?: string;
    provenanceLabel?: string;
  }
): SocialShareCardSpec {
  const title = clampSingleLine(finding.title || 'Archival Research Specimen', 84);
  const creator = clampSingleLine(
    finding.creatorOrEra || finding.sourceTitle || 'ARCHIVAL SOURCE',
    56
  );
  const category = clampSingleLine(finding.category || 'RESEARCH', 28);
  const excerpt = clampSingleLine(
    finding.relevanceSummary ||
      finding.retrievedEvidence ||
      finding.modelInterpretation ||
      finding.queryContext ||
      '',
    180
  );
  const domain =
    extractDomain(finding.sourceUri) ||
    clampSingleLine(finding.sourceTitle || '', 36).toUpperCase();
  const provenanceParts = [
    'SCRY ARCHIVE',
    finding.provenanceLabel ? finding.provenanceLabel.toUpperCase() : '',
    domain,
    category ? category.toUpperCase() : '',
  ].filter(Boolean);

  return {
    kind: 'scry',
    eyebrow: 'SCRY · RESEARCH SPECIMEN',
    title,
    subtitle: [creator, category].filter(Boolean).join(' · ').toUpperCase(),
    excerpt,
    creatorLine: creator ? `ATTRIBUTION // ${creator.toUpperCase()}` : 'DISCOVERED VIA MIMI SCRY',
    provenanceLine: provenanceParts.join(' · '),
    canonicalUrl: domain ? `${domain.toLowerCase()} · mimi.you` : 'mimi.you/scry',
    imageUrl: finding.visualPreviewUrl || null,
    filenameBase: `mimi-scry-9x16-${finding.id || title}`,
    shareText: `${title}${creator ? ` — ${creator}` : ''} · Researched via Mimi::you Scry`,
  };
}

/**
 * Builds a clean, ready-to-post social media caption for Instagram, Threads, X, or TikTok
 * without exposing private workspace prompts or system metadata.
 */
export function buildSocialPostCaption(
  spec: SocialShareCardSpec,
  options?: {
    includeUrl?: boolean;
    includeTags?: boolean;
    slideCount?: number;
  }
): string {
  const parts: string[] = [];
  const title = sanitizeShareText(spec.title, 110);
  const excerpt = spec.excerpt ? sanitizeShareText(spec.excerpt, 210) : '';
  const slideNote =
    options?.slideCount && options.slideCount > 1
      ? ` (${options.slideCount} slides)`
      : '';

  if (title) {
    parts.push(`${title}${slideNote}`);
  }
  if (excerpt && excerpt.toLowerCase() !== title.toLowerCase()) {
    parts.push(`“${excerpt}”`);
  }

  const metaBits: string[] = [];
  if (spec.provenanceLine) {
    metaBits.push(sanitizeShareText(spec.provenanceLine, 120));
  }
  if (options?.includeUrl !== false && spec.canonicalUrl) {
    const cleanUrl = spec.canonicalUrl.startsWith('http')
      ? spec.canonicalUrl
      : `https://${spec.canonicalUrl.replace(/^\/+/, '')}`;
    metaBits.push(cleanUrl);
  }
  if (metaBits.length > 0) {
    parts.push(metaBits.join('\n'));
  }

  if (options?.includeTags) {
    const kindTags: Record<SocialShareItemKind, string> = {
      zine: '#editorial #zine #visualarchive #mimiyou',
      wardrobe: '#archivalstyle #theedit #fashionarchive #mimiyou',
      pocket: '#curated #visualnotes #archive #mimiyou',
      darkroom: '#filmstudy #darkroom #editorialphotography #mimiyou',
      scry: '#visualresearch #artarchive #curated #mimiyou',
      motif: '#visualessay #semiotics #archive #mimiyou',
    };
    parts.push(kindTags[spec.kind] || '#editorial #archive #mimiyou');
  }

  return parts.join('\n\n').trim();
}

/**
 * Builds an ordered, publication-grade multi-slide Social Carousel deck for a Zine Edition:
 * Slide 1 (Cover) -> Slides 2..N (Each Plate with artwork + commentary) -> Closing Provocation.
 */
export function buildZineSocialCarouselSpecs(
  zine?: Partial<ZineMetadata> | null,
  manifest?: Partial<PublicationEditionManifest> | null
): SocialShareCardSpec[] {
  const coverBase = buildZineSocialShareSpec(zine, manifest);
  const resolvedManifest = manifest as PublicationEditionManifest | undefined;
  const resolvedZine = zine as ZineMetadata | undefined;

  const plates =
    resolvedManifest && Array.isArray(resolvedManifest.plates) && resolvedManifest.plates.length > 0
      ? resolveExportPlatesWithImages(resolvedManifest, resolvedZine)
      : (resolvedZine?.content?.pages || []).map((page, idx) => ({
          plateNumber: idx + 1,
          plateCode: `PLATE ${String(idx + 1).padStart(2, '0')}`,
          headline: page.headline || `Plate ${idx + 1}`,
          subhead: page.subhead || `Spread ${String(idx + 1).padStart(2, '0')}`,
          bodyCopy: page.bodyCopy || '',
          imageUrl: page.originalMediaUrl || null,
        }));

  const rawProvocation =
    resolvedZine?.content?.provocation ||
    resolvedZine?.content?.conclusionPlate?.finalEditorialObservation ||
    '';
  const cleanProvocation = sanitizeShareText(
    normalizeEditorialSentenceCase(sanitizeEditorialCopy(rawProvocation)),
    200
  );

  const rawSlides: SocialShareCardSpec[] = [coverBase];

  plates.forEach((plate, idx) => {
    const numStr = String(idx + 1).padStart(2, '0');
    const cleanHeadline = toEditorialTitleCase(
      sanitizeEditorialCopy(plate.headline || `Plate ${numStr}`)
    );
    const cleanBody = sanitizeShareText(
      normalizeEditorialSentenceCase(sanitizeEditorialCopy(plate.bodyCopy || '')),
      210
    );
    const cleanSub = clampSingleLine(
      sanitizeEditorialCopy(plate.subhead || `Plate ${numStr}`),
      64
    );

    rawSlides.push({
      kind: 'zine',
      eyebrow: `${coverBase.title} · Plate ${numStr}`,
      title: cleanHeadline || `Plate ${numStr}`,
      subtitle: cleanSub,
      excerpt: cleanBody,
      creatorLine: coverBase.creatorLine,
      provenanceLine: coverBase.provenanceLine,
      canonicalUrl: coverBase.canonicalUrl,
      imageUrl: plate.imageUrl || null,
      filenameBase: `${coverBase.filenameBase}-slide-${String(idx + 2).padStart(2, '0')}`,
      shareText: coverBase.shareText,
    });
  });

  if (cleanProvocation) {
    rawSlides.push({
      kind: 'zine',
      eyebrow: 'Mimi::you · Closing Note',
      title: cleanProvocation,
      subtitle: coverBase.title,
      excerpt: sanitizeShareText(
        normalizeEditorialSentenceCase(
          sanitizeEditorialCopy(resolvedZine?.content?.structuralConclusion || '')
        ),
        170
      ),
      creatorLine: coverBase.creatorLine,
      provenanceLine: coverBase.provenanceLine,
      canonicalUrl: coverBase.canonicalUrl,
      imageUrl: null,
      filenameBase: `${coverBase.filenameBase}-closing`,
      shareText: coverBase.shareText,
    });
  }

  const totalSlides = rawSlides.length;
  return rawSlides.map((slide, index) => ({
    ...slide,
    slideIndex: index,
    totalSlides,
  }));
}

/**
 * Pixel-accurate canvas text wrapper using `ctx.measureText` so proportional serif/sans
 * headlines and body prose never clip awkwardly or leave ragged uneven margins.
 */
export function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean || maxLines <= 0 || maxWidth <= 0) return [];

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  const fitWord = (word: string): string => {
    if (ctx.measureText(word).width <= maxWidth) return word;
    let out = word;
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
      out = out.slice(0, -1);
    }
    return `${out}…`;
  };

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) {
          // Truncate last line cleanly with ellipsis because more words remain
          let last = lines[maxLines - 1].replace(/[.,;:\s]+$/, '');
          while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
            last = last.slice(0, -1).trimEnd();
          }
          lines[maxLines - 1] = `${last}…`;
          return lines;
        }
      }
      current = fitWord(word);
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

interface SocialCardThemePalette {
  paper: string;
  surface: string;
  mat: string;
  ink: string;
  body: string;
  muted: string;
  accent: string;
  rule: string;
  specimenBg: string;
  specimenInk: string;
  specimenRule: string;
  isFullBleed: boolean;
}

export const SOCIAL_CARD_THEMES: Record<ExportVisualTheme, SocialCardThemePalette> = {
  alabaster: {
    paper: '#FAF8F5',
    surface: '#FFFFFF',
    mat: '#F2EFE9',
    ink: '#141413',
    body: '#2C2A27',
    muted: '#6E6A63',
    accent: '#0D7A53',
    rule: '#E2DDD4',
    specimenBg: '#171716',
    specimenInk: '#FAF8F5',
    specimenRule: 'rgba(250, 248, 245, 0.16)',
    isFullBleed: false,
  },
  obsidian: {
    paper: '#111110',
    surface: '#191917',
    mat: '#222220',
    ink: '#F7F4EE',
    body: '#D8D4CC',
    muted: '#9C988F',
    accent: '#34D399',
    rule: '#2D2C29',
    specimenBg: '#1E1E1C',
    specimenInk: '#F7F4EE',
    specimenRule: 'rgba(247, 244, 238, 0.14)',
    isFullBleed: false,
  },
  parchment: {
    paper: '#F1EAE0',
    surface: '#FAF6EE',
    mat: '#E9E0D2',
    ink: '#1C1917',
    body: '#35312C',
    muted: '#746C61',
    accent: '#0D7A53',
    rule: '#DDD3C4',
    specimenBg: '#231F1B',
    specimenInk: '#FAF6EE',
    specimenRule: 'rgba(250, 246, 238, 0.16)',
    isFullBleed: false,
  },
  fullbleed: {
    paper: '#141413',
    surface: '#1C1C1A',
    mat: '#1C1C1A',
    ink: '#FFFFFF',
    body: 'rgba(250, 248, 245, 0.92)',
    muted: 'rgba(250, 248, 245, 0.72)',
    accent: '#34D399',
    rule: 'rgba(250, 248, 245, 0.24)',
    specimenBg: '#141413',
    specimenInk: '#FAF8F5',
    specimenRule: 'rgba(250, 248, 245, 0.18)',
    isFullBleed: true,
  },
};

function drawEditorialFramedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  matColor: string,
  forceCover = false
): void {
  const natW = img.naturalWidth || img.width || 1;
  const natH = img.naturalHeight || img.height || 1;
  const imgRatio = natW / natH;
  const boxRatio = boxW / boxH;

  ctx.fillStyle = matColor;
  ctx.fillRect(boxX, boxY, boxW, boxH);

  const ratioDelta = Math.max(imgRatio / boxRatio, boxRatio / imgRatio);
  if (forceCover || ratioDelta <= 1.48) {
    let drawW = boxW;
    let drawH = boxH;
    let drawX = boxX;
    let drawY = boxY;
    if (imgRatio > boxRatio) {
      drawH = boxH;
      drawW = boxH * imgRatio;
      drawX = boxX - (drawW - boxW) / 2;
    } else {
      drawW = boxW;
      drawH = boxW / imgRatio;
      drawY = boxY - (drawH - boxH) / 2;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(boxX, boxY, boxW, boxH);
    ctx.clip();
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();
  } else {
    const innerPad = Math.round(Math.min(boxW, boxH) * 0.045);
    const availW = boxW - innerPad * 2;
    const availH = boxH - innerPad * 2;
    const scale = Math.min(availW / natW, availH / natH);
    const drawW = natW * scale;
    const drawH = natH * scale;
    const drawX = boxX + (boxW - drawW) / 2;
    const drawY = boxY + (boxH - drawH) / 2;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  }
}

function drawCarouselIndicator(
  ctx: CanvasRenderingContext2D,
  slideIndex: number,
  totalSlides: number,
  centerX: number,
  y: number,
  activeColor: string,
  inactiveColor: string
) {
  if (totalSlides <= 1) return;
  const visibleDots = Math.min(totalSlides, 9);
  const dotRadius = 4;
  const gap = 14;
  const totalW = (visibleDots - 1) * gap;
  const startX = centerX - totalW / 2;
  const activeDotIdx =
    totalSlides <= visibleDots
      ? slideIndex
      : Math.min(visibleDots - 1, Math.round((slideIndex / (totalSlides - 1)) * (visibleDots - 1)));

  for (let i = 0; i < visibleDots; i += 1) {
    ctx.beginPath();
    ctx.arc(startX + i * gap, y, i === activeDotIdx ? dotRadius + 1 : dotRadius - 0.5, 0, Math.PI * 2);
    ctx.fillStyle = i === activeDotIdx ? activeColor : inactiveColor;
    ctx.fill();
  }
}

/**
 * Renders any Mimi Zine or App Item into a crisp Social Share Card PNG Blob across
 * 4:5 Instagram Feed (1080×1350), 9:16 Story (1080×1920), 1:1 Square (1080×1080),
 * or 16:9 Wide (1920×1080), in 4 curated editorial themes.
 */
export async function renderSocialShareCardToPngBlob(
  spec: SocialShareCardSpec,
  options?: {
    aspect?: ExportSocialAspect;
    orientation?: ExportOrientation;
    theme?: ExportVisualTheme;
  }
): Promise<{ blob: Blob; width: number; height: number; formatTag: string }> {
  if (typeof document === 'undefined') {
    throw new Error('Social share card rendering requires a browser canvas context.');
  }

  if (document.fonts && document.fonts.ready) {
    await Promise.race([
      document.fonts.ready.catch(() => {}),
      new Promise<void>((resolve) => setTimeout(resolve, 900)),
    ]);
  }

  const aspect: ExportSocialAspect =
    options?.aspect ||
    (options?.orientation === 'landscape' ? '16:9' : '9:16');
  const themeKey: ExportVisualTheme = options?.theme || 'alabaster';
  const palette = SOCIAL_CARD_THEMES[themeKey] || SOCIAL_CARD_THEMES.alabaster;

  const dims = resolveExportDimensions({
    format: aspect,
    orientation: aspect === '16:9' ? 'landscape' : 'portrait',
  });
  const { width, height, formatTag } = dims;
  const isLandscape = aspect === '16:9';
  const isStory = aspect === '9:16';
  const isSquare = aspect === '1:1';
  const isFeed4x5 = aspect === '4:5';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to initialize 2D canvas context for social share card.');
  }

  const loadedImage = spec.imageUrl ? await loadCorsSafeImage(spec.imageUrl) : null;
  const slideBadge =
    typeof spec.slideIndex === 'number' && typeof spec.totalSlides === 'number' && spec.totalSlides > 1
      ? `${String(spec.slideIndex + 1).padStart(2, '0')} / ${String(spec.totalSlides).padStart(2, '0')}`
      : '';

  // ── FULL-BLEED EDITORIAL THEME (Edge-to-edge photo + measured gradient scrim) ──
  if (palette.isFullBleed && loadedImage) {
    drawEditorialFramedImage(ctx, loadedImage, 0, 0, width, height, '#141413', true);

    // Top subtle vignette for masthead contrast
    const topGrad = ctx.createLinearGradient(0, 0, 0, isStory ? 340 : 220);
    topGrad.addColorStop(0, 'rgba(12, 12, 11, 0.72)');
    topGrad.addColorStop(1, 'rgba(12, 12, 11, 0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, width, isStory ? 340 : 220);

    // Bottom editorial scrim guaranteeing 4.5:1+ WCAG AA contrast
    const scrimStart = Math.round(height * (isStory ? 0.44 : isSquare ? 0.36 : 0.4));
    const botGrad = ctx.createLinearGradient(0, scrimStart, 0, height);
    botGrad.addColorStop(0, 'rgba(12, 12, 11, 0)');
    botGrad.addColorStop(0.42, 'rgba(12, 12, 11, 0.76)');
    botGrad.addColorStop(1, 'rgba(12, 12, 11, 0.94)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, scrimStart, width, height - scrimStart);

    const padX = isLandscape ? 92 : 76;
    const innerW = width - padX * 2;
    const topSafeY = isStory ? 132 : 76;
    const bottomSafeY = height - (isStory ? 128 : 66);

    // Top Masthead
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = palette.accent;
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText(clampSingleLine(spec.eyebrow, 46).toUpperCase(), padX, topSafeY);

    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '500 17px "JetBrains Mono", monospace';
    ctx.fillText(slideBadge || formatTag, width - padX, topSafeY);
    ctx.restore();

    // Footer colophon anchored to safe bottom margin
    const ruleY = bottomSafeY - 56;
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(padX, ruleY);
    ctx.lineTo(width - padX, ruleY);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'italic 500 36px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Mimi::you', padX, bottomSafeY);

    if (typeof spec.slideIndex === 'number' && typeof spec.totalSlides === 'number' && spec.totalSlides > 1) {
      drawCarouselIndicator(
        ctx,
        spec.slideIndex,
        spec.totalSlides,
        width / 2,
        bottomSafeY - 12,
        '#FFFFFF',
        'rgba(255,255,255,0.34)'
      );
    }

    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = palette.muted;
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText(clampSingleLine(spec.canonicalUrl, 38).toUpperCase(), width - padX, bottomSafeY - 6);
    ctx.restore();

    // Compute headline + excerpt stack growing upwards from ruleY
    const titleSize = isLandscape ? 64 : isSquare ? 54 : 62;
    const titleLeading = Math.round(titleSize * 1.12);
    const bodySize = isLandscape ? 25 : 24;
    const bodyLeading = Math.round(bodySize * 1.46);

    ctx.font = `italic 400 ${titleSize}px "Cormorant Garamond", Georgia, serif`;
    const titleLines = wrapCanvasText(ctx, spec.title, innerW, isSquare ? 2 : 3);

    ctx.font = `400 ${bodySize}px "Source Serif 4", Georgia, serif`;
    const exLines = spec.excerpt ? wrapCanvasText(ctx, spec.excerpt, innerW, isSquare ? 2 : 3) : [];

    const provY = ruleY - 26;
    const exBlockH = exLines.length > 0 ? exLines.length * bodyLeading + 18 : 0;
    const titleBlockH = titleLines.length * titleLeading;
    const subH = spec.subtitle ? 36 : 0;
    let cursorY = provY - 30 - exBlockH - titleBlockH - subH;

    if (spec.subtitle) {
      ctx.fillStyle = palette.accent;
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText(clampSingleLine(spec.subtitle, 54).toUpperCase(), padX, cursorY);
      cursorY += 42;
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `italic 400 ${titleSize}px "Cormorant Garamond", Georgia, serif`;
    for (const line of titleLines) {
      ctx.fillText(line, padX, cursorY);
      cursorY += titleLeading;
    }

    if (exLines.length > 0) {
      cursorY += 10;
      ctx.fillStyle = palette.body;
      ctx.font = `400 ${bodySize}px "Source Serif 4", Georgia, serif`;
      for (const line of exLines) {
        ctx.fillText(line, padX, cursorY);
        cursorY += bodyLeading;
      }
    }

    ctx.fillStyle = palette.muted;
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText(clampSingleLine(spec.provenanceLine, 60).toUpperCase(), padX, provY);

    const blob = await canvasToPngBlob(canvas);
    if (!blob) throw new Error('Failed to encode full-bleed social share card PNG blob.');
    return { blob, width, height, formatTag };
  }

  // ── GALLERY SHEET THEMES (Alabaster / Obsidian / Parchment) ──
  ctx.fillStyle = palette.paper;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural outer hairline frame
  const frameInset = isLandscape ? 38 : isSquare ? 34 : 42;
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(frameInset, frameInset, width - frameInset * 2, height - frameInset * 2);

  const padX = isLandscape ? 78 : isSquare ? 64 : 74;
  const innerW = width - padX * 2;
  const topY = isStory ? 114 : isLandscape ? 84 : 82;
  const bottomY = height - (isStory ? 104 : frameInset + 36);

  // Top Masthead
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = palette.accent;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText(clampSingleLine(spec.eyebrow, 46).toUpperCase(), padX, topY);

  ctx.save();
  ctx.textAlign = 'right';
  ctx.fillStyle = palette.muted;
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText(slideBadge || formatTag, width - padX, topY);
  ctx.restore();

  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(padX, topY + 22);
  ctx.lineTo(width - padX, topY + 22);
  ctx.stroke();

  if (isLandscape) {
    // ── 16:9 LANDSCAPE EDITORIAL SPREAD (1920 × 1080) ──
    const contentTop = topY + 52;
    const contentH = bottomY - contentTop;
    const leftW = Math.round(innerW * 0.48);
    const gutter = 64;
    const rightX = padX + leftW + gutter;
    const rightW = innerW - leftW - gutter;

    ctx.fillStyle = palette.surface;
    ctx.fillRect(padX, contentTop, leftW, contentH);
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(padX, contentTop, leftW, contentH);

    const artPad = 16;
    if (loadedImage) {
      drawEditorialFramedImage(
        ctx,
        loadedImage,
        padX + artPad,
        contentTop + artPad,
        leftW - artPad * 2,
        contentH - artPad * 2,
        palette.mat
      );
    } else {
      ctx.fillStyle = palette.specimenBg;
      ctx.fillRect(padX + artPad, contentTop + artPad, leftW - artPad * 2, contentH - artPad * 2);
      ctx.strokeStyle = palette.specimenRule;
      ctx.lineWidth = 1;
      ctx.strokeRect(
        padX + artPad + 24,
        contentTop + artPad + 24,
        leftW - (artPad + 24) * 2,
        contentH - (artPad + 24) * 2
      );
      ctx.fillStyle = palette.accent;
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillText('EDITORIAL QUOTE', padX + 52, contentTop + 82);

      ctx.fillStyle = palette.specimenInk;
      ctx.font = 'italic 400 40px "Cormorant Garamond", Georgia, serif';
      const qLines = wrapCanvasText(ctx, `“${spec.excerpt || spec.title}”`, leftW - 104, 6);
      let sy = contentTop + 160;
      for (const line of qLines) {
        ctx.fillText(line, padX + 52, sy);
        sy += 54;
      }
    }

    // Right Editorial Copy Column
    let ry = contentTop + 36;
    if (spec.subtitle) {
      ctx.fillStyle = palette.muted;
      ctx.font = '500 16px "JetBrains Mono", monospace';
      ctx.fillText(clampSingleLine(spec.subtitle, 48).toUpperCase(), rightX, ry);
      ry += 62;
    } else {
      ry += 16;
    }

    ctx.fillStyle = palette.ink;
    ctx.font = 'italic 400 60px "Cormorant Garamond", Georgia, serif';
    const titleLines = wrapCanvasText(ctx, spec.title, rightW, 3);
    for (const line of titleLines) {
      ctx.fillText(line, rightX, ry);
      ry += 68;
    }

    if (spec.excerpt && loadedImage) {
      ry += 18;
      ctx.fillStyle = palette.body;
      ctx.font = '400 26px "Source Serif 4", Georgia, serif';
      const exLines = wrapCanvasText(ctx, spec.excerpt, rightW, 5);
      for (const line of exLines) {
        ctx.fillText(line, rightX, ry);
        ry += 40;
      }
    }

    const ruleY = bottomY - 54;
    const provY = ruleY - 26;
    const creatorY = provY - 30;

    if (spec.creatorLine) {
      ctx.fillStyle = palette.muted;
      ctx.font = '500 15px "JetBrains Mono", monospace';
      ctx.fillText(clampSingleLine(spec.creatorLine, 54).toUpperCase(), rightX, creatorY);
    }

    ctx.fillStyle = palette.accent;
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(clampSingleLine(spec.provenanceLine, 56).toUpperCase(), rightX, provY);

    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(rightX, ruleY);
    ctx.lineTo(rightX + rightW, ruleY);
    ctx.stroke();

    ctx.fillStyle = palette.ink;
    ctx.font = 'italic 500 36px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Mimi::you', rightX, bottomY);

    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = palette.muted;
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(clampSingleLine(spec.canonicalUrl, 40).toUpperCase(), rightX + rightW, bottomY - 6);
    ctx.restore();
  } else {
    // ── VERTICAL / SQUARE COMPOSITIONS (4:5 Feed, 9:16 Story, 1:1 Square) ──
    const imgTop = topY + (isSquare ? 36 : 46);
    const footerBlockH = isSquare ? 112 : 140;
    const availableH = bottomY - footerBlockH - imgTop;

    const imgH = loadedImage
      ? Math.round(
          isStory
            ? Math.min(860, availableH * 0.56)
            : isFeed4x5
            ? Math.min(620, availableH * 0.57)
            : Math.min(450, availableH * 0.56)
        )
      : Math.round(
          isStory
            ? Math.min(580, availableH * 0.44)
            : isFeed4x5
            ? Math.min(440, availableH * 0.46)
            : Math.min(340, availableH * 0.48)
        );

    // Gallery Mat Frame
    ctx.fillStyle = palette.surface;
    ctx.fillRect(padX, imgTop, innerW, imgH);
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(padX, imgTop, innerW, imgH);

    const artPad = isSquare ? 14 : 18;
    const artX = padX + artPad;
    const artY = imgTop + artPad;
    const artW = innerW - artPad * 2;
    const artH = imgH - artPad * 2;

    if (loadedImage) {
      drawEditorialFramedImage(ctx, loadedImage, artX, artY, artW, artH, palette.mat);
    } else {
      ctx.fillStyle = palette.specimenBg;
      ctx.fillRect(artX, artY, artW, artH);
      ctx.strokeStyle = palette.specimenRule;
      ctx.lineWidth = 1;
      ctx.strokeRect(artX + 24, artY + 24, artW - 48, artH - 48);

      ctx.fillStyle = palette.accent;
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillText('EDITORIAL STATEMENT', artX + 52, artY + 76);

      const specimenText = spec.excerpt || spec.title;
      const specFontSize = isSquare ? 34 : 42;
      ctx.fillStyle = palette.specimenInk;
      ctx.font = `italic 400 ${specFontSize}px "Cormorant Garamond", Georgia, serif`;
      const specLines = wrapCanvasText(ctx, `“${specimenText}”`, artW - 104, isSquare ? 4 : 5);
      let sy = artY + (isSquare ? 132 : 156);
      for (const line of specLines) {
        ctx.fillText(line, artX + 52, sy);
        sy += Math.round(specFontSize * 1.32);
      }
    }

    let cursorY = imgTop + imgH + (isSquare ? 42 : 54);

    // Optional color swatch strip
    if (spec.swatchColors && spec.swatchColors.length > 0) {
      let sx = padX;
      for (const hex of spec.swatchColors.slice(0, 5)) {
        ctx.fillStyle = hex;
        ctx.fillRect(sx, cursorY - 20, 32, 14);
        ctx.strokeStyle = palette.rule;
        ctx.lineWidth = 1;
        ctx.strokeRect(sx, cursorY - 20, 32, 14);
        sx += 42;
      }
      cursorY += 22;
    }

    // Subtitle kicker
    if (spec.subtitle) {
      ctx.fillStyle = palette.muted;
      ctx.font = '500 16px "JetBrains Mono", monospace';
      ctx.fillText(clampSingleLine(spec.subtitle, 54).toUpperCase(), padX, cursorY);
      cursorY += isSquare ? 50 : 62;
    } else {
      cursorY += 14;
    }

    // Display Serif Headline (pixel-measured)
    const titleSize = isSquare ? 46 : isFeed4x5 ? 54 : 62;
    const titleLeading = Math.round(titleSize * 1.14);
    ctx.fillStyle = palette.ink;
    ctx.font = `italic 400 ${titleSize}px "Cormorant Garamond", Georgia, serif`;
    const titleLines = wrapCanvasText(ctx, spec.title, innerW, isSquare ? 2 : 3);
    for (const line of titleLines) {
      ctx.fillText(line, padX, cursorY);
      cursorY += titleLeading;
    }

    // Readable Upright Book Serif Excerpt
    const colophonRuleY = bottomY - 54;
    const provenanceY = colophonRuleY - 24;
    const creatorY = provenanceY - 28;
    const maxExcerptBottom = (spec.creatorLine ? creatorY : provenanceY) - 26;

    if (spec.excerpt && loadedImage && cursorY < maxExcerptBottom - 26) {
      cursorY += isSquare ? 6 : 12;
      const bodySize = isSquare ? 22 : isFeed4x5 ? 24 : 26;
      const bodyLeading = Math.round(bodySize * 1.48);
      const maxExLines = Math.max(
        1,
        Math.min(isStory ? 4 : isFeed4x5 ? 3 : 2, Math.floor((maxExcerptBottom - cursorY) / bodyLeading))
      );
      ctx.fillStyle = palette.body;
      ctx.font = `400 ${bodySize}px "Source Serif 4", Georgia, serif`;
      const exLines = wrapCanvasText(ctx, spec.excerpt, innerW, maxExLines);
      for (const line of exLines) {
        ctx.fillText(line, padX, cursorY);
        cursorY += bodyLeading;
      }
    }

    // Bottom Provenance & Wordmark Colophon
    if (spec.creatorLine && !isSquare) {
      ctx.fillStyle = palette.muted;
      ctx.font = '500 15px "JetBrains Mono", monospace';
      ctx.fillText(clampSingleLine(spec.creatorLine, 60).toUpperCase(), padX, creatorY);
    }

    ctx.fillStyle = palette.accent;
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(clampSingleLine(spec.provenanceLine, 62).toUpperCase(), padX, provenanceY);

    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(padX, colophonRuleY);
    ctx.lineTo(width - padX, colophonRuleY);
    ctx.stroke();

    ctx.fillStyle = palette.ink;
    ctx.font = 'italic 500 36px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Mimi::you', padX, bottomY);

    if (typeof spec.slideIndex === 'number' && typeof spec.totalSlides === 'number' && spec.totalSlides > 1) {
      drawCarouselIndicator(
        ctx,
        spec.slideIndex,
        spec.totalSlides,
        width / 2,
        bottomY - 11,
        palette.accent,
        palette.rule
      );
    }

    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = palette.muted;
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(clampSingleLine(spec.canonicalUrl, 40).toUpperCase(), width - padX, bottomY - 5);
    ctx.restore();
  }

  const blob = await canvasToPngBlob(canvas);
  if (!blob) {
    throw new Error('Failed to encode social share card PNG blob.');
  }
  return { blob, width, height, formatTag };
}

/**
 * Backward-compatible alias for 9:16 Portrait / 16:9 Landscape card rendering.
 */
export async function renderSocialShareCard9x16ToPngBlob(
  spec: SocialShareCardSpec,
  orientation: ExportOrientation = 'portrait',
  options?: {
    aspect?: ExportSocialAspect;
    theme?: ExportVisualTheme;
  }
): Promise<{ blob: Blob; width: number; height: number; formatTag: string }> {
  return renderSocialShareCardToPngBlob(spec, {
    aspect: options?.aspect || (orientation === 'landscape' ? '16:9' : '9:16'),
    orientation,
    theme: options?.theme || 'alabaster',
  });
}

/**
 * Opens the app-wide PngExportSheet pre-configured for Social Share Cards across
 * 4:5 Feed, 9:16 Story, 1:1 Square, and 16:9 Wide with 4 visual themes and a ready-to-post caption.
 */
export function openSocialShareCard9x16(
  spec: SocialShareCardSpec,
  options?: {
    initialAspect?: ExportSocialAspect;
    initialTheme?: ExportVisualTheme;
  }
): PngDistributionOutcome {
  const initialAspect: ExportSocialAspect = options?.initialAspect || '4:5';
  const initialTheme: ExportVisualTheme = options?.initialTheme || 'alabaster';
  const caption = buildSocialPostCaption(spec, { includeUrl: true, includeTags: true });

  return openPngExportConfigurator({
    title: `${spec.title} — Social Post Card`,
    subtitle: `${spec.eyebrow} · ${spec.provenanceLine}`,
    shareText: spec.shareText,
    captionText: caption,
    socialPreviewContext: {
      zineTitle: spec.title,
      excerpt: spec.excerpt,
      subtitle: spec.subtitle,
      eyebrow: spec.eyebrow,
      creatorLine: spec.creatorLine,
      provenanceLine: spec.provenanceLine,
      canonicalUrl: spec.canonicalUrl,
      coverImageUrl: spec.imageUrl ?? null,
    },
    formatMode: initialAspect,
    initialOrientation: initialAspect === '16:9' ? 'landscape' : 'portrait',
    initialSocialAspect: initialAspect,
    initialTheme,
    supportsPaperSize: false,
    supportsOrientation: false,
    supportsSocialPresets: true,
    supportsThemes: true,
    expectedCount: 1,
    generateAssets: async (config) => {
      const aspect: ExportSocialAspect =
        config.socialAspect ||
        (config.orientation === 'landscape' ? '16:9' : initialAspect);
      const theme: ExportVisualTheme = config.theme || initialTheme;
      const rendered = await renderSocialShareCardToPngBlob(spec, { aspect, theme });
      const aspectSlug = aspect.replace(':', 'x');
      const filename = sanitizePngFilename(
        `${spec.filenameBase}-${aspectSlug}-${theme}`,
        'mimi-social-post'
      );
      const file =
        typeof File !== 'undefined'
          ? new File([rendered.blob], filename, { type: 'image/png', lastModified: Date.now() })
          : (rendered.blob as unknown as File);

      const asset: PngExportAsset = {
        id: `social_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        filename,
        blob: rendered.blob,
        file,
        width: rendered.width,
        height: rendered.height,
        byteSize: rendered.blob.size,
        label: spec.title,
        subtitle: spec.provenanceLine,
        formatTag: rendered.formatTag,
      };
      return [asset];
    },
  });
}

/**
 * Opens PngExportSheet configured as a cohesive Multi-Slide Social Carousel Pack
 * (Cover + every Plate + Closing Provocation) for Instagram, TikTok, Threads, or LinkedIn.
 */
export function openSocialCarouselPack(
  zine?: Partial<ZineMetadata> | null,
  manifest?: Partial<PublicationEditionManifest> | null,
  options?: {
    initialAspect?: ExportSocialAspect;
    initialTheme?: ExportVisualTheme;
  }
): PngDistributionOutcome {
  const slides = buildZineSocialCarouselSpecs(zine, manifest);
  const cover = slides[0];
  const initialAspect: ExportSocialAspect = options?.initialAspect || '4:5';
  const initialTheme: ExportVisualTheme = options?.initialTheme || 'alabaster';
  const caption = buildSocialPostCaption(cover, {
    includeUrl: true,
    includeTags: true,
    slideCount: slides.length,
  });

  return openPngExportConfigurator({
    title: `${cover.title} — Social Carousel (${slides.length} Slides)`,
    subtitle: `Cover + ${Math.max(0, slides.length - 1)} editorial slides · Ready to post`,
    shareText: cover.shareText,
    captionText: caption,
    socialPreviewContext: {
      zineTitle: cover.title,
      excerpt: cover.excerpt,
      subtitle: cover.subtitle,
      eyebrow: cover.eyebrow,
      creatorLine: cover.creatorLine,
      provenanceLine: cover.provenanceLine,
      canonicalUrl: cover.canonicalUrl,
      coverImageUrl: cover.imageUrl ?? null,
    },
    formatMode: initialAspect,
    initialOrientation: initialAspect === '16:9' ? 'landscape' : 'portrait',
    initialSocialAspect: initialAspect,
    initialTheme,
    supportsPaperSize: false,
    supportsOrientation: false,
    supportsSocialPresets: true,
    supportsThemes: true,
    expectedCount: slides.length,
    generateAssets: async (config) => {
      const aspect: ExportSocialAspect =
        config.socialAspect ||
        (config.orientation === 'landscape' ? '16:9' : initialAspect);
      const theme: ExportVisualTheme = config.theme || initialTheme;
      const aspectSlug = aspect.replace(':', 'x');
      const assets: PngExportAsset[] = [];

      for (let i = 0; i < slides.length; i += 1) {
        const slide = slides[i];
        const rendered = await renderSocialShareCardToPngBlob(slide, { aspect, theme });
        const slideNum = String(i + 1).padStart(2, '0');
        const filename = sanitizePngFilename(
          `${cover.filenameBase}-carousel-${slideNum}-${aspectSlug}-${theme}`,
          `mimi-carousel-${slideNum}`
        );
        const file =
          typeof File !== 'undefined'
            ? new File([rendered.blob], filename, { type: 'image/png', lastModified: Date.now() })
            : (rendered.blob as unknown as File);

        assets.push({
          id: `carousel_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          filename,
          blob: rendered.blob,
          file,
          width: rendered.width,
          height: rendered.height,
          byteSize: rendered.blob.size,
          label: i === 0 ? `Slide 01 · Cover` : `Slide ${slideNum} · ${slide.title}`,
          subtitle: slide.provenanceLine,
          formatTag: rendered.formatTag,
        });
      }

      return assets;
    },
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// 1200 × 630 SOCIAL SHARE PREVIEW CARD (PALETTE-STYLED OPEN GRAPH / LINK CARD)
// ═══════════════════════════════════════════════════════════════════════════════

export const SOCIAL_PREVIEW_OG_WIDTH = 1200;
export const SOCIAL_PREVIEW_OG_HEIGHT = 630;

export interface SocialPreviewPaletteInput {
  id?: string;
  name: string;
  base: string;
  surface: string;
  text: string;
  subtle: string;
  accent: string;
  border: string;
  isDark?: boolean;
  swatches?: readonly string[];
}

export interface ResolvedSocialPreviewSpec {
  title: string;
  excerpt: string;
  subtitle: string;
  eyebrow: string;
  creatorLine: string;
  provenanceLine: string;
  canonicalUrl: string;
  coverImageUrl: string | null;
}

const DEFAULT_PREVIEW_PALETTE: SocialPreviewPaletteInput = {
  id: 'porcelain',
  name: 'Porcelain',
  base: '#FAF8F5',
  surface: '#FFFFFF',
  text: '#141413',
  subtle: '#6E6A63',
  accent: '#0D7A53',
  border: '#E2DDD4',
  isDark: false,
  swatches: ['#FAF8F5', '#EDE8DF', '#141413', '#0D7A53', '#C5B8A5'],
};

function parseHexToRgb(hex?: string | null): { r: number; g: number; b: number } | null {
  const clean = String(hex || '').replace(/^#/, '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function hexWithAlpha(hex: string, alpha: number, fallback = 'rgba(13, 122, 83, 0.25)'): string {
  const rgb = parseHexToRgb(hex);
  if (!rgb) return fallback;
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamped})`;
}

function getRelativeLuminance(hex: string): number {
  const rgb = parseHexToRgb(hex);
  if (!rgb) return 0.5;
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

/**
 * Pure helper: clean export suffixes (e.g. " — Plate 01", " — Social Post Card")
 * to recover the clean zine title for a 1200×630 social preview card.
 */
export function extractCleanZineTitleForPreview(
  rawTitle?: string | null,
  context?: SocialSharePreviewContext | null
): string {
  const explicit = sanitizeShareText(context?.zineTitle || '', 110);
  if (explicit) return explicit;

  const cleaned = String(rawTitle || '')
    .replace(/\s+[—–-]\s+(?:Social Post Card|Social Carousel\s*\([^)]*\)|Plate\s+\d+.*)$/i, '')
    .replace(/\s+\(\d+\s+(?:Plates|Slides)\)$/i, '')
    .trim();

  return sanitizeShareText(cleaned, 110) || 'Untitled Archival Zine';
}

/**
 * Pure helper: generate a clean, publication-ready excerpt for the 1200×630 social preview card
 * from explicit zine context, editable caption text, share metadata, or a tailored fallback.
 */
export function generateSocialPreviewExcerpt(params: {
  title: string;
  explicitExcerpt?: string | null;
  captionText?: string | null;
  shareText?: string | null;
  subtitle?: string | null;
  provenanceLine?: string | null;
}): string {
  const cleanTrim = (raw: string, maxLen = 178): string => {
    const normalized = sanitizeShareText(
      normalizeEditorialSentenceCase(sanitizeEditorialCopy(raw)),
      maxLen + 30
    )
      .replace(/^["“”'‘’]+|["“”'‘’]+$/g, '')
      .trim();
    if (!normalized) return '';
    if (normalized.length <= maxLen) return normalized;

    // Prefer terminating cleanly at a sentence boundary if within reasonable length
    const slice = normalized.slice(0, maxLen);
    const sentenceEnd = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
    if (sentenceEnd >= Math.round(maxLen * 0.58)) {
      return slice.slice(0, sentenceEnd + 1).trim();
    }
    const wordEnd = slice.lastIndexOf(' ');
    const base = (wordEnd > 40 ? slice.slice(0, wordEnd) : slice).replace(/[.,;:\s]+$/, '');
    return `${base}…`;
  };

  // 1. Explicit zine abstract / thesis / reflection excerpt
  if (params.explicitExcerpt && params.explicitExcerpt.trim().length >= 16) {
    const candidate = cleanTrim(params.explicitExcerpt);
    if (candidate && candidate.toLowerCase() !== params.title.toLowerCase()) {
      return candidate;
    }
  }

  // 2. Extract editorial body paragraph from captionText (ignoring title, URLs, hashtags, metadata lines)
  if (params.captionText) {
    const blocks = params.captionText
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean);
    for (const block of blocks) {
      if (block.startsWith('#')) continue;
      if (/^https?:\/\//i.test(block)) continue;
      const withoutTitle = block.replace(/\s*\(\d+\s+slides\)$/i, '').trim();
      if (withoutTitle.toLowerCase() === params.title.toLowerCase()) continue;
      // Skip pure provenance + URL blocks
      const lines = block
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !/^https?:\/\//i.test(l) && !/^#/.test(l));
      const joined = lines.join(' ').trim();
      if (joined.length >= 24 && !/^(?:EDITION|REV\s+\d|MIMI::YOU)/i.test(joined)) {
        const candidate = cleanTrim(joined);
        if (candidate) return candidate;
      }
    }
  }

  // 3. Extract descriptive portion from shareText
  if (params.shareText) {
    const stripped = params.shareText
      .replace(/https?:\/\/\S+/gi, '')
      .replace(new RegExp(`^${params.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[—–·:-]?\\s*`, 'i'), '')
      .replace(/\s*[·—–-]\s*$/, '')
      .trim();
    if (stripped.length >= 24 && !/^Archival PNG/i.test(stripped)) {
      const candidate = cleanTrim(stripped);
      if (candidate) return candidate;
    }
  }

  // 4. Tailored editorial synthesis when only title/subtitle are available
  const cleanSub = sanitizeShareText(params.subtitle || '', 68)
    .replace(/^Choose\s+.*$/i, '')
    .replace(/^Select\s+.*$/i, '')
    .replace(/^Cover\s+\+.*$/i, '')
    .trim();

  if (cleanSub && cleanSub.toLowerCase() !== params.title.toLowerCase()) {
    return cleanTrim(
      `An editorial visual study of “${params.title}” — ${cleanSub}. Curated for social discourse and archival sharing.`
    );
  }

  return cleanTrim(
    `An archival visual monograph examining “${params.title}” — curated as a shareable editorial edition on Mimi::you.`
  );
}

/**
 * Pure helper: resolve the complete structured spec for a 1200×630 social share preview card
 * from an active PngDistributionRequest (plus optional live caption draft).
 */
export function resolveSocialPreviewSpecFromRequest(
  request: Pick<
    PngDistributionRequest,
    'title' | 'subtitle' | 'shareText' | 'captionText' | 'socialPreviewContext'
  >,
  captionOverride?: string
): ResolvedSocialPreviewSpec {
  const ctx = request.socialPreviewContext;
  const title = extractCleanZineTitleForPreview(request.title, ctx);
  const subtitle = clampSingleLine(
    ctx?.subtitle ||
      (request.subtitle &&
      !/^(?:Choose|Select|Cover\s+\+)/i.test(request.subtitle.trim())
        ? request.subtitle
        : 'ARCHIVAL EDITION'),
    68
  );
  const excerpt = generateSocialPreviewExcerpt({
    title,
    explicitExcerpt: ctx?.excerpt,
    captionText: captionOverride || request.captionText,
    shareText: request.shareText,
    subtitle,
    provenanceLine: ctx?.provenanceLine,
  });

  return {
    title,
    excerpt,
    subtitle: subtitle || 'ARCHIVAL EDITION',
    eyebrow: clampSingleLine(ctx?.eyebrow || 'MIMI::YOU · SOCIAL PREVIEW', 44),
    creatorLine: clampSingleLine(ctx?.creatorLine || 'CURATED IN MIMI STUDIO', 46),
    provenanceLine: clampSingleLine(ctx?.provenanceLine || 'ARCHIVAL EDITION · 1200×630', 54),
    canonicalUrl: clampSingleLine(ctx?.canonicalUrl || 'mimi.you', 42),
    coverImageUrl: ctx?.coverImageUrl ?? null,
  };
}

/**
 * Pure helper: resolve the normalized 5-swatch color set and high-contrast ink tokens
 * from the active Chromatic System palette for the 1200×630 social preview background.
 */
export function resolveSocialPreviewPaletteColors(
  palette?: Partial<SocialPreviewPaletteInput> | null
): {
  name: string;
  base: string;
  surface: string;
  text: string;
  subtle: string;
  accent: string;
  border: string;
  isDark: boolean;
  swatches: [string, string, string, string, string];
} {
  const merged = {
    ...DEFAULT_PREVIEW_PALETTE,
    ...(palette || {}),
  };
  const baseLum = getRelativeLuminance(merged.base);
  const isDark = typeof merged.isDark === 'boolean' ? merged.isDark : baseLum < 0.35;

  const rawSwatches = Array.isArray(merged.swatches)
    ? merged.swatches.filter((c) => Boolean(parseHexToRgb(c)))
    : [];
  const fallbackPool = [merged.base, merged.surface, merged.accent, merged.subtle, merged.text];
  const swatches: [string, string, string, string, string] = [
    rawSwatches[0] || fallbackPool[0],
    rawSwatches[1] || fallbackPool[1],
    rawSwatches[2] || fallbackPool[2],
    rawSwatches[3] || fallbackPool[3],
    rawSwatches[4] || fallbackPool[4],
  ];

  // Ensure crisp readable text against base background
  const textLum = getRelativeLuminance(merged.text);
  const hasGoodContrast = Math.abs(textLum - baseLum) >= 0.32;
  const safeText = hasGoodContrast ? merged.text : isDark ? '#F7F4EE' : '#141413';

  return {
    name: merged.name || 'Porcelain',
    base: merged.base,
    surface: merged.surface,
    text: safeText,
    subtle: merged.subtle,
    accent: merged.accent,
    border: merged.border,
    isDark,
    swatches,
  };
}

export type SocialPreviewWatermarkMode = 'wordmark' | 'handle';

export type SocialPreviewTemplateId =
  | 'minimalist'
  | 'bold-typography'
  | 'editorial-collage';

export interface SocialPreviewTemplateMeta {
  id: SocialPreviewTemplateId;
  label: string;
  shortTag: string;
  description: string;
}

export const SOCIAL_PREVIEW_TEMPLATES: readonly SocialPreviewTemplateMeta[] = [
  {
    id: 'minimalist',
    label: 'Minimalist',
    shortTag: 'MINIMALIST',
    description: 'Serene gallery whitespace, centered serif typography, and hairline rules.',
  },
  {
    id: 'bold-typography',
    label: 'Bold Typography',
    shortTag: 'BOLD TYPE',
    description: 'Oversized poster headline, vibrant palette color block, and crisp pull quote.',
  },
  {
    id: 'editorial-collage',
    label: 'Editorial Collage',
    shortTag: 'COLLAGE',
    description: 'Layered specimen frames, chromatic swatch strip, and magazine spread.',
  },
] as const;

export function normalizeSocialPreviewTemplate(
  value?: string | null
): SocialPreviewTemplateId {
  const clean = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-');
  if (clean === 'minimalist') return 'minimalist';
  if (clean === 'bold-typography' || clean === 'bold') return 'bold-typography';
  return 'editorial-collage';
}

export interface SocialPreviewWatermarkOptions {
  includeWatermark?: boolean;
  watermarkMode?: SocialPreviewWatermarkMode;
  userHandle?: string | null;
}

/**
 * Pure helper: resolve the watermark text placed on the 1200×630 social preview card.
 * Returns `null` when `includeWatermark` is `false`, `@handle` when mode is `'handle'`
 * and a valid handle is present, or `'Mimi::you'` for wordmark mode / fallback.
 */
export function resolveSocialPreviewWatermarkLabel(
  options?: SocialPreviewWatermarkOptions
): string | null {
  if (options?.includeWatermark === false) {
    return null;
  }
  if (options?.watermarkMode === 'handle') {
    const cleanHandle = String(options.userHandle || '')
      .trim()
      .replace(/^@+/, '')
      .replace(/\s+/g, '');
    if (cleanHandle) {
      return `@${clampSingleLine(cleanHandle, 32)}`;
    }
  }
  return 'Mimi::you';
}

/**
 * Renders a 1200×630px Open Graph / Social Media Share Preview card PNG Blob featuring
 * the current zine's title, a generated editorial excerpt, a stylized background driven
 * by the active palette's colors, an optional watermark, and one of three layout templates
 * (`minimalist`, `bold-typography`, or `editorial-collage`).
 */
export async function renderSocialSharePreview1200x630ToPngBlob(params: {
  spec: ResolvedSocialPreviewSpec;
  palette?: Partial<SocialPreviewPaletteInput> | null;
  template?: SocialPreviewTemplateId;
  includeWatermark?: boolean;
  watermarkMode?: SocialPreviewWatermarkMode;
  userHandle?: string | null;
}): Promise<{
  blob: Blob;
  width: number;
  height: number;
  formatTag: string;
  paletteName: string;
  swatches: [string, string, string, string, string];
  watermarkLabel: string | null;
  template: SocialPreviewTemplateId;
}> {
  if (typeof document === 'undefined') {
    throw new Error('Social share preview rendering requires a browser canvas context.');
  }

  if (document.fonts && document.fonts.ready) {
    await Promise.race([
      document.fonts.ready.catch(() => {}),
      new Promise<void>((resolve) => setTimeout(resolve, 900)),
    ]);
  }

  const width = SOCIAL_PREVIEW_OG_WIDTH;
  const height = SOCIAL_PREVIEW_OG_HEIGHT;
  const template = normalizeSocialPreviewTemplate(params.template);
  const templateMeta =
    SOCIAL_PREVIEW_TEMPLATES.find((t) => t.id === template) || SOCIAL_PREVIEW_TEMPLATES[2];
  const formatTag = `1200×630 · ${templateMeta.shortTag}`;
  const pal = resolveSocialPreviewPaletteColors(params.palette);
  const { spec } = params;
  const watermarkLabel = resolveSocialPreviewWatermarkLabel({
    includeWatermark: params.includeWatermark,
    watermarkMode: params.watermarkMode,
    userHandle: params.userHandle,
  });
  const isHandleWatermark = Boolean(watermarkLabel && watermarkLabel.startsWith('@'));
  const mastheadEyebrow = watermarkLabel
    ? spec.eyebrow
    : spec.eyebrow.replace(/^MIMI::YOU\s*[·—–:-]\s*/i, '').trim() || 'SOCIAL PREVIEW';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to initialize 2D canvas context for social share preview.');
  }

  const loadedCover = spec.coverImageUrl ? await loadCorsSafeImage(spec.coverImageUrl) : null;
  const accentOnInk = getRelativeLuminance(pal.accent) > 0.38 ? '#141413' : '#FAF8F5';

  // Helper: shared bottom colophon footer for consistent typography & watermark hygiene
  const drawColophonFooter = (padX: number, footerRuleY: number, footerTextY: number) => {
    ctx.strokeStyle = hexWithAlpha(pal.border, 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, footerRuleY);
    ctx.lineTo(width - padX, footerRuleY);
    ctx.stroke();

    if (watermarkLabel) {
      ctx.fillStyle = pal.text;
      ctx.font = isHandleWatermark
        ? '600 17px "JetBrains Mono", monospace'
        : 'italic 500 29px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(watermarkLabel, padX, isHandleWatermark ? footerTextY - 3 : footerTextY);

      const markW = ctx.measureText(watermarkLabel).width;
      ctx.fillStyle = pal.subtle;
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.fillText(
        `·  ${clampSingleLine(spec.provenanceLine || spec.creatorLine, 46).toUpperCase()}`,
        padX + markW + 14,
        footerTextY - 4
      );
    } else {
      ctx.fillStyle = pal.subtle;
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.fillText(
        clampSingleLine(spec.provenanceLine || spec.subtitle || 'ARCHIVAL EDITION', 58).toUpperCase(),
        padX,
        footerTextY - 4
      );
    }

    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = pal.accent;
    ctx.font = '600 12.5px "JetBrains Mono", monospace';
    const urlText = clampSingleLine(spec.canonicalUrl, 36).toUpperCase();
    ctx.fillText(urlText, width - padX, footerTextY - 4);
    const urlW = ctx.measureText(urlText).width;
    ctx.restore();

    const dotsRightX = width - padX - urlW - 18;
    pal.swatches.forEach((hex, idx) => {
      const cx = dotsRightX - (4 - idx) * 14;
      ctx.beginPath();
      ctx.arc(cx, footerTextY - 8, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = hex;
      ctx.fill();
      ctx.strokeStyle = hexWithAlpha(pal.border, 0.9);
      ctx.lineWidth = 1;
      ctx.stroke();
    });
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // TEMPLATE 1: MINIMALIST — Quiet gallery whitespace, centered editorial focus
  // ═══════════════════════════════════════════════════════════════════════════
  if (template === 'minimalist') {
    ctx.fillStyle = pal.base;
    ctx.fillRect(0, 0, width, height);

    // Whisper-soft centered radial luminosity from the active palette
    const softGlow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.44,
      30,
      width * 0.5,
      height * 0.44,
      540
    );
    softGlow.addColorStop(0, hexWithAlpha(pal.surface, pal.isDark ? 0.5 : 0.72, pal.surface));
    softGlow.addColorStop(0.65, hexWithAlpha(pal.accent, pal.isDark ? 0.08 : 0.06, pal.base));
    softGlow.addColorStop(1, hexWithAlpha(pal.base, 0, pal.base));
    ctx.fillStyle = softGlow;
    ctx.fillRect(0, 0, width, height);

    // Thin top chromatic accent bar (5 equal segments from active palette)
    const segW = width / 5;
    pal.swatches.forEach((hex, idx) => {
      ctx.fillStyle = hex;
      ctx.fillRect(idx * segW, 0, segW + 1, 5);
    });

    // Clean gallery hairline mat border
    const inset = 34;
    ctx.strokeStyle = hexWithAlpha(pal.border, 0.85);
    ctx.lineWidth = 1;
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);

    // Top minimal header
    const padX = 68;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = pal.subtle;
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(mastheadEyebrow.toUpperCase(), padX, 74);

    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = pal.subtle;
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.fillText(`${pal.name.toUpperCase()} · MINIMALIST`, width - padX, 74);
    ctx.restore();

    // Centered editorial text stack
    const centerX = width / 2;
    const measureW = 820;

    ctx.save();
    ctx.textAlign = 'center';

    // Subtitle kicker + hairline accent rule
    ctx.fillStyle = pal.accent;
    ctx.font = '600 12.5px "JetBrains Mono", monospace';
    ctx.fillText(clampSingleLine(spec.subtitle, 56).toUpperCase(), centerX, 168);

    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(centerX - 28, 190);
    ctx.lineTo(centerX + 28, 190);
    ctx.stroke();

    // Centered Display Serif Title
    const titleSize = spec.title.length > 52 ? 46 : spec.title.length > 34 ? 52 : 58;
    const titleLeading = Math.round(titleSize * 1.14);
    ctx.fillStyle = pal.text;
    ctx.font = `italic 400 ${titleSize}px "Cormorant Garamond", Georgia, serif`;
    const titleLines = wrapCanvasText(ctx, spec.title, measureW, 2);
    let cy = 256;
    for (const line of titleLines) {
      ctx.fillText(line, centerX, cy);
      cy += titleLeading;
    }

    // Centered Upright Book Serif Excerpt
    cy += 16;
    ctx.fillStyle = hexWithAlpha(pal.text, 0.82, pal.text);
    ctx.font = '400 22px "Source Serif 4", Georgia, serif';
    const exLines = wrapCanvasText(ctx, spec.excerpt, 740, 3);
    for (const line of exLines) {
      ctx.fillText(line, centerX, cy);
      cy += 34;
    }

    // Optional subtle centered watermark signature pill below excerpt if enabled
    if (watermarkLabel) {
      ctx.fillStyle = hexWithAlpha(pal.subtle, 0.85, pal.subtle);
      ctx.font = isHandleWatermark
        ? '600 12px "JetBrains Mono", monospace'
        : 'italic 500 19px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(`— ${watermarkLabel} —`, centerX, Math.min(502, cy + 28));
    }
    ctx.restore();

    drawColophonFooter(padX, 536, 572);

    const blob = await canvasToPngBlob(canvas);
    if (!blob) throw new Error('Failed to encode minimalist 1200×630 social share preview.');
    return {
      blob,
      width,
      height,
      formatTag,
      paletteName: pal.name,
      swatches: pal.swatches,
      watermarkLabel,
      template,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TEMPLATE 2: BOLD TYPOGRAPHY — Oversized poster type + vibrant palette block
  // ═══════════════════════════════════════════════════════════════════════════
  if (template === 'bold-typography') {
    ctx.fillStyle = pal.base;
    ctx.fillRect(0, 0, width, height);

    // Subtle atmospheric base wash
    const bgGrad = ctx.createLinearGradient(0, 0, width * 0.78, height);
    bgGrad.addColorStop(0, pal.base);
    bgGrad.addColorStop(1, pal.surface);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Dramatic sweeping right-hand chromatic poster block using active palette accent & swatches
    const bandX = 890;
    ctx.save();
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.moveTo(bandX + 38, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, height);
    ctx.lineTo(bandX - 24, height);
    ctx.closePath();
    ctx.fill();

    // Layered secondary palette diagonal ribbon inside right block
    ctx.fillStyle = hexWithAlpha(pal.swatches[4], 0.34, 'rgba(0,0,0,0.2)');
    ctx.beginPath();
    ctx.moveTo(bandX + 120, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, height * 0.56);
    ctx.closePath();
    ctx.fill();

    // Graphic concentric rings in accentOnInk
    ctx.strokeStyle = hexWithAlpha(accentOnInk, 0.22);
    ctx.lineWidth = 1.5;
    for (const r of [90, 150, 210]) {
      ctx.beginPath();
      ctx.arc(width - 96, height * 0.52, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // If cover art exists, mount a sharp editorial inset plate inside the right poster band
    if (loadedCover) {
      const px = 932;
      const py = 96;
      const pw = 216;
      const ph = 286;
      ctx.fillStyle = pal.surface;
      ctx.fillRect(px - 8, py - 8, pw + 16, ph + 16);
      drawEditorialFramedImage(ctx, loadedCover, px, py, pw, ph, pal.base, true);
      ctx.strokeStyle = hexWithAlpha(pal.border, 0.9);
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, pw, ph);
    } else {
      // Bold vertical typographic palette label inside the right chromatic column
      ctx.save();
      ctx.translate(width - 96, height * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = hexWithAlpha(accentOnInk, 0.88);
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText(
        `${pal.name.toUpperCase()}  //  ${watermarkLabel ? watermarkLabel.toUpperCase() : 'ARCHIVE'}`,
        0,
        6
      );
      ctx.restore();
    }

    // Stacked vertical 5-swatch color bar along bottom-right of the accent block
    const swX = 934;
    const swY = 446;
    const swSize = 36;
    const swGap = 8;
    pal.swatches.forEach((hex, idx) => {
      ctx.fillStyle = hex;
      ctx.fillRect(swX + idx * (swSize + swGap), swY, swSize, swSize);
      ctx.strokeStyle = hexWithAlpha(accentOnInk, 0.55);
      ctx.lineWidth = 1.25;
      ctx.strokeRect(swX + idx * (swSize + swGap), swY, swSize, swSize);
    });

    if (watermarkLabel) {
      ctx.fillStyle = hexWithAlpha(accentOnInk, 0.92);
      ctx.font = isHandleWatermark
        ? '600 13px "JetBrains Mono", monospace'
        : 'italic 600 22px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(clampSingleLine(watermarkLabel, 24), swX, 524);
    }

    // Left Poster Typography Stage
    const padX = 58;
    const leftW = 790;
    ctx.textBaseline = 'alphabetic';

    // Solid Accent Kicker Tag
    const kickerText = clampSingleLine(spec.subtitle || mastheadEyebrow, 38).toUpperCase();
    ctx.font = '700 12px "JetBrains Mono", monospace';
    const kickerW = Math.min(leftW, Math.ceil(ctx.measureText(kickerText).width) + 28);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(padX, 52, kickerW, 28);
    ctx.fillStyle = accentOnInk;
    ctx.fillText(kickerText, padX + 14, 70);

    // Oversized Bold Poster Display Title
    const posterSize = spec.title.length > 46 ? 56 : spec.title.length > 28 ? 66 : 76;
    const posterLeading = Math.round(posterSize * 1.04);
    ctx.fillStyle = pal.text;
    ctx.font = `italic 700 ${posterSize}px "Cormorant Garamond", Georgia, serif`;
    const posterLines = wrapCanvasText(ctx, spec.title, leftW, 3);
    let py = 152;
    for (const line of posterLines) {
      ctx.fillText(line, padX, py);
      py += posterLeading;
    }

    // Thick Bold Accent Divider
    const ruleY = Math.min(392, py + 12);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(padX, ruleY, 108, 4.5);

    // Crisp High-Contrast Pull Excerpt
    let ey = ruleY + 42;
    const maxLines = Math.max(2, Math.min(3, Math.floor((524 - ey) / 33)));
    ctx.fillStyle = hexWithAlpha(pal.text, 0.9, pal.text);
    ctx.font = '400 22px "Source Serif 4", Georgia, serif';
    const exLines = wrapCanvasText(ctx, spec.excerpt, leftW - 12, maxLines);
    for (const line of exLines) {
      ctx.fillText(line, padX, ey);
      ey += 33;
    }

    // Left-anchored Bold Colophon Footer (keeps clear of right color block)
    ctx.strokeStyle = hexWithAlpha(pal.border, 0.9);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, 544);
    ctx.lineTo(848, 544);
    ctx.stroke();

    if (watermarkLabel) {
      ctx.fillStyle = pal.text;
      ctx.font = isHandleWatermark
        ? '700 16px "JetBrains Mono", monospace'
        : 'italic 600 28px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(watermarkLabel, padX, isHandleWatermark ? 579 : 582);

      const mw = ctx.measureText(watermarkLabel).width;
      ctx.fillStyle = pal.subtle;
      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.fillText(
        `·  ${clampSingleLine(spec.canonicalUrl, 36).toUpperCase()}`,
        padX + mw + 14,
        578
      );
    } else {
      ctx.fillStyle = pal.subtle;
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText(
        clampSingleLine(`${spec.provenanceLine} · ${spec.canonicalUrl}`, 64).toUpperCase(),
        padX,
        578
      );
    }

    const blob = await canvasToPngBlob(canvas);
    if (!blob) throw new Error('Failed to encode bold-typography 1200×630 social share preview.');
    return {
      blob,
      width,
      height,
      formatTag,
      paletteName: pal.name,
      swatches: pal.swatches,
      watermarkLabel,
      template,
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // TEMPLATE 3: EDITORIAL COLLAGE — Layered specimen frames + chromatic spread
  // ═══════════════════════════════════════════════════════════════════════════

  // ── 1. STYLIZED PALETTE-DRIVEN BACKGROUND ──────────────────────────────────
  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, width, height);

  // Diagonal architectural tone wash from base -> surface -> accent tint
  const diagGrad = ctx.createLinearGradient(0, 0, width, height);
  diagGrad.addColorStop(0, pal.base);
  diagGrad.addColorStop(0.58, pal.surface);
  diagGrad.addColorStop(1, hexWithAlpha(pal.accent, pal.isDark ? 0.22 : 0.14, pal.base));
  ctx.fillStyle = diagGrad;
  ctx.fillRect(0, 0, width, height);

  // Layered chromatic radial blooms from the current palette's swatches
  const blooms = [
    { x: width * 0.86, y: height * 0.2, r: 440, color: pal.accent, alpha: pal.isDark ? 0.28 : 0.2 },
    { x: width * 0.68, y: height * 0.86, r: 420, color: pal.swatches[3], alpha: pal.isDark ? 0.24 : 0.18 },
    { x: width * 0.14, y: height * 0.84, r: 360, color: pal.swatches[1], alpha: pal.isDark ? 0.22 : 0.26 },
    { x: width * 0.34, y: height * 0.12, r: 300, color: pal.swatches[4], alpha: pal.isDark ? 0.12 : 0.1 },
  ];
  for (const b of blooms) {
    const rad = ctx.createRadialGradient(b.x, b.y, 12, b.x, b.y, b.r);
    rad.addColorStop(0, hexWithAlpha(b.color, b.alpha, 'rgba(13,122,83,0.18)'));
    rad.addColorStop(1, hexWithAlpha(b.color, 0, 'rgba(13,122,83,0)'));
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, width, height);
  }

  // Stylized geometric contour arcs & chromatic ribbon accents
  ctx.save();
  ctx.strokeStyle = hexWithAlpha(pal.accent, pal.isDark ? 0.24 : 0.18);
  ctx.lineWidth = 1.25;
  for (const radius of [220, 310, 410]) {
    ctx.beginPath();
    ctx.arc(width - 135, height * 0.46, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle architectural grid lines
  ctx.strokeStyle = hexWithAlpha(pal.border, pal.isDark ? 0.26 : 0.36);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(784, 88);
  ctx.lineTo(784, 540);
  ctx.stroke();

  // Tactile print micro-grain (deterministic, zero banding)
  ctx.fillStyle = pal.isDark ? 'rgba(255, 255, 255, 0.025)' : 'rgba(20, 20, 19, 0.02)';
  for (let gx = 18; gx < width; gx += 26) {
    for (let gy = 18; gy < height; gy += 26) {
      const jitterX = ((gx * 37 + gy * 17) % 11) - 5;
      const jitterY = ((gx * 19 + gy * 29) % 11) - 5;
      ctx.fillRect(gx + jitterX, gy + jitterY, 1.5, 1.5);
    }
  }
  ctx.restore();

  // ── 2. ARCHITECTURAL OUTER FRAME & CORNER REGISTRATION TICKS ───────────────
  const inset = 26;
  ctx.strokeStyle = hexWithAlpha(pal.border, 0.9);
  ctx.lineWidth = 1.25;
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);

  const tick = 14;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 2;
  const corners = [
    [inset, inset, 1, 1],
    [width - inset, inset, -1, 1],
    [inset, height - inset, 1, -1],
    [width - inset, height - inset, -1, -1],
  ] as const;
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * tick);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * tick, cy);
    ctx.stroke();
  }

  // ── 3. TOP MASTHEAD BAR ────────────────────────────────────────────────────
  const padX = 56;
  const mastY = 64;
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = pal.accent;
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText(mastheadEyebrow.toUpperCase(), padX, mastY);

  ctx.save();
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.subtle;
  ctx.font = '500 12.5px "JetBrains Mono", monospace';
  ctx.fillText(`PALETTE // ${pal.name.toUpperCase()} · COLLAGE`, width - padX, mastY);
  ctx.restore();

  ctx.strokeStyle = hexWithAlpha(pal.border, 0.85);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, 82);
  ctx.lineTo(width - padX, 82);
  ctx.stroke();

  // ── 4. LEFT EDITORIAL TYPOGRAPHY COLUMN ────────────────────────────────────
  const leftW = 696;
  let cursorY = 128;

  // Subtitle kicker with leading accent dot
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.arc(padX + 4, cursorY - 4, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.subtle;
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText(clampSingleLine(spec.subtitle, 54).toUpperCase(), padX + 16, cursorY);
  cursorY += 54;

  // Display Serif Zine Title
  const titleFontSize = spec.title.length > 48 ? 46 : spec.title.length > 30 ? 52 : 58;
  const titleLeading = Math.round(titleFontSize * 1.12);
  ctx.fillStyle = pal.text;
  ctx.font = `italic 500 ${titleFontSize}px "Cormorant Garamond", Georgia, serif`;
  const titleLines = wrapCanvasText(ctx, spec.title, leftW, 3);
  for (const line of titleLines) {
    ctx.fillText(line, padX, cursorY);
    cursorY += titleLeading;
  }

  // Generated Editorial Excerpt with accent rule bar
  cursorY += 16;
  const excerptMaxBottom = 514;
  const bodySize = 21.5;
  const bodyLeading = 32;
  const maxExcerptLines = Math.max(
    2,
    Math.min(4, Math.floor((excerptMaxBottom - cursorY) / bodyLeading))
  );

  ctx.font = `400 ${bodySize}px "Source Serif 4", Georgia, serif`;
  const excerptLines = wrapCanvasText(ctx, spec.excerpt, leftW - 24, maxExcerptLines);

  if (excerptLines.length > 0) {
    const barTop = cursorY - 18;
    const barHeight = Math.max(28, excerptLines.length * bodyLeading - 6);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(padX, barTop, 3.5, barHeight);

    ctx.fillStyle = hexWithAlpha(pal.text, 0.88, pal.text);
    for (const line of excerptLines) {
      ctx.fillText(line, padX + 22, cursorY);
      cursorY += bodyLeading;
    }
  }

  // ── 5. RIGHT LAYERED EDITORIAL COLLAGE SPECIMEN STACK ──────────────────────
  const cardX = 816;
  const cardY = 112;
  const cardW = 322;
  const cardH = 406;

  // Back-layer collage offset sheet (tilted subtle matte plate)
  ctx.save();
  ctx.translate(cardX + cardW / 2 + 8, cardY + cardH / 2 + 4);
  ctx.rotate(0.032);
  ctx.fillStyle = hexWithAlpha(pal.swatches[2], pal.isDark ? 0.36 : 0.22, pal.surface);
  ctx.fillRect(-cardW / 2, -cardH / 2, cardW, cardH);
  ctx.strokeStyle = hexWithAlpha(pal.accent, 0.5);
  ctx.lineWidth = 1;
  ctx.strokeRect(-cardW / 2, -cardH / 2, cardW, cardH);
  ctx.restore();

  // Accent index tab tucked at upper-left corner of collage plate
  ctx.fillStyle = pal.accent;
  ctx.fillRect(cardX - 10, cardY + 22, 10, 62);

  // Foreground Elevated Specimen Card
  ctx.fillStyle = hexWithAlpha(pal.surface, pal.isDark ? 0.94 : 0.96, pal.surface);
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  const innerPad = 16;
  const visualX = cardX + innerPad;
  const visualY = cardY + innerPad;
  const visualW = cardW - innerPad * 2;
  const visualH = 258;

  if (loadedCover) {
    drawEditorialFramedImage(
      ctx,
      loadedCover,
      visualX,
      visualY,
      visualW,
      visualH,
      pal.base,
      true
    );
    ctx.strokeStyle = hexWithAlpha(pal.border, 0.8);
    ctx.lineWidth = 1;
    ctx.strokeRect(visualX, visualY, visualW, visualH);
  } else {
    // Stylized layered chromatic collage composition driven by the current palette's colors
    ctx.save();
    ctx.beginPath();
    ctx.rect(visualX, visualY, visualW, visualH);
    ctx.clip();

    const compGrad = ctx.createLinearGradient(visualX, visualY, visualX + visualW, visualY + visualH);
    compGrad.addColorStop(0, pal.swatches[0]);
    compGrad.addColorStop(0.5, pal.swatches[1]);
    compGrad.addColorStop(1, pal.swatches[2]);
    ctx.fillStyle = compGrad;
    ctx.fillRect(visualX, visualY, visualW, visualH);

    // Overlapping cut-paper collage geometry
    ctx.fillStyle = hexWithAlpha(pal.accent, 0.72);
    ctx.beginPath();
    ctx.moveTo(visualX + visualW * 0.35, visualY + visualH);
    ctx.lineTo(visualX + visualW, visualY + visualH * 0.28);
    ctx.lineTo(visualX + visualW, visualY + visualH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hexWithAlpha(pal.swatches[4], 0.48);
    ctx.beginPath();
    ctx.arc(visualX + visualW * 0.28, visualY + visualH * 0.34, 84, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = hexWithAlpha(pal.surface, 0.55);
    ctx.lineWidth = 1;
    ctx.strokeRect(visualX + 16, visualY + 16, visualW - 32, visualH - 32);

    const monoInk = getRelativeLuminance(pal.swatches[1]) < 0.42 ? '#FAF8F5' : '#141413';
    if (watermarkLabel) {
      ctx.fillStyle = monoInk;
      ctx.textAlign = 'center';
      if (isHandleWatermark) {
        ctx.font = '600 20px "JetBrains Mono", monospace';
        ctx.fillText(clampSingleLine(watermarkLabel, 20), visualX + visualW / 2, visualY + visualH / 2 + 8);
      } else {
        ctx.font = 'italic 500 54px "Cormorant Garamond", Georgia, serif';
        ctx.fillText('M::Y', visualX + visualW / 2, visualY + visualH / 2 + 16);
      }
      ctx.textAlign = 'left';
    } else {
      ctx.strokeStyle = hexWithAlpha(monoInk, 0.45);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(visualX + visualW / 2, visualY + visualH / 2, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(visualX + visualW / 2, visualY + visualH / 2, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Optional subtle corner watermark stamp on visual panel when watermark is enabled
  if (watermarkLabel) {
    ctx.save();
    ctx.font = isHandleWatermark
      ? '600 11px "JetBrains Mono", monospace'
      : 'italic 600 15px "Cormorant Garamond", Georgia, serif';
    const stampLabel = clampSingleLine(watermarkLabel, 24);
    const stampW = Math.min(visualW - 24, Math.ceil(ctx.measureText(stampLabel).width) + 22);
    const stampH = 26;
    const stampX = visualX + visualW - stampW - 10;
    const stampY = visualY + visualH - stampH - 10;

    ctx.fillStyle = pal.isDark ? 'rgba(14, 14, 13, 0.78)' : 'rgba(250, 248, 245, 0.86)';
    ctx.fillRect(stampX, stampY, stampW, stampH);
    ctx.strokeStyle = hexWithAlpha(pal.accent, 0.65);
    ctx.lineWidth = 1;
    ctx.strokeRect(stampX, stampY, stampW, stampH);

    ctx.fillStyle = pal.text;
    ctx.textAlign = 'center';
    ctx.fillText(stampLabel, stampX + stampW / 2, stampY + (isHandleWatermark ? 17 : 18));
    ctx.restore();
  }

  // Palette Swatch Specimen Strip inside Right Card
  const swatchSectionY = visualY + visualH + 22;
  ctx.fillStyle = pal.subtle;
  ctx.font = '600 10.5px "JetBrains Mono", monospace';
  ctx.fillText('ACTIVE PALETTE', visualX, swatchSectionY);

  ctx.save();
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.text;
  ctx.font = '600 10.5px "JetBrains Mono", monospace';
  ctx.fillText(pal.name.toUpperCase(), visualX + visualW, swatchSectionY);
  ctx.restore();

  const barY = swatchSectionY + 14;
  const swatchGap = 8;
  const swatchW = (visualW - swatchGap * 4) / 5;
  const swatchH = 42;

  pal.swatches.forEach((hex, idx) => {
    const sx = visualX + idx * (swatchW + swatchGap);
    ctx.fillStyle = hex;
    ctx.fillRect(sx, barY, swatchW, swatchH);
    ctx.strokeStyle = hexWithAlpha(pal.border, 0.9);
    ctx.lineWidth = 1;
    ctx.strokeRect(sx, barY, swatchW, swatchH);

    ctx.fillStyle = pal.subtle;
    ctx.font = '500 9px "JetBrains Mono", monospace';
    ctx.fillText(hex.toUpperCase().slice(0, 7), sx + 1, barY + swatchH + 16);
  });

  // ── 6. BOTTOM COLOPHON FOOTER ──────────────────────────────────────────────
  drawColophonFooter(padX, 546, 582);

  const blob = await canvasToPngBlob(canvas);
  if (!blob) {
    throw new Error('Failed to encode 1200×630 social share preview PNG blob.');
  }

  return {
    blob,
    width,
    height,
    formatTag,
    paletteName: pal.name,
    swatches: pal.swatches,
    watermarkLabel,
    template,
  };
}

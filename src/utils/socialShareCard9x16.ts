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
  PngExportAsset,
  resolveExportDimensions,
  sanitizePngFilename,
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

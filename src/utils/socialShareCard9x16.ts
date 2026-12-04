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
import { wrapEditorialLines } from './exportRenderer';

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

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawEditorialFramedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
): void {
  const natW = img.naturalWidth || img.width || 1;
  const natH = img.naturalHeight || img.height || 1;
  const imgRatio = natW / natH;
  const boxRatio = boxW / boxH;

  // Soft archival linen mat behind contained image so aspect ratio is respected cleanly
  ctx.fillStyle = '#F2EFE9';
  ctx.fillRect(boxX, boxY, boxW, boxH);

  // If image is reasonably close to box ratio, cover cleanly; otherwise contain inside a gallery mat
  const ratioDelta = Math.max(imgRatio / boxRatio, boxRatio / imgRatio);
  if (ratioDelta <= 1.38) {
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
    const innerPad = 24;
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

/**
 * Renders any Mimi Zine or App Item into a crisp 9:16 Portrait (1080×1920)
 * or 16:9 Landscape (1920×1080) Editorial Social Share Card PNG Blob.
 */
export async function renderSocialShareCard9x16ToPngBlob(
  spec: SocialShareCardSpec,
  orientation: ExportOrientation = 'portrait'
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

  const dims = resolveExportDimensions({ format: '9:16', orientation });
  const { width, height, formatTag } = dims;
  const isLandscape = orientation === 'landscape';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to initialize 2D canvas context for 9:16 social share card.');
  }

  // 1. Warm alabaster archival paper ground
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural outer hairline border
  const frameInset = isLandscape ? 42 : 46;
  ctx.strokeStyle = '#DDD7CD';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(frameInset, frameInset, width - frameInset * 2, height - frameInset * 2);

  const padX = isLandscape ? 82 : 84;
  const innerW = width - padX * 2;
  const topY = isLandscape ? 92 : 102;

  // 2. Top running masthead
  ctx.fillStyle = '#0D7A53';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(spec.eyebrow.toUpperCase(), padX, topY);

  ctx.save();
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6E6A63';
  ctx.font = '500 17px "JetBrains Mono", monospace';
  ctx.fillText(formatTag, width - padX, topY);
  ctx.restore();

  ctx.strokeStyle = '#E4DFD6';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(padX, topY + 24);
  ctx.lineTo(width - padX, topY + 24);
  ctx.stroke();

  // Load image if present
  const loadedImage = spec.imageUrl ? await loadCorsSafeImage(spec.imageUrl) : null;

  if (!isLandscape) {
    // ── 9:16 PORTRAIT COMPOSITION (1080 × 1920) ──
    const imgTop = topY + 56;
    const imgH = loadedImage ? 920 : 540;

    // White archival mat frame
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(padX, imgTop, innerW, imgH);
    ctx.strokeStyle = '#E2DDD4';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padX, imgTop, innerW, imgH);

    const artPad = 18;
    const artX = padX + artPad;
    const artY = imgTop + artPad;
    const artW = innerW - artPad * 2;
    const artH = imgH - artPad * 2;

    if (loadedImage) {
      drawEditorialFramedImage(ctx, loadedImage, artX, artY, artW, artH);
    } else {
      // Typographic Specimen Plate fallback (for text notes/quotes/links without artwork)
      ctx.fillStyle = '#181817';
      ctx.fillRect(artX, artY, artW, artH);
      ctx.strokeStyle = 'rgba(250, 248, 245, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(artX + 26, artY + 26, artW - 52, artH - 52);

      ctx.fillStyle = '#109E6C';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText('ARCHIVAL SPECIMEN PLATE', artX + 56, artY + 88);

      const specimenText = spec.excerpt || spec.title;
      const specLines = wrapEditorialLines(`“${specimenText}”`, 30, 5);
      ctx.fillStyle = '#FAF8F5';
      ctx.font = 'italic 400 44px "Cormorant Garamond", Georgia, serif';
      let sy = artY + 178;
      for (const line of specLines) {
        ctx.fillText(line, artX + 56, sy);
        sy += 58;
      }
    }

    let cursorY = imgTop + imgH + 64;

    // Optional color swatch strip (e.g. Darkroom palette)
    if (spec.swatchColors && spec.swatchColors.length > 0) {
      let sx = padX;
      for (const hex of spec.swatchColors.slice(0, 5)) {
        ctx.fillStyle = hex;
        ctx.fillRect(sx, cursorY - 22, 34, 16);
        ctx.strokeStyle = '#DDD7CD';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx, cursorY - 22, 34, 16);
        sx += 44;
      }
      cursorY += 26;
    }

    // Subtitle kicker
    if (spec.subtitle) {
      ctx.fillStyle = '#78746D';
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillText(clampSingleLine(spec.subtitle, 54).toUpperCase(), padX, cursorY);
      cursorY += 74;
    } else {
      cursorY += 20;
    }

    // Display Serif Title
    const titleLines = wrapEditorialLines(spec.title, 24, 3);
    ctx.fillStyle = '#141413';
    ctx.font = 'italic 400 64px "Cormorant Garamond", Georgia, serif';
    for (const line of titleLines) {
      ctx.fillText(line, padX, cursorY);
      cursorY += 74;
    }

    // Editorial excerpt (only if loadedImage was shown, or if different from specimen)
    if (spec.excerpt && loadedImage) {
      cursorY += 16;
      const exLines = wrapEditorialLines(spec.excerpt, 48, 3);
      const quoteStartY = cursorY - 26;
      const quoteH = exLines.length * 42 + 12;
      ctx.fillStyle = '#0D7A53';
      ctx.fillRect(padX, quoteStartY, 3, quoteH);

      ctx.fillStyle = '#3D3A36';
      ctx.font = '400 30px "Cormorant Garamond", Georgia, serif';
      for (const line of exLines) {
        ctx.fillText(line, padX + 24, cursorY);
        cursorY += 42;
      }
    }

    // Bottom Provenance & Wordmark Block (anchored cleanly to bottom)
    const footerBottomY = height - frameInset - 44;
    const colophonRuleY = footerBottomY - 62;
    const provenanceY = colophonRuleY - 28;
    const creatorY = provenanceY - 34;

    if (spec.creatorLine) {
      ctx.fillStyle = '#6E6A63';
      ctx.font = '500 17px "JetBrains Mono", monospace';
      ctx.fillText(clampSingleLine(spec.creatorLine, 60).toUpperCase(), padX, creatorY);
    }

    // Subtle Botanical Ink Provenance Line
    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText(clampSingleLine(spec.provenanceLine, 62).toUpperCase(), padX, provenanceY);

    ctx.strokeStyle = '#DDD7CD';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(padX, colophonRuleY);
    ctx.lineTo(width - padX, colophonRuleY);
    ctx.stroke();

    // Mimi::you authentic serif wordmark + canonical URL
    ctx.fillStyle = '#141413';
    ctx.font = 'italic 500 38px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Mimi::you', padX, footerBottomY);

    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#6E6A63';
    ctx.font = '500 17px "JetBrains Mono", monospace';
    ctx.fillText(clampSingleLine(spec.canonicalUrl, 44).toUpperCase(), width - padX, footerBottomY - 6);
    ctx.restore();
  } else {
    // ── 16:9 LANDSCAPE COMPOSITION (1920 × 1080) ──
    const contentTop = topY + 52;
    const contentH = height - contentTop - frameInset - 46;
    const leftW = Math.round(innerW * 0.46);
    const rightX = padX + leftW + 64;
    const rightW = innerW - leftW - 64;

    // Left framed artwork
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(padX, contentTop, leftW, contentH);
    ctx.strokeStyle = '#E2DDD4';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padX, contentTop, leftW, contentH);

    const artPad = 16;
    if (loadedImage) {
      drawEditorialFramedImage(
        ctx,
        loadedImage,
        padX + artPad,
        contentTop + artPad,
        leftW - artPad * 2,
        contentH - artPad * 2
      );
    } else {
      ctx.fillStyle = '#181817';
      ctx.fillRect(padX + artPad, contentTop + artPad, leftW - artPad * 2, contentH - artPad * 2);
      ctx.fillStyle = '#109E6C';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText('ARCHIVAL SPECIMEN', padX + 44, contentTop + 72);
      const specLines = wrapEditorialLines(`“${spec.excerpt || spec.title}”`, 24, 5);
      ctx.fillStyle = '#FAF8F5';
      ctx.font = 'italic 400 38px "Cormorant Garamond", Georgia, serif';
      let sy = contentTop + 150;
      for (const line of specLines) {
        ctx.fillText(line, padX + 44, sy);
        sy += 50;
      }
    }

    // Right editorial copy column
    let ry = contentTop + 44;
    if (spec.subtitle) {
      ctx.fillStyle = '#78746D';
      ctx.font = '500 17px "JetBrains Mono", monospace';
      ctx.fillText(clampSingleLine(spec.subtitle, 52).toUpperCase(), rightX, ry);
      ry += 70;
    } else {
      ry += 20;
    }

    const titleLines = wrapEditorialLines(spec.title, 26, 3);
    ctx.fillStyle = '#141413';
    ctx.font = 'italic 400 60px "Cormorant Garamond", Georgia, serif';
    for (const line of titleLines) {
      ctx.fillText(line, rightX, ry);
      ry += 68;
    }

    if (spec.excerpt) {
      ry += 16;
      const exLines = wrapEditorialLines(spec.excerpt, 48, 4);
      ctx.fillStyle = '#0D7A53';
      ctx.fillRect(rightX, ry - 22, 3, exLines.length * 38 + 10);
      ctx.fillStyle = '#3D3A36';
      ctx.font = '400 28px "Cormorant Garamond", Georgia, serif';
      for (const line of exLines) {
        ctx.fillText(line, rightX + 22, ry);
        ry += 38;
      }
    }

    const bottomY = contentTop + contentH - 12;
    const ruleY = bottomY - 58;
    const provY = ruleY - 26;
    const creatorY = provY - 32;

    if (spec.creatorLine) {
      ctx.fillStyle = '#6E6A63';
      ctx.font = '500 16px "JetBrains Mono", monospace';
      ctx.fillText(clampSingleLine(spec.creatorLine, 54).toUpperCase(), rightX, creatorY);
    }

    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(clampSingleLine(spec.provenanceLine, 56).toUpperCase(), rightX, provY);

    ctx.strokeStyle = '#DDD7CD';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(rightX, ruleY);
    ctx.lineTo(rightX + rightW, ruleY);
    ctx.stroke();

    ctx.fillStyle = '#141413';
    ctx.font = 'italic 500 36px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Mimi::you', rightX, bottomY);

    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#6E6A63';
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText(clampSingleLine(spec.canonicalUrl, 40).toUpperCase(), rightX + rightW, bottomY - 5);
    ctx.restore();
  }

  // Keep drawRoundedRectPath referenced cleanly for future badge/frame extension without lint warning
  void drawRoundedRectPath;

  const blob = await canvasToPngBlob(canvas);
  if (!blob) {
    throw new Error('Failed to encode 9:16 social share card PNG blob.');
  }
  return { blob, width, height, formatTag };
}

/**
 * Opens the app-wide PngExportSheet pre-configured for 9:16 Social Share Cards
 * (1080×1920 Portrait default, with optional 16:9 Landscape switch, Download PNG,
 * Copy Image, and native Web Share API).
 */
export function openSocialShareCard9x16(spec: SocialShareCardSpec): PngDistributionOutcome {
  return openPngExportConfigurator({
    title: `${spec.title} — 9:16 Social Share Card`,
    subtitle: `${spec.eyebrow} · ${spec.provenanceLine}`,
    shareText: spec.shareText,
    formatMode: '9:16',
    initialOrientation: 'portrait',
    supportsPaperSize: false,
    supportsOrientation: true,
    expectedCount: 1,
    generateAssets: async (config) => {
      const orientation: ExportOrientation =
        config.orientation === 'landscape' ? 'landscape' : 'portrait';
      const rendered = await renderSocialShareCard9x16ToPngBlob(spec, orientation);
      const orientSuffix = orientation === 'landscape' ? '16x9' : '9x16';
      const filename = sanitizePngFilename(`${spec.filenameBase}-${orientSuffix}`, 'mimi-story-card');
      const file =
        typeof File !== 'undefined'
          ? new File([rendered.blob], filename, { type: 'image/png', lastModified: Date.now() })
          : (rendered.blob as unknown as File);

      const asset: PngExportAsset = {
        id: `story_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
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

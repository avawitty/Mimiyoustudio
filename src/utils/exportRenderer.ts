import {
  CoverCompositeMonograph,
  PublicationEditionManifest,
  PublicationPlateItem,
  ZineMetadata,
} from '../types';
import {
  buildCoverCompositeMonograph,
} from './plateIntelligence';
import {
  isDocumentarySupportingSource,
  sanitizeZineProvenanceAndCitations,
} from './zineResearchIntelligence';
import { normalizeEditorialSentenceCase, toEditorialTitleCase } from './zineLogic';
import {
  buildArchivalPrintPagesPlan,
  extractRawDebrisAndDirectives,
  formatArchivalPageFooter,
  sanitizeEditorialCopy,
  shouldRenderCelestialModule,
} from './zineReaderHelpers';
import { resolveEditorialPresentationTokens } from './editorialPresentation';
import {
  canvasToPngBlob,
  ExportFormatMode,
  ExportOrientation,
  ExportPaperSize,
  ExportVisualTheme,
  loadCorsSafeImage,
  resolveExportDimensions,
} from './pngExportEngine';
import {
  compileEditionContextColophon,
  stripPrivateColophonForPublicAperture,
} from './intellectualLineage';
import { buildEditionShareProvenanceLine } from './editorialShareCard';

export type EmbedAspectPreset = '4:3' | '16:9' | '9:16' | '3:4';
export type EmbedThemeMode = 'light' | 'dark';
export type EmbedFormatKind = 'iframe' | 'html-card' | 'markdown';

export interface ImageRichEmbedOptions {
  origin?: string;
  aspect?: EmbedAspectPreset;
  theme?: EmbedThemeMode;
  plateIndex?: number;
  includeAllPlates?: boolean;
  responsive?: boolean;
}

export interface ImageRichEmbedPackage {
  embedUrl: string;
  iframeHtml: string;
  staticHtmlWithImages: string;
  markdownImageCard: string;
  previewPlates: PublicationPlateItem[];
  aspect: EmbedAspectPreset;
  theme: EmbedThemeMode;
}

export function escapeExportHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeExportSlug(value: string): string {
  return (
    String(value || 'mimi-edition')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'mimi-edition'
  );
}

/**
 * Resolves the canonical plate list from a PublicationEditionManifest or ZineMetadata,
 * preserving attached plate images (`imageUrl`, `originalMediaUrl`, `coverImageUrl`, `screenwritePlate.imageUrl`).
 */
export function resolveExportPlatesWithImages(
  manifest: PublicationEditionManifest,
  zine?: ZineMetadata | null
): PublicationPlateItem[] {
  const safeContent = zine?.content
    ? sanitizeZineProvenanceAndCitations(zine.content)
    : null;
  const fallbackCover =
    zine?.coverImageUrl ||
    safeContent?.coverMediaUrl ||
    manifest.coverMediaUrl ||
    safeContent?.pages?.[0]?.originalMediaUrl ||
    null;

  const isSvgPlaceholder = (u?: string | null) =>
    typeof u === 'string' && u.trim().startsWith('data:image/svg+xml');

  const basePlates = (manifest.plates || []).map((plate, index) => {
    let resolvedImage = plate.imageUrl || null;
    if ((!resolvedImage || isSvgPlaceholder(resolvedImage)) && index === 0 && fallbackCover) {
      resolvedImage = fallbackCover;
    }
    if (
      (!resolvedImage || isSvgPlaceholder(resolvedImage)) &&
      plate.plateCode?.includes('SCREENWRITE') &&
      safeContent?.screenwritePlate?.imageUrl
    ) {
      resolvedImage = safeContent.screenwritePlate.imageUrl;
    }
    if ((!resolvedImage || isSvgPlaceholder(resolvedImage)) && safeContent?.pages) {
      const matchedPage = safeContent.pages.find(
        (pg, pIdx) =>
          (pg.headline && pg.headline === plate.headline) ||
          plate.plateCode?.includes(`ACT 0${pIdx + 1}`) ||
          plate.plateCode?.includes(`ACT ${pIdx + 1}`)
      );
      const matchedUrl = matchedPage?.originalMediaUrl || (matchedPage as any)?.imageUrl;
      if (matchedUrl && (!isSvgPlaceholder(matchedUrl) || !resolvedImage)) {
        resolvedImage = matchedUrl;
      }
    }
    return {
      ...plate,
      imageUrl: resolvedImage,
    };
  });

  return basePlates;
}

/**
 * Generates an A4 Archival Monograph HTML document formatted after the
 * Mimi Zine Packet archival specification:
 * - @page A4 portrait with 18mm margins and clean break-after: page rules
 * - Zero diagonal watermark overlays; clean single-line 8pt monospace footer on every page:
 *   `MIMI::YOU // @HANDLE | ISSUE_ID | mimi.you/z/{id} — PAGE XX OF YY`
 * - Static block headers with margin-bottom: 24px (zero position: absolute collisions)
 * - Full 12–16 page archival pagination (Cover, Oracular/Mirror, optional Celestial/Biosemiotic,
 *   paired Full-Bleed Visual Plate + Dedicated Commentary pages, Semiotic Index,
 *   Vertical Triplicate Slip + Production Spec, Raw Debris, Centered Provocation)
 */
export function buildA4ArchivalMonographHtml(
  manifest: PublicationEditionManifest,
  zine?: ZineMetadata | null,
  options?: {
    singlePlateIndex?: number;
    paperSize?: ExportPaperSize;
    orientation?: ExportOrientation;
    watermark?: boolean;
  }
): string {
  const printPaperSize: ExportPaperSize = options?.paperSize === 'letter' ? 'letter' : 'a4';
  const printOrientation: ExportOrientation =
    options?.orientation === 'landscape' ? 'landscape' : 'portrait';
  const includeProtectedImprint = Boolean(options?.watermark);
  const printPageSizeCss = `${printPaperSize === 'letter' ? 'letter' : 'A4'} ${printOrientation}`;
  const printSheetMaxWidth = printOrientation === 'landscape' ? '1020px' : '760px';
  const safeContent = zine?.content
    ? sanitizeZineProvenanceAndCitations(zine.content)
    : undefined;
  const intel = manifest.researchIntelligence || safeContent?.researchIntelligence;
  const docSources = (intel?.sources || []).filter(isDocumentarySupportingSource);
  const allPlates = resolveExportPlatesWithImages(manifest, zine);
  const presentationTokens = resolveEditorialPresentationTokens(
    manifest.editorialPresentation ||
      zine?.editorialPresentation ||
      safeContent?.editorialPresentation
  );
  const printBodyFont = presentationTokens.fonts.body;
  const printHeadingFont = presentationTokens.fonts.heading;
  const printLineHeight = presentationTokens.spacing.printLineHeight;
  const printTitleAlign = presentationTokens.isCenteredMasthead ? 'center' : 'left';

  const isSinglePlateMode = typeof options?.singlePlateIndex === 'number';
  const selectedPlates =
    isSinglePlateMode && allPlates[options!.singlePlateIndex!]
      ? [allPlates[options!.singlePlateIndex!]]
      : allPlates;

  const titleText = toEditorialTitleCase(
    sanitizeEditorialCopy(manifest.title || zine?.title || 'Untitled Monograph')
  );
  const titleEsc = escapeExportHtml(titleText);
  const provenanceCode = escapeExportHtml(
    (manifest.provenanceCode || safeContent?.tombstone?.accession_note || 'NM-001').toUpperCase()
  );
  const issueIdRaw =
    manifest.provenanceCode ||
    safeContent?.tombstone?.accession_note ||
    `ISSUE_${(manifest.editionId || zine?.id || '001').slice(-6).toUpperCase()}`;
  const handleRaw = zine?.userHandle || manifest.authorHandle || 'curator';
  const canonicalSlug = manifest.slug || manifest.zineId || manifest.editionId || 'edition';
  const shortUrl = `mimi.you/z/${canonicalSlug}`;
  const issuedDate = new Date(
    zine?.timestamp || manifest.publishedAt || Date.now()
  ).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const actPlates = isSinglePlateMode
    ? selectedPlates
    : allPlates.filter((plate) => {
        const code = (plate.plateCode || '').toUpperCase();
        return (
          !code.includes('// COVER') &&
          !code.includes('// SCREENWRITE') &&
          !code.includes('// SEMIOTICS') &&
          !code.includes('// CELESTIAL') &&
          !code.includes('// BIOSEMIOTICS') &&
          !code.includes('// CONCLUSION')
        );
      });

  const platesToRender = isSinglePlateMode
    ? selectedPlates
    : actPlates.length > 0
    ? actPlates
    : selectedPlates;

  const thesisText = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(
      safeContent?.expanded_reflection ||
        manifest.abstract ||
        manifest.description ||
        selectedPlates[0]?.bodyCopy ||
        ''
    )
  );
  const oracularText = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(
      safeContent?.oracular_mirror ||
        manifest.conceptualThesis ||
        manifest.subtitle ||
        ''
    )
  );
  const coverImage =
    zine?.coverImageUrl ||
    safeContent?.coverMediaUrl ||
    manifest.coverMediaUrl ||
    selectedPlates.find((p) => Boolean(p.imageUrl))?.imageUrl ||
    null;

  const celestial = safeContent?.celestialCalibration;
  const showCelestial = shouldRenderCelestialModule(celestial, { forPublication: true });
  const biosemiotics = safeContent?.biosemioticsPlate;
  const mirrorSpecimen = safeContent?.mirrorSpecimenPlate;
  const semiotic = safeContent?.semioticTouchpoints;
  const screenwrite = safeContent?.screenwritePlate;
  const conclusionPlate = safeContent?.conclusionPlate;
  const structuralConclusion = sanitizeEditorialCopy(safeContent?.structuralConclusion || '');
  const referenceLedger = (safeContent?.referenceLedger || []).filter(
    (ref: any) =>
      ref &&
      ref.approvedForPublic !== false &&
      ref.isPrivate !== true &&
      ref.visibility !== 'private'
  );
  const resolvedPublicColophon = (() => {
    if (manifest.contextColophon) {
      return stripPrivateColophonForPublicAperture(manifest.contextColophon);
    }
    const fallbackZine: ZineMetadata =
      zine ||
      ({
        id: manifest.editionId || 'edition_001',
        title: manifest.title || 'Untitled Monograph',
        slug: manifest.slug,
        revisionNumber: 1,
        visibility: 'public',
        isPublic: true,
        content: {
          title: manifest.title || 'Untitled Monograph',
          pages: selectedPlates.map((p) => ({
            headline: p.headline,
            subhead: p.subhead,
            bodyCopy: p.bodyCopy,
            originalMediaUrl: p.imageUrl,
          })),
          referenceLedger: referenceLedger as any,
        },
      } as unknown as ZineMetadata);
    return stripPrivateColophonForPublicAperture(
      compileEditionContextColophon({
        zine: fallbackZine,
        visibility: fallbackZine.visibility || 'public',
      })
    );
  })();
  const provocation = sanitizeEditorialCopy(
    safeContent?.provocation ||
      conclusionPlate?.finalEditorialObservation ||
      'Carry the discipline of quiet observation forward.'
  );

  const debrisPayload = zine
    ? extractRawDebrisAndDirectives(zine)
    : {
        rawInput: sanitizeEditorialCopy(
          safeContent?.seedPrompt || manifest.abstract || manifest.title || ''
        ),
        rawLogId: 'RAW_INPUT_LOG_0001',
        directives: [
          { key: 'REGISTER', value: (manifest.tone || 'EDITORIAL').toUpperCase() },
          { key: 'DEPTH', value: 'NORMAL' },
        ],
        provenanceNote: null,
      };

  const footerMeta = {
    handle: handleRaw,
    issueId: issueIdRaw,
    shortUrl,
  };

  const renderArchivalFooter = (pageNumber: number, totalPages: number) => {
    const footerLine = formatArchivalPageFooter(footerMeta, pageNumber, totalPages);
    return `
      <footer class="a4-footer" data-archival-footer="true">
        <span class="a4-footer-line">${escapeExportHtml(footerLine)}</span>
      </footer>`;
  };

  // Single-plate isolated print mode
  let pagesMarkup = '';
  if (isSinglePlateMode) {
    const plate = platesToRender[0];
    const displayNum = (options?.singlePlateIndex ?? 0) + 1;
    const plateNumStr = String(displayNum).padStart(2, '0');
    const totalStr = String(allPlates.length || 1).padStart(2, '0');
    const plateHeadline = escapeExportHtml(
      toEditorialTitleCase(sanitizeEditorialCopy(plate?.headline || `Untitled Plate ${plateNumStr}`))
    );
    const plateBody = escapeExportHtml(
      normalizeEditorialSentenceCase(sanitizeEditorialCopy(plate?.bodyCopy || ''))
    );
    const plateSubhead = escapeExportHtml(
      sanitizeEditorialCopy(plate?.subhead || plate?.plateCode || `PLATE_${plateNumStr}`)
    );

    pagesMarkup = `
    <section class="a4-sheet a4-plate-sheet">
      <header class="a4-static-header">
        <div class="a4-plate-tag-row">
          <span class="a4-plate-code">${escapeExportHtml(
            plate?.plateCode || `PLATE_${plateNumStr}`
          )} // ${plateNumStr} OF ${totalStr}</span>
          <span class="a4-plate-sub">${plateSubhead}</span>
        </div>
        <h2 class="a4-plate-headline">${plateHeadline}</h2>
      </header>
      ${
        plate?.imageUrl
          ? `<figure class="a4-plate-figure">
              <img src="${escapeExportHtml(plate.imageUrl)}" alt="${plateHeadline}" />
            </figure>`
          : ''
      }
      <div class="a4-plate-commentary">
        <p>${plateBody}</p>
      </div>
      ${renderArchivalFooter(1, 1)}
    </section>`;
  } else {
    const planPlates = platesToRender.map((p) => ({
      plateCode: p.plateCode,
      headline: sanitizeEditorialCopy(p.headline),
      subhead: sanitizeEditorialCopy(p.subhead),
      bodyCopy: sanitizeEditorialCopy(p.bodyCopy),
      imageUrl: p.imageUrl || undefined,
    }));
    const pagePlan = buildArchivalPrintPagesPlan(manifest, zine, planPlates);
    const totalLogicalPages = pagePlan.length;

    pagesMarkup = pagePlan
      .map((spec) => {
        if (spec.kind === 'cover_manifest') {
          return `
    <section class="a4-sheet a4-cover-sheet" data-page-kind="cover_manifest">
      <header class="a4-static-header">
        <div class="a4-eyebrow-row">
          <span>${provenanceCode}</span>
          <span class="a4-eyebrow-rule"></span>
          <span>${escapeExportHtml((manifest.tone || zine?.tone || 'EDITORIAL').toUpperCase())} &middot; ${escapeExportHtml(issuedDate.toUpperCase())}</span>
        </div>
        <h1 class="a4-display-title">${titleEsc}</h1>
        ${
          manifest.subtitle || safeContent?.archetype_identity
            ? `<div class="a4-cover-subline">${escapeExportHtml(
                sanitizeEditorialCopy(safeContent?.archetype_identity || manifest.subtitle || '')
              )}</div>`
            : ''
        }
      </header>

      ${
        oracularText
          ? `<blockquote class="a4-cover-pullquote">&ldquo;${escapeExportHtml(oracularText)}&rdquo;</blockquote>`
          : ''
      }

      ${
        coverImage
          ? `<figure class="a4-cover-frame">
              <img src="${escapeExportHtml(coverImage)}" alt="${titleEsc}" />
            </figure>`
          : ''
      }

      ${
        thesisText
          ? `<div class="a4-strategic-box">
              <div class="a4-kicker-emerald">
                <span class="a4-dot"></span>
                <span>THE REFRACTION // EDITORIAL SYNTHESIS</span>
              </div>
              <p class="a4-italic-lead">${escapeExportHtml(thesisText)}</p>
            </div>`
          : ''
      }

      <div class="a4-tombstone-grid">
        <div>
          <span class="a4-tombstone-label">MATERIALS</span>
          <span class="a4-tombstone-val">${escapeExportHtml(
            safeContent?.tombstone?.materials || 'Archival matte stock, silver-halide grain'
          )}</span>
        </div>
        <div>
          <span class="a4-tombstone-label">TEMPORAL</span>
          <span class="a4-tombstone-val">${escapeExportHtml(
            safeContent?.tombstone?.temporal_range || issuedDate
          )}</span>
        </div>
        <div>
          <span class="a4-tombstone-label">CURATED BY</span>
          <span class="a4-tombstone-val">@${escapeExportHtml(handleRaw.replace(/^@+/, ''))} &middot; ${provenanceCode}</span>
        </div>
      </div>

      ${renderArchivalFooter(spec.pageNumber, totalLogicalPages)}
    </section>`;
        }

        if (spec.kind === 'oracular_mirror') {
          return `
    <section class="a4-sheet" data-page-kind="oracular_mirror">
      <header class="a4-static-header">
        <div class="a4-kicker-emerald">PAGE ${String(spec.pageNumber).padStart(2, '0')} // ORACULAR JUDGMENT &amp; POETIC INTERPRETATION</div>
        <h2 class="a4-section-title">Oracular Judgment &amp; Mirror Synthesis</h2>
      </header>

      <div class="a4-card-soft">
        <div class="a4-kicker-dark">PRIMARY THESIS VERDICT</div>
        <div class="a4-card-elevated" style="margin-top: 12px;">
          <p class="a4-verdict-quote">&ldquo;${escapeExportHtml(
            oracularText || thesisText || titleText
          )}&rdquo;</p>
        </div>
      </div>

      ${
        thesisText
          ? `<div class="a4-editorial-essay">
              <div class="a4-phase-label">POETIC INTERPRETATION</div>
              <p class="a4-body-prose">${escapeExportHtml(thesisText)}</p>
            </div>`
          : ''
      }

      ${
        mirrorSpecimen
          ? `<div class="a4-card-soft">
              <div class="a4-kicker-emerald">MIRROR / REFLECTION SYNTHESIS</div>
              <div class="a4-card-elevated" style="margin-top: 10px;">
                <h3 class="a4-section-heading">${escapeExportHtml(
                  toEditorialTitleCase(
                    sanitizeEditorialCopy(mirrorSpecimen.motifTitle || mirrorSpecimen.title || 'Reflective Study')
                  )
                )}</h3>
                <p class="a4-oracle-body">&ldquo;${escapeExportHtml(
                  normalizeEditorialSentenceCase(
                    sanitizeEditorialCopy(mirrorSpecimen.reflectiveInterpretation || '')
                  )
                )}&rdquo;</p>
              </div>
            </div>`
          : conclusionPlate?.centralQuestionRevisited
          ? `<div class="a4-card-soft">
              <div class="a4-kicker-emerald">MIRROR / REFLECTION SYNTHESIS</div>
              <div class="a4-card-elevated" style="margin-top: 10px;">
                <p class="a4-oracle-body">${escapeExportHtml(
                  normalizeEditorialSentenceCase(
                    sanitizeEditorialCopy(conclusionPlate.centralQuestionRevisited)
                  )
                )}</p>
              </div>
            </div>`
          : ''
      }

      ${renderArchivalFooter(spec.pageNumber, totalLogicalPages)}
    </section>`;
        }

        if (spec.kind === 'celestial_biosemiotic') {
          return `
    <section class="a4-sheet" data-page-kind="celestial_biosemiotic">
      <header class="a4-static-header">
        <div class="a4-kicker-emerald">PAGE ${String(spec.pageNumber).padStart(2, '0')} // INTELLIGENCE CORRESPONDENCE</div>
        <h2 class="a4-section-title">${escapeExportHtml(spec.title)}</h2>
      </header>

      ${
        showCelestial && celestial
          ? `<div class="a4-celestial-card">
              <div class="a4-celestial-head">
                <span class="a4-kicker-crimson">&#9734; CELESTIAL CALIBRATION</span>
                <span class="a4-celestial-badge">${escapeExportHtml(
                  [celestial.sunSign, celestial.moonSign, celestial.risingSign]
                    .filter(Boolean)
                    .join(' / ')
                )}</span>
              </div>
              ${
                celestial.calculatedDataSummary
                  ? `<div class="a4-celestial-sub">${escapeExportHtml(
                      sanitizeEditorialCopy(celestial.calculatedDataSummary)
                    )}</div>`
                  : ''
              }
              <p class="a4-celestial-copy">&ldquo;${escapeExportHtml(
                normalizeEditorialSentenceCase(
                  sanitizeEditorialCopy(
                    celestial.scryThemeCrossover || celestial.temperamentSummary || ''
                  )
                )
              )}&rdquo;</p>
              ${
                celestial.dominantElement || celestial.materialAffinity?.length
                  ? `<div class="a4-audit-row">ELEMENT: ${escapeExportHtml(
                      celestial.dominantElement || 'BALANCED'
                    )}${
                      celestial.materialAffinity?.length
                        ? ` &middot; AFFINITY: ${escapeExportHtml(celestial.materialAffinity.join(', '))}`
                        : ''
                    }</div>`
                  : ''
              }
            </div>`
          : ''
      }

      ${
        biosemiotics
          ? `<div class="a4-card-soft">
              <div class="a4-kicker-emerald">BIOSEMIOTIC &amp; SENSORY CORRESPONDENCE</div>
              <div class="a4-card-elevated" style="margin-top: 12px;">
                <h3 class="a4-section-heading">${escapeExportHtml(
                  sanitizeEditorialCopy(
                    biosemiotics.organismAnalogy ||
                      biosemiotics.concept ||
                      biosemiotics.title ||
                      'Biosemiotic Sign Translation'
                  )
                )}</h3>
                ${
                  biosemiotics.morphologicalPrinciple
                    ? `<div class="a4-phase-label">MORPHOLOGY: ${escapeExportHtml(
                        sanitizeEditorialCopy(biosemiotics.morphologicalPrinciple)
                      )}</div>`
                    : ''
                }
                <p class="a4-oracle-body">${escapeExportHtml(
                  sanitizeEditorialCopy(
                    [
                      biosemiotics.signClassification,
                      biosemiotics.biologicalDefinition,
                      biosemiotics.editorialTranslation || biosemiotics.creativeApplication,
                    ]
                      .filter(Boolean)
                      .join(' — ')
                  )
                )}</p>
              </div>
            </div>`
          : ''
      }

      ${renderArchivalFooter(spec.pageNumber, totalLogicalPages)}
    </section>`;
        }

        if (spec.kind === 'visual_plate') {
          const pIdx = spec.plateIndex ?? 0;
          const plate = platesToRender[pIdx];
          const plateNumStr = String(pIdx + 1).padStart(2, '0');
          const totalPlateStr = String(platesToRender.length).padStart(2, '0');
          const plateHeadline = escapeExportHtml(
            toEditorialTitleCase(sanitizeEditorialCopy(plate?.headline || `Plate ${plateNumStr}`))
          );
          const plateSubhead = escapeExportHtml(
            sanitizeEditorialCopy(plate?.subhead || plate?.plateCode || `PLATE_${plateNumStr}`)
          );

          return `
    <section class="a4-sheet a4-visual-plate-sheet" data-page-kind="visual_plate">
      <header class="a4-static-header">
        <div class="a4-plate-tag-row">
          <span class="a4-plate-code">PLATE_${plateNumStr} // VISUAL SPECIMEN (${plateNumStr} OF ${totalPlateStr})</span>
          <span class="a4-plate-sub">${plateSubhead}</span>
        </div>
      </header>

      <div class="a4-fullbleed-stage">
        ${
          plate?.imageUrl
            ? `<figure class="a4-fullbleed-figure">
                <img src="${escapeExportHtml(plate.imageUrl)}" alt="${plateHeadline}" />
                <figcaption class="a4-plate-caption">FIG. ${plateNumStr} &mdash; ${plateHeadline}</figcaption>
              </figure>`
            : `<div class="a4-plate-placeholder">
                <span class="a4-plate-code">PLATE_${plateNumStr}</span>
                <p class="a4-plate-headline">${plateHeadline}</p>
              </div>`
        }
      </div>

      ${renderArchivalFooter(spec.pageNumber, totalLogicalPages)}
    </section>`;
        }

        if (spec.kind === 'plate_commentary') {
          const pIdx = spec.plateIndex ?? 0;
          const plate = platesToRender[pIdx];
          const plateNumStr = String(pIdx + 1).padStart(2, '0');
          const totalPlateStr = String(platesToRender.length).padStart(2, '0');
          const plateHeadline = escapeExportHtml(
            toEditorialTitleCase(sanitizeEditorialCopy(plate?.headline || `Plate ${plateNumStr}`))
          );
          const plateSubhead = escapeExportHtml(
            sanitizeEditorialCopy(plate?.subhead || plate?.plateCode || `PLATE_${plateNumStr}`)
          );
          const plateBody = escapeExportHtml(
            normalizeEditorialSentenceCase(sanitizeEditorialCopy(plate?.bodyCopy || ''))
          );

          return `
    <section class="a4-sheet a4-commentary-sheet" data-page-kind="plate_commentary">
      <header class="a4-static-header">
        <div class="a4-plate-tag-row">
          <span class="a4-plate-code">PLATE_${plateNumStr} // EDITORIAL COMMENTARY (${plateNumStr} OF ${totalPlateStr})</span>
          <span class="a4-plate-sub">${plateSubhead}</span>
        </div>
        <h2 class="a4-plate-headline">${plateHeadline}</h2>
      </header>

      <div class="a4-plate-commentary a4-commentary-expanded">
        <p>${plateBody}</p>
      </div>

      ${renderArchivalFooter(spec.pageNumber, totalLogicalPages)}
    </section>`;
        }

        if (spec.kind === 'semiotic_touchpoints') {
          const items: Array<{ num: string; label: string; title: string; detail: string }> = [];
          if (semiotic?.object) {
            items.push({
              num: '01',
              label: 'OBJECT OF INTEREST',
              title: sanitizeEditorialCopy(semiotic.object.title || 'Archival Object'),
              detail: sanitizeEditorialCopy(semiotic.object.description || ''),
            });
          }
          if (semiotic?.lexicon) {
            items.push({
              num: '02',
              label: `LEXICON (${semiotic.lexicon.partOfSpeech || 'TERM'})`,
              title: sanitizeEditorialCopy(semiotic.lexicon.term || 'Key Term'),
              detail: sanitizeEditorialCopy(semiotic.lexicon.definition || ''),
            });
          }
          if (semiotic?.inquiry) {
            items.push({
              num: '03',
              label: 'RELATIVE INQUIRY',
              title: sanitizeEditorialCopy(semiotic.inquiry.fieldOrTopic || 'Research Thread'),
              detail: sanitizeEditorialCopy(semiotic.inquiry.guidingQuestion || ''),
            });
          }
          const discoveries = conclusionPlate?.keyDiscoveries || [];
          discoveries.forEach((disc, i) => {
            items.push({
              num: String(items.length + 1).padStart(2, '0'),
              label: `SEMIOTIC SIGNAL 0${i + 1}`,
              title: `Observation ${i + 1}`,
              detail: sanitizeEditorialCopy(disc),
            });
          });
          if (items.length === 0) {
            items.push({
              num: '01',
              label: 'CORE THESIS',
              title: titleText,
              detail: thesisText || oracularText,
            });
          }

          return `
    <section class="a4-sheet" data-page-kind="semiotic_touchpoints">
      <header class="a4-static-header">
        <div class="a4-kicker-emerald">PAGE ${String(spec.pageNumber).padStart(2, '0')} // FULL INDEX</div>
        <h2 class="a4-section-title">Refined Semiotic Touchpoints</h2>
      </header>

      <div class="a4-semiotic-card">
        <ol class="a4-touchpoint-list">
          ${items
            .map(
              (item) => `
          <li class="a4-touchpoint-item">
            <span class="a4-num">${item.num}</span>
            <div class="a4-touchpoint-body">
              <div class="a4-phase-label">${escapeExportHtml(item.label)}</div>
              <strong class="a4-touchpoint-title">${escapeExportHtml(item.title)}</strong>
              ${
                item.detail
                  ? `<p class="a4-touchpoint-copy">${escapeExportHtml(item.detail)}</p>`
                  : ''
              }
            </div>
          </li>`
            )
            .join('')}
        </ol>
      </div>

      ${renderArchivalFooter(spec.pageNumber, totalLogicalPages)}
    </section>`;
        }

        if (spec.kind === 'triplicate_and_spec') {
          const phases = [
            {
              code: 'PHASE_01 // INCITING DEBRIS',
              detail:
                sanitizeEditorialCopy(screenwrite?.sceneHeading) ||
                sanitizeEditorialCopy(debrisPayload.rawInput).slice(0, 180) ||
                'Initial sensory impulse captured.',
            },
            {
              code: 'PHASE_02 // STRUCTURAL PIVOT',
              detail:
                sanitizeEditorialCopy(screenwrite?.action) ||
                sanitizeEditorialCopy(thesisText).slice(0, 200) ||
                'Reframing visual tension into archival cadence.',
            },
            {
              code: 'PHASE_03 // ATMOSPHERE & CONTINUITY',
              detail:
                sanitizeEditorialCopy(screenwrite?.sensoryAtmosphere) ||
                `${platesToRender.length} archival plates sequenced with editorial restraint.`,
            },
            {
              code: 'FINISHED_FORM // ARCHIVAL MONOGRAPH',
              detail: `${titleText} — ${platesToRender.length} plates compiled for print and digital circulation.`,
            },
          ];

          return `
    <section class="a4-sheet" data-page-kind="triplicate_and_spec">
      <header class="a4-static-header">
        <div class="a4-kicker-emerald">PAGE ${String(spec.pageNumber).padStart(2, '0')} // CARRY FORWARD &amp; PRODUCTION SPEC</div>
        <h2 class="a4-section-title">Triplicate Slip &amp; Production Spec</h2>
      </header>

      <div class="a4-triplicate-stack">
        <div class="a4-slip a4-slip-yellow">
          <div class="a4-slip-kicker">01 // OBJECT OF INTEREST &mdash; THE EDIT / WARDROBE</div>
          <div class="a4-slip-title">${escapeExportHtml(
            sanitizeEditorialCopy(semiotic?.object?.title || 'Curated Archive Specimen')
          )}</div>
          <p class="a4-slip-copy">${escapeExportHtml(
            sanitizeEditorialCopy(
              semiotic?.object?.description ||
                semiotic?.object?.provenanceOrPrice ||
                'Material anchor carried forward into The Edit & Wardrobe.'
            )
          )}</p>
        </div>

        <div class="a4-slip a4-slip-pink">
          <div class="a4-slip-kicker">02 // LEXICON ADDITION</div>
          <div class="a4-slip-title">${escapeExportHtml(
            sanitizeEditorialCopy(semiotic?.lexicon?.term || 'Editorial Concept')
          )}</div>
          <p class="a4-slip-copy">${escapeExportHtml(
            sanitizeEditorialCopy(
              semiotic?.lexicon?.definition ||
                'Key conceptual term archived for ongoing lexicon cross-reference.'
            )
          )}</p>
        </div>

        <div class="a4-slip a4-slip-white">
          <div class="a4-slip-kicker">03 // RELATIVE INQUIRY</div>
          <div class="a4-slip-title">${escapeExportHtml(
            sanitizeEditorialCopy(semiotic?.inquiry?.fieldOrTopic || 'Scry Research Vector')
          )}</div>
          <p class="a4-slip-copy">${escapeExportHtml(
            sanitizeEditorialCopy(
              semiotic?.inquiry?.guidingQuestion ||
                'Core research thread queued for exploration in Scry.'
            )
          )}</p>
        </div>
      </div>

      <div class="a4-production-spec">
        <div class="a4-kicker-dark" style="margin-bottom: 12px;">PRODUCTION SPEC // PHASE_01 &mdash; FINISHED_FORM</div>
        <div class="a4-phase-stack">
          ${phases
            .map(
              (ph) => `
          <div class="a4-phase-block">
            <div class="a4-phase-label">${escapeExportHtml(ph.code)}</div>
            <p class="a4-phase-copy">${escapeExportHtml(ph.detail)}</p>
          </div>`
            )
            .join('')}
        </div>
      </div>

      ${renderArchivalFooter(spec.pageNumber, totalLogicalPages)}
    </section>`;
        }

        if (spec.kind === 'raw_debris') {
          return `
    <section class="a4-sheet" data-page-kind="raw_debris">
      <header class="a4-static-header">
        <div class="a4-kicker-emerald">PAGE ${String(spec.pageNumber).padStart(2, '0')} // SOURCE TRANSCRIPT &amp; DIRECTIVES</div>
        <h2 class="a4-section-title">(( )) RAW DEBRIS (THE IMPULSE)</h2>
      </header>

      <div class="a4-debris-card">
        <div class="a4-debris-kicker">RAW DEBRIS // USER INPUT &middot; ${escapeExportHtml(debrisPayload.rawLogId)}</div>
        <blockquote class="a4-debris-text">&ldquo;${escapeExportHtml(
          debrisPayload.rawInput
        )}&rdquo;</blockquote>
      </div>

      <div class="a4-directives-panel">
        <div class="a4-phase-label">EDITORIAL DIRECTIVES</div>
        <div class="a4-directive-badges">
          ${debrisPayload.directives
            .map(
              (d) =>
                `<span class="a4-directive-badge"><strong>${escapeExportHtml(d.key)}:</strong> ${escapeExportHtml(
                  d.value
                )}</span>`
            )
            .join('')}
        </div>
      </div>

      ${
        docSources.length > 0 || referenceLedger.length > 0 || debrisPayload.provenanceNote
          ? `<div class="a4-ledger-box">
              <div class="a4-phase-label">CONSOLIDATED COLOPHON &amp; PROVENANCE</div>
              ${
                debrisPayload.provenanceNote
                  ? `<p class="a4-ledger-note">${escapeExportHtml(debrisPayload.provenanceNote)}</p>`
                  : ''
              }
              ${
                docSources.length > 0
                  ? `<ul class="a4-ledger-list">${docSources
                      .slice(0, 6)
                      .map(
                        (s) =>
                          `<li>[${escapeExportHtml(s.sourceId)}] ${escapeExportHtml(s.title)}${
                            s.uri ? ` (${escapeExportHtml(s.uri)})` : ''
                          }</li>`
                      )
                      .join('')}</ul>`
                  : referenceLedger.length > 0
                  ? `<ul class="a4-ledger-list">${referenceLedger
                      .slice(0, 6)
                      .map(
                        (r) =>
                          `<li>[${escapeExportHtml(r.domain || 'REF')}] ${escapeExportHtml(r.title)}${
                            r.uri ? ` (${escapeExportHtml(r.uri)})` : ''
                          }</li>`
                      )
                      .join('')}</ul>`
                  : ''
              }
            </div>`
          : ''
      }

      ${renderArchivalFooter(spec.pageNumber, totalLogicalPages)}
    </section>`;
        }

        if (spec.kind === 'provocation') {
          return `
    <section class="a4-sheet a4-provocation-sheet" data-page-kind="provocation">
      <div class="a4-provocation-center">
        <div class="a4-kicker-emerald" style="justify-content: center;">&#10022; MIMI&rsquo;S PROVOCATION</div>
        <blockquote class="a4-provocation-quote">&ldquo;${escapeExportHtml(
          normalizeEditorialSentenceCase(provocation)
        )}&rdquo;</blockquote>
        ${
          structuralConclusion
            ? `<p class="a4-closing-conclusion">${escapeExportHtml(
                normalizeEditorialSentenceCase(structuralConclusion)
              )}</p>`
            : ''
        }
        <div class="a4-colophon-imprint">
          MIMI::YOU ARCHIVAL PRESS &middot; ${titleEsc} &middot; ${provenanceCode}${
            includeProtectedImprint ? ' &middot; PROTECTED ARCHIVAL IMPRINT' : ''
          }
        </div>
      </div>

      ${renderArchivalFooter(spec.pageNumber, totalLogicalPages)}
    </section>`;
        }

        // Final Page: Public Context Colophon (Public Aperture Safe)
        const pub = resolvedPublicColophon.publicLayer;
        const pubRefs = (pub.approvedReferences || []).slice(0, 8);
        return `
    <section class="a4-sheet a4-colophon-sheet" data-page-kind="context_colophon">
      <header class="a4-static-header a4-colophon-header">
        <div class="a4-kicker-emerald">EDITION / COLOPHON &middot; PUBLIC APERTURE PROVENANCE</div>
        <h2 class="a4-colophon-title">${escapeExportHtml(
          toEditorialTitleCase(sanitizeEditorialCopy(pub.editionTitle || manifest.title || 'Untitled Monograph'))
        )}</h2>
        <div class="a4-colophon-meta-row">
          <span>${escapeExportHtml(pub.editionLabel)}</span>
          <span>&middot;</span>
          <span>${escapeExportHtml(pub.editionLineage)}</span>
          ${
            pub.publicationIdentity
              ? `<span>&middot;</span><span>${escapeExportHtml(pub.publicationIdentity)}</span>`
              : ''
          }
        </div>
      </header>

      <div class="a4-colophon-account-card">
        <div class="a4-colophon-subkicker">PUBLIC-FACING ACCOUNT</div>
        <p class="a4-colophon-account-text">${escapeExportHtml(pub.publicAccount)}</p>
        ${
          pub.disclosedInquiryTitle
            ? `<div class="a4-colophon-inquiry-line">VALIDATED INQUIRY // ${escapeExportHtml(
                pub.disclosedInquiryTitle
              )}</div>`
            : ''
        }
      </div>

      <div class="a4-colophon-table-wrap">
        <div class="a4-colophon-subkicker">PRODUCTION PROVENANCE</div>
        <table class="a4-colophon-table">
          <thead>
            <tr>
              <th>RECORD</th>
              <th>CONTRIBUTION</th>
            </tr>
          </thead>
          <tbody>
            ${pub.productionRows
              .map(
                (row) => `
            <tr>
              <td class="a4-colophon-record-cell">${escapeExportHtml(row.record)}</td>
              <td class="a4-colophon-contrib-cell">${escapeExportHtml(row.contribution)}</td>
            </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>

      ${
        pubRefs.length > 0
          ? `<div class="a4-colophon-refs">
              <div class="a4-colophon-subkicker">APPROVED ARCHIVAL REFERENCES (${pubRefs.length})</div>
              <ul class="a4-colophon-ref-list">
                ${pubRefs
                  .map(
                    (ref, idx) => `
                <li>
                  <span class="a4-colophon-ref-idx">${String(idx + 1).padStart(2, '0')}</span>
                  <span class="a4-colophon-ref-title">${escapeExportHtml(ref.title)}</span>
                  ${
                    ref.attribution
                      ? `<span class="a4-colophon-ref-attr">&mdash; ${escapeExportHtml(
                          ref.attribution
                        )}</span>`
                      : ''
                  }
                </li>`
                  )
                  .join('')}
              </ul>
            </div>`
          : ''
      }

      <div class="a4-colophon-seal">
        <span>PUBLIC APERTURE VERIFIED &middot; PRIVATE WORKSPACE NOTES WITHHELD</span>
        <span>${provenanceCode}${includeProtectedImprint ? ' &middot; PROTECTED IMPRINT' : ''}</span>
      </div>

      ${renderArchivalFooter(spec.pageNumber, totalLogicalPages)}
    </section>`;
      })
      .join('\n');
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="mimi-archival-imprint" content="${includeProtectedImprint ? 'protected' : 'standard'}" />
  <title>${titleEsc} — Mimi::you A4 Archival Monograph</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,300;1,400;1,500;1,600&family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;1,9..144,400&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,500;0,8..60,600;1,8..60,400&family=Space+Mono:ital,wght@0,400;0,700;1,400&family=Syne:wght@500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: ${printPageSizeCss};
      margin: 18mm;
    }
    *, *::before, *::after {
      box-sizing: border-box;
      font-variant-ligatures: none;
      font-feature-settings: "liga" 0, "clig" 0, "dlig" 0;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #EFECE6;
      color: #141413;
      font-family: 'Source Serif 4', 'Cormorant Garamond', Georgia, serif;
      -webkit-font-smoothing: antialiased;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .a4-sheet {
      position: relative;
      width: 100%;
      max-width: ${printSheetMaxWidth};
      min-height: 1040px;
      margin: 28px auto;
      padding: 48px 54px 36px 54px;
      background: #FFFFFF;
      border: 1px solid #E5E0D8;
      box-shadow: 0 18px 42px rgba(20, 20, 19, 0.06);
      display: flex;
      flex-direction: column;
      gap: 22px;
      font-family: ${printBodyFont};
      line-height: ${printLineHeight};
      break-inside: avoid;
      page-break-inside: avoid;
      break-after: page;
      page-break-after: always;
    }
    .a4-sheet:last-of-type {
      break-after: auto;
      page-break-after: auto;
    }
    .a4-static-header {
      position: static;
      display: block;
      margin: 0 0 24px 0;
    }
    @media print {
      html, body {
        background: #FFFFFF !important;
      }
      button, nav, .no-print,
      [data-testid^="visualizer-edit-plate"],
      [data-testid="reader-floating-action-pill"] {
        display: none !important;
      }
      .a4-sheet {
        max-width: none;
        width: 100%;
        min-height: 256mm;
        margin: 0;
        padding: 0;
        border: none;
      }
    }
    .a4-eyebrow-row {
      display: flex;
      align-items: center;
      gap: 12px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #78746D;
      margin-bottom: 16px;
    }
    .a4-eyebrow-rule {
      flex: 1;
      height: 1px;
      background: #E5E0D8;
    }
    .a4-display-title {
      margin: 0;
      font-family: ${printHeadingFont};
      font-style: italic;
      font-weight: 400;
      font-size: 46px;
      line-height: 1.06;
      letter-spacing: -0.01em;
      text-transform: uppercase;
      text-align: ${printTitleAlign};
      color: #141413;
      overflow-wrap: break-word;
    }
    .a4-cover-subline {
      margin-top: 12px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 9.5px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #6E6A63;
      text-align: ${printTitleAlign};
    }
    .a4-cover-pullquote {
      margin: 0;
      padding: 14px 0 14px 20px;
      border-left: 2px solid #141413;
      font-style: italic;
      font-size: 20px;
      line-height: 1.5;
      color: #262523;
    }
    .a4-strategic-box {
      border-left: 3px solid #109E6C;
      background: #F6FAF8;
      padding: 18px 22px;
    }
    .a4-kicker-emerald {
      display: flex;
      align-items: center;
      gap: 8px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      font-weight: 600;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #0D7A53;
      margin-bottom: 10px;
    }
    .a4-kicker-crimson {
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      font-weight: 600;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #991B1B;
    }
    .a4-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      border: 1.5px solid #0D7A53;
      display: inline-block;
    }
    .a4-italic-lead {
      margin: 0;
      font-style: italic;
      font-size: 17px;
      line-height: 1.6;
      color: #262523;
    }
    .a4-cover-frame {
      margin: 0;
      width: 100%;
      padding: 12px;
      overflow: hidden;
      border: 1px solid #E5E0D8;
      background: #FAF8F5;
      break-inside: avoid;
    }
    .a4-cover-frame img {
      width: 100%;
      max-height: 360px;
      object-fit: cover;
      display: block;
    }
    .a4-tombstone-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
      padding-top: 14px;
      border-top: 1px solid #E5E0D8;
    }
    .a4-tombstone-label {
      display: block;
      font-family: 'JetBrains Mono', monospace;
      font-size: 8px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #78746D;
      margin-bottom: 4px;
    }
    .a4-tombstone-val {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 14px;
      color: #141413;
      overflow-wrap: anywhere;
    }
    .a4-card-soft {
      background: #FAF8F5;
      border: 1px solid #EAE6DF;
      padding: 24px 26px;
      break-inside: avoid;
    }
    .a4-card-elevated {
      background: #FFFFFF;
      border: 1px solid #EAE6DF;
      padding: 22px 24px;
    }
    .a4-verdict-quote {
      margin: 0;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 25px;
      line-height: 1.44;
      color: #141413;
    }
    .a4-editorial-essay {
      padding: 8px 0;
    }
    .a4-body-prose {
      margin: 0;
      max-width: 66ch;
      font-family: 'Source Serif 4', Georgia, serif;
      font-size: 15.5px;
      line-height: 1.78;
      color: #242321;
    }
    .a4-body-prose::first-letter {
      float: left;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 50px;
      line-height: 0.84;
      padding: 4px 10px 0 0;
      color: #141413;
    }
    .a4-section-heading {
      margin: 0 0 10px 0;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-weight: 400;
      font-size: 25px;
      color: #141413;
    }
    .a4-oracle-body {
      margin: 0;
      max-width: 66ch;
      font-family: 'Source Serif 4', Georgia, serif;
      font-style: italic;
      font-size: 15px;
      line-height: 1.7;
      color: #363431;
    }
    .a4-audit-row {
      margin-top: 14px;
      padding-top: 10px;
      border-top: 1px solid #EFECE6;
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #78746D;
    }
    .a4-celestial-card {
      border: 1px solid #E5D5D5;
      background: #FCF9F9;
      padding: 22px;
      break-inside: avoid;
    }
    .a4-celestial-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 10px;
    }
    .a4-celestial-badge {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #7F1D1D;
      background: #FEE2E2;
      padding: 3px 9px;
    }
    .a4-celestial-sub {
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #6E6A63;
      margin-bottom: 10px;
    }
    .a4-celestial-copy {
      margin: 0;
      font-style: italic;
      font-size: 16px;
      line-height: 1.6;
      color: #262523;
    }
    .a4-fullbleed-stage {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 12px 0;
    }
    .a4-fullbleed-figure {
      margin: 0;
      width: 100%;
      padding: 14px;
      background: #FAF8F5;
      border: 1px solid #E5E0D8;
      break-inside: avoid;
    }
    .a4-fullbleed-figure img {
      width: 100%;
      max-height: 740px;
      object-fit: cover;
      display: block;
      border: 1px solid #E5E0D8;
    }
    .a4-plate-caption {
      margin-top: 12px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #6E6A63;
      text-align: right;
    }
    .a4-plate-placeholder {
      width: 100%;
      min-height: 460px;
      border: 1px dashed #D8D3CA;
      background: #FAF8F5;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 36px;
      text-align: center;
    }
    .a4-plate-figure {
      margin: 0;
      width: 100%;
      padding: 10px;
      background: #FAF8F5;
      border: 1px solid #E5E0D8;
      break-inside: avoid;
    }
    .a4-plate-figure img {
      width: 100%;
      max-height: 420px;
      object-fit: cover;
      display: block;
    }
    .a4-plate-tag-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid #E5E0D8;
      padding-bottom: 10px;
      margin-bottom: 14px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
    }
    .a4-plate-code {
      color: #0D7A53;
      font-weight: 600;
    }
    .a4-plate-sub {
      color: #78746D;
    }
    .a4-plate-headline {
      margin: 0;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-weight: 400;
      font-size: 36px;
      line-height: 1.12;
      color: #141413;
      overflow-wrap: break-word;
    }
    .a4-plate-commentary {
      border-left: 2px solid #D8D3CA;
      padding-left: 22px;
    }
    .a4-commentary-expanded {
      padding-top: 8px;
      padding-bottom: 8px;
    }
    .a4-plate-commentary p {
      margin: 0;
      max-width: 64ch;
      font-family: 'Source Serif 4', Georgia, serif;
      font-size: 15.5px;
      line-height: 1.8;
      color: #242321;
    }
    .a4-commentary-expanded p::first-letter {
      float: left;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 48px;
      line-height: 0.84;
      padding: 4px 10px 0 0;
      color: #141413;
    }
    .a4-semiotic-card {
      border: 1px solid #E5E0D8;
      background: #FAF8F5;
      padding: 22px 24px;
    }
    .a4-touchpoint-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .a4-touchpoint-item {
      display: flex;
      align-items: flex-start;
      gap: 14px;
      padding-bottom: 14px;
      border-bottom: 1px solid #EAE6DF;
      break-inside: avoid;
    }
    .a4-touchpoint-item:last-child {
      padding-bottom: 0;
      border-bottom: none;
    }
    .a4-num {
      font-family: 'JetBrains Mono', monospace;
      font-size: 10px;
      font-weight: 600;
      color: #0D7A53;
      flex-shrink: 0;
      padding-top: 2px;
    }
    .a4-touchpoint-title {
      display: block;
      font-style: italic;
      font-weight: 500;
      font-size: 19px;
      color: #141413;
      margin-bottom: 4px;
    }
    .a4-touchpoint-copy {
      margin: 0;
      font-size: 15px;
      line-height: 1.58;
      color: #3A3835;
    }
    .a4-triplicate-stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .a4-slip {
      padding: 16px 20px;
      border: 1px solid #E5E0D8;
      break-inside: avoid;
    }
    .a4-slip-yellow {
      background: #FEF9E7;
      border-color: #E8D58E;
    }
    .a4-slip-pink {
      background: #FDF2F4;
      border-color: #EBC3CB;
    }
    .a4-slip-white {
      background: #FFFFFF;
      border-color: #D8D3CA;
    }
    .a4-slip-kicker {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      font-weight: 600;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #524E48;
      margin-bottom: 6px;
    }
    .a4-slip-title {
      font-style: italic;
      font-size: 20px;
      color: #141413;
      margin-bottom: 4px;
    }
    .a4-slip-copy {
      margin: 0;
      font-size: 14.5px;
      line-height: 1.55;
      color: #3A3835;
    }
    .a4-production-spec {
      border-top: 1px solid #141413;
      padding-top: 16px;
    }
    .a4-phase-stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .a4-kicker-dark {
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      font-weight: 600;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #141413;
    }
    .a4-section-title {
      margin: 0;
      font-style: italic;
      font-weight: 400;
      font-size: 32px;
      line-height: 1.14;
      color: #141413;
    }
    .a4-phase-block {
      border-top: 1px solid #EAE6DF;
      padding-top: 10px;
      break-inside: avoid;
    }
    .a4-phase-label {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #78746D;
      margin-bottom: 4px;
    }
    .a4-phase-copy {
      margin: 0;
      font-size: 14.5px;
      line-height: 1.55;
      color: #3A3835;
    }
    .a4-debris-card {
      border: 1px solid #D8D3CA;
      background: #FAF8F5;
      padding: 26px 28px;
      break-inside: avoid;
    }
    .a4-debris-kicker {
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #78746D;
      margin-bottom: 14px;
    }
    .a4-debris-text {
      margin: 0;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 15.5px;
      line-height: 1.7;
      color: #262523;
      white-space: pre-wrap;
    }
    .a4-directives-panel {
      padding-top: 8px;
    }
    .a4-directive-badges {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
    }
    .a4-directive-badge {
      font-family: 'JetBrains Mono', monospace;
      font-size: 9.5px;
      letter-spacing: 0.1em;
      color: #262523;
      background: #FAF8F5;
      border: 1px solid #E5E0D8;
      padding: 4px 10px;
    }
    .a4-ledger-box {
      border-top: 1px solid #EAE6DF;
      padding-top: 14px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      color: #524E48;
    }
    .a4-ledger-note {
      margin: 0 0 8px 0;
      line-height: 1.55;
    }
    .a4-ledger-list {
      margin: 0;
      padding-left: 16px;
      line-height: 1.6;
    }
    .a4-provocation-sheet {
      justify-content: space-between;
    }
    .a4-provocation-center {
      margin: auto 0;
      text-align: center;
      padding: 48px 24px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 24px;
    }
    .a4-provocation-quote {
      margin: 0;
      max-width: 560px;
      font-style: italic;
      font-size: 28px;
      line-height: 1.42;
      color: #141413;
    }
    .a4-closing-conclusion {
      margin: 0;
      max-width: 520px;
      font-size: 16px;
      line-height: 1.65;
      color: #524E48;
    }
    .a4-colophon-imprint {
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1px solid #E5E0D8;
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #78746D;
    }
    .a4-colophon-sheet {
      background: #FAF8F5;
    }
    .a4-colophon-header {
      border-bottom: 1px solid #D8D3CA;
      padding-bottom: 16px;
      margin-bottom: 6px;
    }
    .a4-colophon-title {
      margin: 8px 0 10px 0;
      font-style: italic;
      font-weight: 400;
      font-size: 32px;
      line-height: 1.12;
      color: #141413;
    }
    .a4-colophon-meta-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #6E6A63;
    }
    .a4-colophon-subkicker {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      font-weight: 600;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #0D7A53;
      margin-bottom: 10px;
    }
    .a4-colophon-account-card {
      background: #FFFFFF;
      border: 1px solid #E5E0D8;
      border-left: 2px solid #0D7A53;
      padding: 18px 22px;
      break-inside: avoid;
    }
    .a4-colophon-account-text {
      margin: 0;
      font-size: 16.5px;
      line-height: 1.62;
      color: #1F1E1C;
    }
    .a4-colophon-inquiry-line {
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid #EFECE6;
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #524E48;
    }
    .a4-colophon-table-wrap {
      background: #FFFFFF;
      border: 1px solid #E5E0D8;
      padding: 18px 22px;
      break-inside: avoid;
    }
    .a4-colophon-table {
      width: 100%;
      border-collapse: collapse;
    }
    .a4-colophon-table th {
      text-align: left;
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #78746D;
      padding: 0 0 8px 0;
      border-bottom: 1px solid #E5E0D8;
    }
    .a4-colophon-table td {
      padding: 9px 0;
      border-bottom: 1px solid #F0ECE5;
      vertical-align: top;
    }
    .a4-colophon-table tr:last-child td {
      border-bottom: none;
      padding-bottom: 2px;
    }
    .a4-colophon-record-cell {
      width: 120px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 9.5px;
      font-weight: 600;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #0D7A53;
      padding-right: 14px;
    }
    .a4-colophon-contrib-cell {
      font-size: 14.5px;
      line-height: 1.48;
      color: #262523;
    }
    .a4-colophon-refs {
      border-top: 1px solid #E5E0D8;
      padding-top: 14px;
      break-inside: avoid;
    }
    .a4-colophon-ref-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .a4-colophon-ref-list li {
      display: flex;
      align-items: baseline;
      gap: 8px;
      font-size: 13.5px;
      line-height: 1.45;
      color: #262523;
    }
    .a4-colophon-ref-idx {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      color: #0D7A53;
      flex-shrink: 0;
    }
    .a4-colophon-ref-title {
      font-style: italic;
      color: #141413;
    }
    .a4-colophon-ref-attr {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      color: #78746D;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    .a4-colophon-seal {
      margin-top: auto;
      padding-top: 12px;
      border-top: 1px solid #E5E0D8;
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 8px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #6E6A63;
    }
    .a4-footer {
      margin-top: auto;
      padding-top: 12px;
      border-top: 1px solid #E5E0D8;
      text-align: center;
      font-family: 'JetBrains Mono', monospace;
      font-size: 8pt;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #6E6A63;
    }
    .a4-footer-line {
      display: block;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  </style>
</head>
<body data-archival-imprint="${includeProtectedImprint ? 'protected' : 'standard'}">
  ${pagesMarkup}
</body>
</html>`;
}

/**
 * Generates a 9:16 Vertical Editorial Story Deck HTML (for Reels/Stories/Print/Preview)
 * featuring full plate artwork images, Cormorant Garamond italic headlines, and archival commentary.
 */
export function buildVertical9x16DeckHtml(
  manifest: PublicationEditionManifest,
  zine?: ZineMetadata | null,
  options?: { singlePlateIndex?: number }
): string {
  const allPlates = resolveExportPlatesWithImages(manifest, zine);
  const selected =
    typeof options?.singlePlateIndex === 'number' &&
    allPlates[options.singlePlateIndex]
      ? [allPlates[options.singlePlateIndex]]
      : allPlates;
  const titleText = escapeExportHtml(
    toEditorialTitleCase(manifest.title || zine?.title || 'Mimi Monograph')
  );
  const provenanceCode = escapeExportHtml(manifest.provenanceCode || 'NM-001');
  const handle = escapeExportHtml(zine?.userHandle || 'subject_01');
  const predecessorCount = Array.from(
    new Set(
      [
        ...(manifest.contextColophon?.publicLayer?.predecessorEditionIds || []),
        ...(Array.isArray(zine?.relatedPublicationIds) ? zine.relatedPublicationIds : []),
        ...(zine?.parentZineId ? [zine.parentZineId] : []),
      ].filter(Boolean)
    )
  ).length;
  const shareProvenance = buildEditionShareProvenanceLine({
    revisionNumber: zine?.revisionNumber,
    approvedReferencesCount: manifest.contextColophon?.publicLayer?.approvedReferences?.length ?? 0,
    predecessorCount,
    plateCount: allPlates.length,
  });
  const provenanceLineEsc = escapeExportHtml(shareProvenance.provenanceLine);

  const cardsHtml = selected
    .map((plate, i) => {
      const idx =
        typeof options?.singlePlateIndex === 'number'
          ? options.singlePlateIndex
          : i;
      const numStr = String(idx + 1).padStart(2, '0');
      const totalStr = String(allPlates.length).padStart(2, '0');
      const headline = escapeExportHtml(
        toEditorialTitleCase(plate.headline || `Plate ${numStr}`)
      );
      const subhead = escapeExportHtml(
        plate.subhead || plate.plateCode || `PLATE_${numStr}`
      );
      const body = escapeExportHtml(
        normalizeEditorialSentenceCase(plate.bodyCopy || '')
      );

      return `
      <article class="story-card">
        <header class="story-top">
          <span>MIMI::YOU // FOLIO</span>
          <span>PLATE_${numStr} OF ${totalStr}</span>
        </header>
        <div class="story-image-frame">
          ${
            plate.imageUrl
              ? `<img src="${escapeExportHtml(plate.imageUrl)}" alt="${headline}" />`
              : `<div class="story-image-fallback">${headline}</div>`
          }
        </div>
        <div class="story-copy">
          <div class="story-kicker">${subhead}</div>
          <h2 class="story-headline">${headline}</h2>
          <p class="story-body">&ldquo;${body}&rdquo;</p>
        </div>
        <div class="story-provenance">${provenanceLineEsc}</div>
        <footer class="story-foot">
          <span>@${handle}</span>
          <span>${provenanceCode}</span>
        </footer>
      </article>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${titleText} — 9:16 Vertical Editorial Series</title>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400;1,500&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" />
  <style>
    @page { size: 108mm 192mm; margin: 0; }
    *, *::before, *::after { box-sizing: border-box; font-variant-ligatures: none; }
    body {
      margin: 0;
      padding: 24px;
      background: #141413;
      color: #141413;
      font-family: 'Cormorant Garamond', Georgia, serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 28px;
    }
    .story-card {
      width: 405px;
      height: 720px;
      background: #FAF8F5;
      border: 1px solid #D8D3CA;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      page-break-after: always;
      break-after: page;
    }
    .story-top, .story-foot {
      display: flex;
      justify-content: space-between;
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #6E6A63;
    }
    .story-top { border-bottom: 1px solid #E5E0D8; padding-bottom: 10px; }
    .story-provenance {
      margin-top: auto;
      font-family: 'JetBrains Mono', monospace;
      font-size: 7.5px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #0D7A53;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .story-foot { border-top: 1px solid #E5E0D8; padding-top: 8px; color: #524E48; font-weight: 600; }
    .story-image-frame {
      width: 100%;
      height: 356px;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #E5E0D8;
      background: #141413;
      flex-shrink: 0;
    }
    .story-image-frame img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .story-image-fallback {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #FAF8F5;
      font-style: italic;
      font-size: 20px;
      padding: 24px;
      text-align: center;
    }
    .story-copy {
      display: flex;
      flex-direction: column;
      gap: 8px;
      overflow: hidden;
    }
    .story-kicker {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #0D7A53;
      font-weight: 600;
    }
    .story-headline {
      margin: 0;
      font-style: italic;
      font-weight: 400;
      font-size: 24px;
      line-height: 1.12;
      color: #141413;
    }
    .story-body {
      margin: 0;
      font-style: italic;
      font-size: 14px;
      line-height: 1.5;
      color: #3A3835;
      border-left: 2px solid #109E6C;
      padding-left: 12px;
      display: -webkit-box;
      -webkit-line-clamp: 6;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  </style>
</head>
<body>
  ${cardsHtml}
</body>
</html>`;
}

/**
 * Generates multi-format Embed Packages (Interactive Iframe, Portable HTML+Images Card, Markdown Image Card)
 * ensuring plate artwork images are always included.
 */
export function buildImageRichEmbedPackage(
  manifest: PublicationEditionManifest,
  zine?: ZineMetadata | null,
  options: ImageRichEmbedOptions = {}
): ImageRichEmbedPackage {
  const origin =
    options.origin ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://www.mimi.you');
  const aspect: EmbedAspectPreset = options.aspect || '4:3';
  const theme: EmbedThemeMode = options.theme || 'light';
  const plateIndex = Math.max(0, options.plateIndex ?? 0);
  const plates = resolveExportPlatesWithImages(manifest, zine);
  const activePlate = plates[plateIndex] || plates[0];
  const embedSlug = manifest.slug || manifest.zineId || manifest.editionId || 'edition';

  const query = new URLSearchParams({
    embed: 'true',
    aspect,
    theme,
    plate: String(plateIndex + 1),
  });
  const embedsAllowed = manifest.allowEmbed !== false;
  const readerPath = !embedsAllowed
    ? ''
    : manifest.visibility === 'unlisted'
    ? (/^shr_[A-Za-z0-9_-]{43}$/.test(manifest.shareToken || '') ? `/s/${manifest.shareToken}` : '')
    : manifest.visibility === 'public' ? `/z/${embedSlug}` : '';
  const embedUrl = readerPath ? `${origin}${readerPath}?${query.toString()}` : '';
  const canonicalUrl = readerPath ? `${origin}${readerPath}` : '';
  const bg = theme === 'dark' ? '#121214' : '#FAF8F5';
  const fg = theme === 'dark' ? '#F5F5F7' : '#141413';
  const muted = theme === 'dark' ? '#A49F9D' : '#6E6A63';
  const border = theme === 'dark' ? '#2A2927' : '#D8D3CA';

  const dimensions =
    aspect === '9:16'
      ? { width: options.responsive ? '100%' : '405', height: '720', maxWidth: '420px', cssAspect: '9 / 16' }
      : aspect === '3:4'
      ? { width: options.responsive ? '100%' : '540', height: '720', maxWidth: '560px', cssAspect: '3 / 4' }
      : aspect === '16:9'
      ? { width: '100%', height: '520', maxWidth: '960px', cssAspect: '16 / 9' }
      : { width: '100%', height: '680', maxWidth: '840px', cssAspect: '4 / 3' };

  const attributionAuthor = manifest.authorCredit || (manifest.authorHandle ? `@${manifest.authorHandle}` : 'Mimi Archive');
  const attributionText = `${manifest.title} — ${attributionAuthor} · MIMI::YOU`;

  const iframeHtml = options.responsive
    ? `<figure data-mimi-embed="${escapeExportHtml(embedSlug)}" style="margin:0 auto;width:100%;max-width:${dimensions.maxWidth};">
  <iframe src="${escapeExportHtml(embedUrl)}" width="100%" height="${dimensions.height}" frameborder="0" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin" title="${escapeExportHtml(
        manifest.title
      )}" style="display:block;width:100%;aspect-ratio:${dimensions.cssAspect};min-height:420px;border:1px solid ${border};border-radius:20px;background:${bg};"></iframe>
  <figcaption style="margin-top:8px;font-family:monospace;font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:${muted};display:flex;justify-content:space-between;gap:12px;">
    <span>${escapeExportHtml(attributionText)}</span>
    <a href="${escapeExportHtml(canonicalUrl)}" target="_blank" rel="noopener noreferrer" style="color:#0D7A53;text-decoration:none;">Open Canonical Edition &rarr;</a>
  </figcaption>
</figure>`
    : `<iframe src="${escapeExportHtml(embedUrl)}" width="${dimensions.width}" height="${dimensions.height}" frameborder="0" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin" title="${escapeExportHtml(
        manifest.title
      )}" style="border: 1px solid ${border}; border-radius: 20px; background: ${bg}; max-width: 100%;"></iframe>`;

  const platesToRender =
    options.includeAllPlates === true ? plates : activePlate ? [activePlate] : [];

  const cardsMarkup = platesToRender
    .map((plate, idx) => {
      const pNum = options.includeAllPlates ? idx + 1 : plateIndex + 1;
      const headline = escapeExportHtml(toEditorialTitleCase(plate.headline));
      const body = escapeExportHtml(
        normalizeEditorialSentenceCase(plate.bodyCopy || '').slice(0, 260)
      );
      const imgBlock = plate.imageUrl
        ? `<img src="${escapeExportHtml(
            plate.imageUrl
          )}" alt="${headline}" style="width:100%;aspect-ratio:${
            aspect === '9:16' ? '9 / 12' : aspect === '3:4' ? '3 / 4' : '16 / 10'
          };object-fit:cover;border-radius:12px;display:block;border:1px solid ${border};" />`
        : '';
      return `<article style="display:flex;flex-direction:column;gap:12px;padding:18px;border:1px solid ${border};border-radius:16px;background:${
        theme === 'dark' ? '#18181B' : '#FFFFFF'
      };">
  <div style="display:flex;justify-content:space-between;font-family:monospace;font-size:10px;letter-spacing:0.18em;text-transform:uppercase;color:#0D7A53;">
    <span>PLATE_${String(pNum).padStart(2, '0')}</span>
    <span style="color:${muted};">${pNum} / ${plates.length}</span>
  </div>
  ${imgBlock}
  <h3 style="margin:0;font-family:'Cormorant Garamond',Georgia,serif;font-style:italic;font-weight:400;font-size:24px;line-height:1.15;color:${fg};">${headline}</h3>
  <p style="margin:0;font-family:'Cormorant Garamond',Georgia,serif;font-style:italic;font-size:15px;line-height:1.55;color:${muted};border-left:2px solid #109E6C;padding-left:12px;">&ldquo;${body}&rdquo;</p>
</article>`;
    })
    .join('\n');

  const staticHtmlWithImages = `<section data-mimi-embed="${escapeExportHtml(
    embedSlug
  )}" style="max-width:${
    aspect === '9:16' ? '420px' : '720px'
  };margin:0 auto;padding:20px;border-radius:20px;border:1px solid ${border};background:${bg};color:${fg};font-family:Georgia,serif;display:flex;flex-direction:column;gap:14px;">
  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid ${border};padding-bottom:10px;">
    <span style="font-family:monospace;font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:${muted};">MIMI::YOU // ${escapeExportHtml(
      manifest.title
    )}</span>
    <a href="${canonicalUrl}" target="_blank" rel="noopener noreferrer" style="font-family:monospace;font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:#0D7A53;text-decoration:none;">OPEN FOLIO &rarr;</a>
  </div>
  ${cardsMarkup}
</section>`;

  const leadImageUrl = activePlate?.imageUrl || manifest.coverMediaUrl || '';
  const markdownImageCard = leadImageUrl
    ? `[![${manifest.title} — ${activePlate?.headline || 'Plate 01'}](${leadImageUrl})](${canonicalUrl})\n\n*${toEditorialTitleCase(
        manifest.title
      )}* — [${activePlate?.headline || 'Read Full Edition'}](${canonicalUrl})`
    : `[${toEditorialTitleCase(manifest.title)}](${canonicalUrl})`;

  return {
    embedUrl,
    iframeHtml: readerPath ? iframeHtml : 'Publish and confirm an edition before creating a hosted embed.',
    staticHtmlWithImages: readerPath ? staticHtmlWithImages : 'Publish and confirm an edition before creating a linked card.',
    markdownImageCard: readerPath ? markdownImageCard : 'Publish and confirm an edition before creating a linked card.',
    previewPlates: platesToRender,
    aspect,
    theme,
  };
}

/**
 * Pure canvas line-wrapper used both for PNG rendering and deterministic unit tests.
 */
export function wrapEditorialLines(
  text: string,
  maxCharsPerLine: number,
  maxLines = 12
): string[] {
  const words = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (words.length === 0) return [];
  const limit = Math.max(12, maxCharsPerLine);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= limit) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) break;
      }
      current = word.length > limit ? word.slice(0, limit - 1) + '…' : word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/[.,;:\s]*$/, '') + '…';
  }
  return lines;
}

/**
 * Loads an image safely for offscreen Canvas composition without ever tainting canvas.toBlob()
 * (handles data URIs, blob URLs, same-origin assets, direct CORS URLs, and same-origin proxy fallback).
 */
async function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return loadCorsSafeImage(src);
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth || img.width || dw;
  const ih = img.naturalHeight || img.height || dh;
  const targetRatio = dw / dh;
  const imgRatio = iw / ih;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;

  if (imgRatio > targetRatio) {
    sw = ih * targetRatio;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / targetRatio;
    sy = (ih - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

interface PlateCanvasPalette {
  outerBg: string;
  cardBg: string;
  hairline: string;
  ink: string;
  body: string;
  muted: string;
  accent: string;
  photoBg: string;
  isFullBleed: boolean;
}

const PLATE_CANVAS_THEMES: Record<ExportVisualTheme, PlateCanvasPalette> = {
  alabaster: {
    outerBg: '#F4F1EB',
    cardBg: '#FFFFFF',
    hairline: '#E5E0D8',
    ink: '#141413',
    body: '#2C2A27',
    muted: '#6E6A63',
    accent: '#0D7A53',
    photoBg: '#141413',
    isFullBleed: false,
  },
  obsidian: {
    outerBg: '#0B0B0A',
    cardBg: '#151513',
    hairline: '#2A2926',
    ink: '#F7F4EE',
    body: '#D8D3CA',
    muted: '#9A958C',
    accent: '#27B882',
    photoBg: '#0B0B0A',
    isFullBleed: false,
  },
  parchment: {
    outerBg: '#ECE5D8',
    cardBg: '#FAF6EE',
    hairline: '#DDD4C3',
    ink: '#1C1915',
    body: '#3A342D',
    muted: '#786F63',
    accent: '#0F7A52',
    photoBg: '#1C1915',
    isFullBleed: false,
  },
  fullbleed: {
    outerBg: '#0F0F0E',
    cardBg: '#141413',
    hairline: 'rgba(255,255,255,0.2)',
    ink: '#FFFFFF',
    body: '#EAE6DF',
    muted: 'rgba(255,255,255,0.72)',
    accent: '#4BE0A8',
    photoBg: '#0F0F0E',
    isFullBleed: true,
  },
};

function wrapPlateCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) break;
      current = word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    let last = lines[maxLines - 1].replace(/[.,;:\s]+$/, '');
    while (last.length > 6 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trim();
    }
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

/**
 * Renders a single editorial Plate (A4 / US Letter, Portrait or Landscape) or
 * Social card (4:5 Feed, 9:16 Story, 1:1 Square, 16:9 Wide) to a downloadable PNG blob.
 */
export async function renderPlateToPngBlob(params: {
  plate: PublicationPlateItem;
  totalPlates: number;
  zineTitle: string;
  userHandle?: string;
  provenanceCode?: string;
  format: ExportFormatMode;
  paperSize?: ExportPaperSize;
  orientation?: ExportOrientation;
  theme?: ExportVisualTheme;
}): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const dims = resolveExportDimensions({
    format: params.format,
    paperSize: params.paperSize,
    orientation: params.orientation,
  });
  const palette = PLATE_CANVAS_THEMES[params.theme || 'alabaster'];
  const isVertical9x16 = params.format === '9:16' && dims.orientation === 'portrait';
  const isFeed4x5 = params.format === '4:5';
  const isSquare1x1 = params.format === '1:1';
  const isLandscape = dims.orientation === 'landscape' || params.format === '16:9';
  const width = dims.width;
  const height = dims.height;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const numStr = String(params.plate.plateNumber).padStart(2, '0');
  const totalStr = String(params.totalPlates).padStart(2, '0');
  const headlineText = toEditorialTitleCase(params.plate.headline || 'Untitled Plate');
  const cleanBody = normalizeEditorialSentenceCase(params.plate.bodyCopy || '');
  const kickerText = (
    params.plate.subhead ||
    params.plate.plateCode ||
    `PLATE ${numStr}`
  )
    .replace(/\/\//g, '·')
    .toUpperCase();
  const prov = (params.provenanceCode || 'NM-001').toUpperCase();
  const handleText = `MIMI::YOU · @${params.userHandle || 'subject_01'}`;

  // Full-Bleed Editorial Poster Mode (with WCAG AA measured gradient scrim)
  if (palette.isFullBleed) {
    ctx.fillStyle = palette.outerBg;
    ctx.fillRect(0, 0, width, height);

    if (params.plate.imageUrl) {
      const img = await loadCanvasImage(params.plate.imageUrl);
      if (img) {
        drawCoverImage(ctx, img, 0, 0, width, height);
      }
    }

    const topScrim = ctx.createLinearGradient(0, 0, 0, Math.round(height * 0.24));
    topScrim.addColorStop(0, 'rgba(10, 10, 9, 0.72)');
    topScrim.addColorStop(1, 'rgba(10, 10, 9, 0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, width, Math.round(height * 0.24));

    const bottomScrimStart = Math.round(height * (isLandscape ? 0.34 : 0.42));
    const bottomScrim = ctx.createLinearGradient(0, bottomScrimStart, 0, height);
    bottomScrim.addColorStop(0, 'rgba(10, 10, 9, 0)');
    bottomScrim.addColorStop(0.38, 'rgba(10, 10, 9, 0.74)');
    bottomScrim.addColorStop(1, 'rgba(10, 10, 9, 0.94)');
    ctx.fillStyle = bottomScrim;
    ctx.fillRect(0, bottomScrimStart, width, height - bottomScrimStart);

    const padX = isVertical9x16 ? 78 : isSquare1x1 ? 68 : 82;
    const topY = isVertical9x16 ? 144 : 74;
    const footY = isVertical9x16 ? height - 150 : height - 64;
    const innerW = width - padX * 2;

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = `600 ${isSquare1x1 ? 18 : 20}px "JetBrains Mono", monospace`;
    ctx.fillText(
      toEditorialTitleCase(params.zineTitle).slice(0, isLandscape ? 46 : 30).toUpperCase(),
      padX,
      topY
    );
    const rightLabel = `${numStr} / ${totalStr}`;
    ctx.fillStyle = palette.accent;
    ctx.fillText(rightLabel, padX + innerW - ctx.measureText(rightLabel).width, topY);

    const headlineFontSize = isLandscape ? 58 : isSquare1x1 ? 48 : isVertical9x16 ? 60 : 54;
    const bodyFontSize = isSquare1x1 ? 24 : 26;
    const bodyLineH = Math.round(bodyFontSize * 1.48);

    ctx.font = `italic 400 ${headlineFontSize}px "Cormorant Garamond", Georgia, serif`;
    const headlineLines = wrapPlateCanvasText(
      ctx,
      headlineText,
      isLandscape ? Math.round(innerW * 0.72) : innerW,
      3
    );

    ctx.font = `400 ${bodyFontSize}px "Source Serif 4", Georgia, serif`;
    const bodyLines = wrapPlateCanvasText(
      ctx,
      cleanBody,
      isLandscape ? Math.round(innerW * 0.68) : innerW,
      isSquare1x1 ? 3 : 4
    );

    const totalTextH =
      36 +
      headlineLines.length * Math.round(headlineFontSize * 1.12) +
      (bodyLines.length > 0 ? 18 + bodyLines.length * bodyLineH : 0);
    let cursorY = footY - 58 - totalTextH;

    ctx.fillStyle = palette.accent;
    ctx.font = `600 18px "JetBrains Mono", monospace`;
    ctx.fillText(kickerText.slice(0, 44), padX, cursorY);
    cursorY += Math.round(headlineFontSize * 0.96);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `italic 400 ${headlineFontSize}px "Cormorant Garamond", Georgia, serif`;
    for (const line of headlineLines) {
      ctx.fillText(line, padX, cursorY);
      cursorY += Math.round(headlineFontSize * 1.12);
    }

    if (bodyLines.length > 0) {
      cursorY += 12;
      ctx.fillStyle = palette.body;
      ctx.font = `400 ${bodyFontSize}px "Source Serif 4", Georgia, serif`;
      for (const bLine of bodyLines) {
        ctx.fillText(bLine, padX, cursorY);
        cursorY += bodyLineH;
      }
    }

    ctx.strokeStyle = palette.hairline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, footY - 30);
    ctx.lineTo(padX + innerW, footY - 30);
    ctx.stroke();

    ctx.fillStyle = palette.muted;
    ctx.font = `500 17px "JetBrains Mono", monospace`;
    ctx.fillText(handleText, padX, footY);
    ctx.fillStyle = palette.accent;
    ctx.fillText(prov, padX + innerW - ctx.measureText(prov).width, footY);

    return canvasToPngBlob(canvas);
  }

  // Archival Gallery Card Surface (Alabaster, Obsidian, Parchment)
  ctx.fillStyle = palette.outerBg;
  ctx.fillRect(0, 0, width, height);

  const outerPad = isVertical9x16 ? 54 : isSquare1x1 ? 42 : isFeed4x5 ? 48 : isLandscape ? 54 : 64;
  const topSafe = isVertical9x16 ? 112 : outerPad;
  const bottomSafe = isVertical9x16 ? 116 : outerPad;
  const cardX = outerPad;
  const cardY = topSafe;
  const cardW = width - outerPad * 2;
  const cardH = height - topSafe - bottomSafe;

  ctx.fillStyle = palette.cardBg;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = palette.hairline;
  ctx.lineWidth = 2;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  const innerPad = isSquare1x1 ? 44 : isFeed4x5 ? 48 : isLandscape ? 54 : 56;
  const padX = cardX + innerPad;
  const innerW = cardW - innerPad * 2;
  const headerY = cardY + innerPad + 14;
  const footY = cardY + cardH - innerPad + 4;

  // Top Header Row
  ctx.fillStyle = palette.muted;
  ctx.font = `600 ${isSquare1x1 ? 17 : 19}px "JetBrains Mono", monospace`;
  ctx.fillText(
    toEditorialTitleCase(params.zineTitle).slice(0, isLandscape ? 48 : 30).toUpperCase(),
    padX,
    headerY
  );
  const rightMeta = `PLATE ${numStr} / ${totalStr}`;
  ctx.fillStyle = palette.accent;
  ctx.fillText(rightMeta, padX + innerW - ctx.measureText(rightMeta).width, headerY);

  ctx.strokeStyle = palette.hairline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, headerY + 22);
  ctx.lineTo(padX + innerW, headerY + 22);
  ctx.stroke();

  const contentTop = headerY + 46;
  const contentBottom = footY - 48;

  if (isLandscape) {
    // Two-column archival horizontal gallery spread
    const gutter = 52;
    const leftW = Math.round(innerW * 0.52);
    const rightX = padX + leftW + gutter;
    const rightW = innerW - leftW - gutter;
    const imgHeight = Math.max(380, contentBottom - contentTop);

    ctx.fillStyle = palette.photoBg;
    ctx.fillRect(padX, contentTop, leftW, imgHeight);

    if (params.plate.imageUrl) {
      const img = await loadCanvasImage(params.plate.imageUrl);
      if (img) {
        drawCoverImage(ctx, img, padX, contentTop, leftW, imgHeight);
      }
    } else {
      ctx.fillStyle = palette.muted;
      ctx.font = `italic 36px "Cormorant Garamond", Georgia, serif`;
      ctx.fillText(
        headlineText.slice(0, 26),
        padX + 36,
        contentTop + imgHeight / 2
      );
    }

    ctx.strokeStyle = palette.hairline;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padX, contentTop, leftW, imgHeight);

    // Right Editorial Column
    let cursorY = contentTop + 26;
    ctx.fillStyle = palette.accent;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(kickerText.slice(0, 38), rightX, cursorY);
    cursorY += 54;

    ctx.fillStyle = palette.ink;
    ctx.font = 'italic 400 50px "Cormorant Garamond", Georgia, serif';
    const headlineLines = wrapPlateCanvasText(ctx, headlineText, rightW, 4);
    for (const line of headlineLines) {
      ctx.fillText(line, rightX, cursorY);
      cursorY += 56;
    }

    cursorY += 18;

    const bodyFontSize = 25;
    const bodyLineH = 38;
    const maxBodyLines = Math.max(3, Math.min(10, Math.floor((contentBottom - cursorY) / bodyLineH)));
    ctx.font = `400 ${bodyFontSize}px "Source Serif 4", Georgia, serif`;
    const bodyLines = wrapPlateCanvasText(ctx, cleanBody, rightW - 22, maxBodyLines);
    if (bodyLines.length > 0) {
      const bodyBlockHeight = bodyLines.length * bodyLineH;
      ctx.fillStyle = palette.accent;
      ctx.fillRect(rightX, cursorY - 22, 3, Math.max(30, bodyBlockHeight - 4));
      ctx.fillStyle = palette.body;
      for (const bLine of bodyLines) {
        ctx.fillText(bLine, rightX + 20, cursorY);
        cursorY += bodyLineH;
      }
    }
  } else {
    // Portrait / Feed / Square Archival Layout
    const availH = contentBottom - contentTop;
    const imgHeight = isSquare1x1
      ? Math.round(availH * 0.5)
      : isFeed4x5
        ? Math.round(availH * 0.52)
        : isVertical9x16
          ? Math.round(availH * 0.54)
          : Math.round(availH * 0.55);

    ctx.fillStyle = palette.photoBg;
    ctx.fillRect(padX, contentTop, innerW, imgHeight);

    if (params.plate.imageUrl) {
      const img = await loadCanvasImage(params.plate.imageUrl);
      if (img) {
        drawCoverImage(ctx, img, padX, contentTop, innerW, imgHeight);
      }
    } else {
      ctx.fillStyle = palette.muted;
      ctx.font = `italic 36px "Cormorant Garamond", Georgia, serif`;
      ctx.fillText(headlineText.slice(0, 28), padX + 40, contentTop + imgHeight / 2);
    }

    ctx.strokeStyle = palette.hairline;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padX, contentTop, innerW, imgHeight);

    let cursorY = contentTop + imgHeight + (isSquare1x1 ? 40 : 48);
    ctx.fillStyle = palette.accent;
    ctx.font = `600 ${isSquare1x1 ? 16 : 19}px "JetBrains Mono", monospace`;
    ctx.fillText(kickerText.slice(0, 44), padX, cursorY);
    cursorY += isSquare1x1 ? 44 : 52;

    const headlineFontSize = isSquare1x1 ? 42 : isFeed4x5 ? 48 : 54;
    const headlineLineH = Math.round(headlineFontSize * 1.12);
    ctx.fillStyle = palette.ink;
    ctx.font = `italic 400 ${headlineFontSize}px "Cormorant Garamond", Georgia, serif`;
    const headlineLines = wrapPlateCanvasText(ctx, headlineText, innerW, isSquare1x1 ? 2 : 3);
    for (const line of headlineLines) {
      ctx.fillText(line, padX, cursorY);
      cursorY += headlineLineH;
    }

    cursorY += 12;

    const bodyFontSize = isSquare1x1 ? 22 : isFeed4x5 ? 24 : 26;
    const bodyLineH = Math.round(bodyFontSize * 1.5);
    const maxBodyLines = Math.max(
      2,
      Math.min(isSquare1x1 ? 4 : isFeed4x5 ? 5 : 8, Math.floor((contentBottom - cursorY) / bodyLineH))
    );
    ctx.font = `400 ${bodyFontSize}px "Source Serif 4", Georgia, serif`;
    const bodyLines = wrapPlateCanvasText(ctx, cleanBody, innerW - 24, maxBodyLines);
    if (bodyLines.length > 0) {
      const bodyBlockHeight = bodyLines.length * bodyLineH;
      ctx.fillStyle = palette.accent;
      ctx.fillRect(padX, cursorY - 20, 3, Math.max(28, bodyBlockHeight - 4));
      ctx.fillStyle = palette.body;
      for (const bLine of bodyLines) {
        ctx.fillText(bLine, padX + 20, cursorY);
        cursorY += bodyLineH;
      }
    }
  }

  // Footer Provenance
  ctx.strokeStyle = palette.hairline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, footY - 30);
  ctx.lineTo(padX + innerW, footY - 30);
  ctx.stroke();

  ctx.fillStyle = palette.muted;
  ctx.font = `500 ${isSquare1x1 ? 16 : 18}px "JetBrains Mono", monospace`;
  ctx.fillText(handleText, padX, footY);
  ctx.fillStyle = palette.accent;
  ctx.fillText(prov, padX + innerW - ctx.measureText(prov).width, footY);

  return canvasToPngBlob(canvas);
}

/**
 * Prints an arbitrary HTML document (such as the A4 Archival Monograph) using a hidden iframe
 * so AI Studio preview iframes never need window.open() and never leak interactive UI chrome.
 */
export function printHtmlInHiddenIframe(html: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const existing = document.getElementById('mimi-hidden-print-frame');
    if (existing) existing.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'mimi-hidden-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';

    iframe.onload = () => {
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          if (typeof window !== 'undefined') window.print();
        }
      }, 250);
    };

    iframe.srcdoc = html;
    document.body.appendChild(iframe);
    return true;
  } catch {
    if (typeof window !== 'undefined') {
      window.print();
      return true;
    }
    return false;
  }
}

export function buildCompositePreviewForManifest(
  manifest: PublicationEditionManifest,
  zine?: ZineMetadata | null
): CoverCompositeMonograph | undefined {
  if (manifest.coverComposite) return manifest.coverComposite;
  if (zine?.content?.coverComposite) return zine.content.coverComposite;
  return buildCoverCompositeMonograph({
    title: manifest.title,
    subtitle: manifest.subtitle,
    handle: zine?.userHandle || 'subject_01',
    coverMediaUrl: manifest.coverMediaUrl || zine?.coverImageUrl || undefined,
    intelligence: manifest.researchIntelligence,
    tone: zine?.tone || 'Chic',
  });
}

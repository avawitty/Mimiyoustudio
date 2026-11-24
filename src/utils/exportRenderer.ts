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
import { resolveEditorialPresentationTokens } from './editorialPresentation';
import {
  canvasToPngBlob,
  ExportOrientation,
  ExportPaperSize,
  loadCorsSafeImage,
  resolveExportDimensions,
} from './pngExportEngine';

export type EmbedAspectPreset = '4:3' | '9:16' | '3:4';
export type EmbedThemeMode = 'light' | 'dark';
export type EmbedFormatKind = 'iframe' | 'html-card' | 'markdown';

export interface ImageRichEmbedOptions {
  origin?: string;
  aspect?: EmbedAspectPreset;
  theme?: EmbedThemeMode;
  plateIndex?: number;
  includeAllPlates?: boolean;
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

  const basePlates = (manifest.plates || []).map((plate, index) => {
    let resolvedImage = plate.imageUrl || null;
    if (!resolvedImage && index === 0 && fallbackCover) {
      resolvedImage = fallbackCover;
    }
    if (!resolvedImage && safeContent?.pages) {
      const matchedPage = safeContent.pages.find(
        (pg, pIdx) =>
          (pg.headline && pg.headline === plate.headline) ||
          plate.plateCode?.includes(`ACT 0${pIdx + 1}`)
      );
      if (matchedPage?.originalMediaUrl) {
        resolvedImage = matchedPage.originalMediaUrl;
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
 * Generates an A4 Archival Monograph HTML document formatted directly after the
 * Mimi_Zine.pdf editorial reference:
 * - Cormorant Garamond italic/serif typography with ligatures disabled to avoid PDF `!e` glyph corruption
 * - Clean porcelain/white archival paper with emerald left-ruled synthesis block
 * - Oracular Mirror card, clean non-overlapping Celestial Correspondence card, numbered Semiotic Touchpoints
 * - Intact Plate sheets (image + PLATE_0X + headline + commentary) with zero floating UI controls
 * - Production / Screenwrite phases, Raw Debris impulse box, and Mimi's Provocation footer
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
  const includeWatermark = Boolean(options?.watermark);
  const printPageSizeCss = `${printPaperSize === 'letter' ? 'letter' : 'A4'} ${printOrientation}`;
  const printSheetMaxWidth = printOrientation === 'landscape' ? '1020px' : '740px';
  const safeContent = zine?.content
    ? sanitizeZineProvenanceAndCitations(zine.content)
    : undefined;
  const intel = manifest.researchIntelligence || safeContent?.researchIntelligence;
  const blueprint = manifest.editorialBlueprint || intel?.blueprint;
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
  const printSheetPadding =
    presentationTokens.presentation.spacing === 'compact'
      ? '26px 32px 22px 32px'
      : presentationTokens.presentation.spacing === 'balanced'
      ? '34px 38px 26px 38px'
      : '40px 44px 30px 44px';
  const printTitleAlign = presentationTokens.isCenteredMasthead ? 'center' : 'left';
  const printCoverHeight = Math.round(
    220 + (presentationTokens.presentation.imageToTextRatio - 25) * 2.2
  );

  const selectedPlates =
    typeof options?.singlePlateIndex === 'number' &&
    allPlates[options.singlePlateIndex]
      ? [allPlates[options.singlePlateIndex]]
      : allPlates;

  const isSinglePlateMode = typeof options?.singlePlateIndex === 'number';
  const titleText = toEditorialTitleCase(manifest.title || zine?.title || 'Untitled Monograph');
  const titleEsc = escapeExportHtml(titleText);
  const provenanceCode = escapeExportHtml(manifest.provenanceCode || 'NM-001');
  const canonicalSlug = manifest.slug || manifest.zineId || manifest.editionId || 'edition';
  const canonicalUrl = `https://www.mimi.you/z/${canonicalSlug}`;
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

  const refractionText = normalizeEditorialSentenceCase(
    safeContent?.expanded_reflection ||
      manifest.abstract ||
      selectedPlates[0]?.bodyCopy ||
      ''
  );
  const mirrorQuoteText = normalizeEditorialSentenceCase(
    safeContent?.oracular_mirror || manifest.subtitle || ''
  );
  const coverImage =
    zine?.coverImageUrl ||
    safeContent?.coverMediaUrl ||
    manifest.coverMediaUrl ||
    selectedPlates.find((p) => Boolean(p.imageUrl))?.imageUrl ||
    null;

  const celestial = safeContent?.celestialCalibration;
  const showCelestial = Boolean(
    celestial &&
      celestial.isUserAuthorized === true &&
      celestial.enabled !== false &&
      celestial.includedInPublication === true &&
      celestial.sunSign?.trim()
  );

  const semiotic = safeContent?.semioticTouchpoints;
  const screenwrite = safeContent?.screenwritePlate;
  const biosemiotics = safeContent?.biosemioticsPlate;
  const mirrorSpecimen = safeContent?.mirrorSpecimenPlate;
  const conclusionPlate = safeContent?.conclusionPlate;
  const structuralConclusion = safeContent?.structuralConclusion || '';
  const referenceLedger = safeContent?.referenceLedger || [];
  const seedPrompt = safeContent?.seedPrompt || '';
  const provocation =
    safeContent?.provocation ||
    conclusionPlate?.finalEditorialObservation ||
    '';

  const anchorTags = Array.from(
    new Set([
      ...(safeContent?.sessionProvenance?.boundAnchorLabels || []),
      ...(safeContent?.sessionProvenance?.boundSpecimenLabels || []),
      ...(safeContent?.analysis?.vibeIndex || []),
      ...(safeContent?.analysis?.recurringThemes || []),
      ...(safeContent?.archetype_identity ? [safeContent.archetype_identity] : []),
    ])
  ).slice(0, 8);

  const hasCurrentStudiesSheet = Boolean(
    semiotic || biosemiotics || mirrorSpecimen || showCelestial
  );
  const hasClosingSheet = Boolean(
    conclusionPlate ||
      provocation ||
      structuralConclusion ||
      seedPrompt ||
      referenceLedger.length > 0 ||
      intel
  );

  const totalLogicalPages = isSinglePlateMode
    ? 1
    : 1 +
      (screenwrite ? 1 : 0) +
      platesToRender.length +
      (hasCurrentStudiesSheet ? 1 : 0) +
      (hasClosingSheet ? 1 : 0);

  let pageCounter = 0;
  const watermarkLayerHtml = includeWatermark
    ? `<div class="a4-watermark-layer" aria-hidden="true">
        <div class="a4-watermark-grid">
          <span class="a4-watermark-mark">Mimi::you</span>
          <span class="a4-watermark-mark">Mimi::you</span>
          <span class="a4-watermark-mark">Mimi::you</span>
          <span class="a4-watermark-mark">Mimi::you</span>
          <span class="a4-watermark-mark">Mimi::you</span>
          <span class="a4-watermark-mark">Mimi::you</span>
        </div>
        <div class="a4-watermark-stamp">Mimi::you &middot; Protected Share Copy</div>
      </div>`
    : '';
  const renderPageFooter = () => {
    pageCounter += 1;
    return `
      ${watermarkLayerHtml}
      <footer class="a4-footer">
        <span class="a4-footer-url">${escapeExportHtml(canonicalUrl)}</span>
        <span class="a4-footer-meta">${includeWatermark ? 'Mimi::you &middot; ' : ''}${escapeExportHtml(issuedDate)} &middot; Page ${pageCounter} of ${totalLogicalPages}</span>
      </footer>`;
  };

  const coverPageHtml = isSinglePlateMode
    ? ''
    : `
    <section class="a4-sheet">
      <div class="a4-eyebrow-row">
        <span>${escapeExportHtml(
          safeContent?.tombstone?.accession_note ||
            `LOG_${(manifest.editionId || '001').slice(-6).toUpperCase()}`
        )}</span>
        <span class="a4-eyebrow-rule"></span>
        <span>${escapeExportHtml((manifest.visibility || 'EDITION').toUpperCase())} &middot; MIMI::YOU</span>
      </div>

      <h1 class="a4-display-title">${titleEsc}</h1>

      ${
        refractionText
          ? `<div class="a4-strategic-box">
              <div class="a4-kicker-emerald">
                <span class="a4-dot"></span>
                <span>THE REFRACTION // EDITORIAL SYNTHESIS</span>
              </div>
              <p class="a4-italic-lead">&ldquo;${escapeExportHtml(refractionText)}&rdquo;</p>
            </div>`
          : ''
      }

      ${
        mirrorQuoteText
          ? `<p class="a4-mirror-quote">&ldquo;${escapeExportHtml(mirrorQuoteText)}&rdquo;</p>`
          : ''
      }

      ${
        coverImage
          ? `<figure class="a4-cover-frame">
              <img src="${escapeExportHtml(coverImage)}" alt="${titleEsc}" />
            </figure>`
          : ''
      }

      <div class="a4-tombstone-grid">
        <div>
          <span class="a4-tombstone-label">COMPONENTS</span>
          <span class="a4-tombstone-val">${escapeExportHtml(
            safeContent?.tombstone?.materials ||
              'Archival paper, silver-halide grain, editorial marginalia'
          )}</span>
        </div>
        <div>
          <span class="a4-tombstone-label">TEMPORAL</span>
          <span class="a4-tombstone-val">${escapeExportHtml(
            safeContent?.tombstone?.temporal_range || manifest.subtitle || 'Contemporary Continuum'
          )}</span>
        </div>
        <div>
          <span class="a4-tombstone-label">ORIGIN / PROVENANCE</span>
          <span class="a4-tombstone-val">${escapeExportHtml(
            safeContent?.tombstone?.source || 'Mimi Editorial Atelier'
          )} &middot; ${provenanceCode}</span>
        </div>
      </div>

      ${
        anchorTags.length > 0
          ? `<div class="a4-anchor-row">
              <span class="a4-tombstone-label">ARCHETYPE &amp; ANCHOR INDEX (${escapeExportHtml(
                safeContent?.archetype_identity || zine?.tone || 'Editorial Monograph'
              )})</span>
              <div class="a4-anchor-chips">
                ${anchorTags
                  .map((tag) => `<span class="a4-chip">${escapeExportHtml(tag)}</span>`)
                  .join('')}
              </div>
            </div>`
          : ''
      }

      ${renderPageFooter()}
    </section>`;

  const screenwritePageHtml =
    !isSinglePlateMode && screenwrite
      ? `
    <section class="a4-sheet">
      <div class="a4-kicker-emerald">PLATE 02 // SCREENWRITE &middot; DRAMATIC TREATMENT</div>
      <h2 class="a4-section-title">${escapeExportHtml(
        toEditorialTitleCase(screenwrite.sceneHeading)
      )}</h2>
      ${
        screenwrite.setting
          ? `<div class="a4-phase-label">${escapeExportHtml(screenwrite.setting)}</div>`
          : ''
      }

      ${
        screenwrite.imageUrl
          ? `<figure class="a4-plate-figure">
              <img src="${escapeExportHtml(screenwrite.imageUrl)}" alt="${escapeExportHtml(
                screenwrite.sceneHeading
              )}" />
            </figure>`
          : ''
      }

      <div class="a4-phase-block">
        <div class="a4-phase-label">STAGE ACTION &amp; BLOCKING</div>
        <p class="a4-phase-copy">${escapeExportHtml(screenwrite.action)}</p>
      </div>

      ${
        screenwrite.dialogue && screenwrite.dialogue.length > 0
          ? `<div class="a4-phase-block">
              <div class="a4-phase-label">DIALOGUE &amp; VOICE</div>
              ${screenwrite.dialogue
                .slice(0, 4)
                .map(
                  (d) => `<p class="a4-phase-copy"><strong>${escapeExportHtml(
                    d.character
                  )}${d.parenthetical ? ` (${escapeExportHtml(d.parenthetical)})` : ''}:</strong> &ldquo;${escapeExportHtml(d.line)}&rdquo;</p>`
                )
                .join('')}
            </div>`
          : ''
      }

      <div class="a4-output-spec">
        <div class="a4-phase-label">ATMOSPHERE // MIMI SCREENPLAY ENGINE</div>
        <p class="a4-phase-copy">${escapeExportHtml(
          screenwrite.sensoryAtmosphere ||
            `${allPlates.length} plates compiled with archival treatment continuity.`
        )}</p>
      </div>

      ${renderPageFooter()}
    </section>`
      : '';

  const platesHtml = platesToRender
    .map((plate, idx) => {
      const displayNum = isSinglePlateMode
        ? (options?.singlePlateIndex ?? 0) + 1
        : plate.plateNumber || idx + 1;
      const plateNumStr = String(displayNum).padStart(2, '0');
      const totalStr = String(allPlates.length || platesToRender.length).padStart(2, '0');
      const plateHeadline = escapeExportHtml(
        toEditorialTitleCase(plate.headline || `Untitled Plate ${plateNumStr}`)
      );
      const plateBody = escapeExportHtml(
        normalizeEditorialSentenceCase(plate.bodyCopy || '')
      );
      const plateSubhead = escapeExportHtml(
        plate.subhead || plate.plateCode || `PLATE_${plateNumStr}`
      );
      const citations = (plate.groundingCitations || []).slice(0, 3);

      return `
    <section class="a4-sheet a4-plate-sheet">
      ${
        plate.imageUrl
          ? `<figure class="a4-plate-figure">
              <img src="${escapeExportHtml(plate.imageUrl)}" alt="${plateHeadline}" />
            </figure>`
          : ''
      }

      <div class="a4-plate-header">
        <div class="a4-plate-tag-row">
          <span class="a4-plate-code">${escapeExportHtml(
            plate.plateCode || `PLATE_${plateNumStr}`
          )} // ${plateNumStr} OF ${totalStr}</span>
          <span class="a4-plate-sub">${plateSubhead}</span>
        </div>
        <h2 class="a4-plate-headline">${plateHeadline}</h2>
      </div>

      ${
        plate.epistemicSummary
          ? `<div class="a4-epistemic-line">${escapeExportHtml(plate.epistemicSummary)}</div>`
          : ''
      }

      <div class="a4-plate-commentary">
        <p>${plateBody}</p>
      </div>

      ${
        citations.length > 0
          ? `<div class="a4-plate-citations">
              ${citations
                .map(
                  (c) =>
                    `<div class="a4-citation-item"><span>[${escapeExportHtml(
                      c.sourceId || 'REF'
                    )}]</span> ${escapeExportHtml(c.sourceTitle)}</div>`
                )
                .join('')}
            </div>`
          : ''
      }

      ${renderPageFooter()}
    </section>`;
    })
    .join('\n');

  const currentStudiesPageHtml =
    !isSinglePlateMode && hasCurrentStudiesSheet
      ? `
    <section class="a4-sheet">
      ${
        semiotic
          ? `<div class="a4-semiotic-card">
              <div class="a4-kicker-emerald">SEMIOTIC TOUCHPOINTS</div>
              <ol class="a4-touchpoint-list">
                <li>
                  <span class="a4-num">01</span>
                  <div>
                    <strong>${escapeExportHtml(semiotic.object.title || '')}</strong>
                    <span> &mdash; ${escapeExportHtml(semiotic.object.description || '')}</span>
                  </div>
                </li>
                <li>
                  <span class="a4-num">02</span>
                  <div>
                    <strong>${escapeExportHtml(semiotic.lexicon.term || '')}</strong>
                    <span> (${escapeExportHtml(semiotic.lexicon.partOfSpeech || '')}) &mdash; ${escapeExportHtml(
                      semiotic.lexicon.definition || ''
                    )}</span>
                  </div>
                </li>
                <li>
                  <span class="a4-num">03</span>
                  <div>
                    <strong>${escapeExportHtml(semiotic.inquiry.fieldOrTopic || '')}</strong>
                    <span> &mdash; ${escapeExportHtml(semiotic.inquiry.guidingQuestion || '')}</span>
                  </div>
                </li>
              </ol>
            </div>`
          : ''
      }

      ${
        biosemiotics
          ? `<div class="a4-card-soft">
              <div class="a4-kicker-emerald">BIOSEMIOTICS &amp; SIGN PROCESS</div>
              <div class="a4-card-elevated">
                <h3 class="a4-section-heading">${escapeExportHtml(
                  biosemiotics.organismAnalogy || biosemiotics.concept || 'Biosemiotic Sign Translation'
                )}</h3>
                ${
                  biosemiotics.morphologicalPrinciple
                    ? `<div class="a4-phase-label">MORPHOLOGY: ${escapeExportHtml(
                        biosemiotics.morphologicalPrinciple
                      )}</div>`
                    : ''
                }
                <p class="a4-oracle-body">${escapeExportHtml(
                  [
                    biosemiotics.signClassification,
                    biosemiotics.editorialTranslation || biosemiotics.creativeApplication,
                  ]
                    .filter(Boolean)
                    .join(' — ')
                )}</p>
                ${
                  biosemiotics.ethicalGuardrailNote || biosemiotics.guardrailsNotice
                    ? `<div class="a4-audit-row">${escapeExportHtml(
                        biosemiotics.ethicalGuardrailNote || biosemiotics.guardrailsNotice || ''
                      )}</div>`
                    : ''
                }
              </div>
            </div>`
          : ''
      }

      ${
        mirrorSpecimen
          ? `<div class="a4-card-soft">
              <div class="a4-kicker-dark">OBSIDIAN MIRROR SPECIMEN</div>
              <div class="a4-card-elevated" style="margin-top: 8px;">
                <h3 class="a4-section-heading">${escapeExportHtml(
                  mirrorSpecimen.motifTitle || mirrorSpecimen.title
                )}</h3>
                <p class="a4-oracle-body">&ldquo;${escapeExportHtml(
                  mirrorSpecimen.reflectiveInterpretation
                )}&rdquo;</p>
              </div>
            </div>`
          : ''
      }

      ${
        showCelestial && celestial
          ? `<div class="a4-celestial-card">
              <div class="a4-celestial-head">
                <span class="a4-kicker-blue">&#9734; CELESTIAL CALIBRATION</span>
                <span class="a4-celestial-badge">${escapeExportHtml(
                  [celestial.sunSign, celestial.moonSign, celestial.risingSign]
                    .filter(Boolean)
                    .join(' / ')
                )}</span>
              </div>
              ${
                celestial.calculatedDataSummary
                  ? `<div class="a4-celestial-sub">${escapeExportHtml(celestial.calculatedDataSummary)}</div>`
                  : ''
              }
              <p class="a4-celestial-copy">&ldquo;${escapeExportHtml(
                celestial.scryThemeCrossover || celestial.temperamentSummary || ''
              )}&rdquo;</p>
            </div>`
          : ''
      }

      ${renderPageFooter()}
    </section>`
      : '';

  const closingPageHtml =
    !isSinglePlateMode && hasClosingSheet
      ? `
    <section class="a4-sheet">
      ${
        conclusionPlate
          ? `<div class="a4-card-soft">
              <div class="a4-kicker-emerald">CONCLUSION PLATE // EDITORIAL SYNTHESIS</div>
              <div class="a4-card-elevated">
                <h2 class="a4-section-heading">${escapeExportHtml(
                  toEditorialTitleCase(conclusionPlate.title)
                )}</h2>
                <p class="a4-oracle-body">${escapeExportHtml(
                  conclusionPlate.centralQuestionRevisited
                )}</p>
                ${
                  conclusionPlate.keyDiscoveries && conclusionPlate.keyDiscoveries.length > 0
                    ? `<ol class="a4-touchpoint-list" style="margin-top: 12px;">
                        ${conclusionPlate.keyDiscoveries
                          .slice(0, 4)
                          .map(
                            (disc, i) => `
                          <li>
                            <span class="a4-num">0${i + 1}</span>
                            <span>${escapeExportHtml(disc)}</span>
                          </li>`
                          )
                          .join('')}
                      </ol>`
                    : ''
                }
                ${
                  conclusionPlate.finalEditorialObservation
                    ? `<div class="a4-audit-row">&ldquo;${escapeExportHtml(
                        normalizeEditorialSentenceCase(conclusionPlate.finalEditorialObservation)
                      )}&rdquo;</div>`
                    : ''
                }
              </div>
            </div>`
          : ''
      }

      ${
        provocation
          ? `<div class="a4-provocation-block">
              <div class="a4-kicker-emerald">&#10022; MIMI&rsquo;S PROVOCATION</div>
              <p class="a4-provocation-quote">&ldquo;${escapeExportHtml(
                normalizeEditorialSentenceCase(provocation)
              )}&rdquo;</p>
            </div>`
          : ''
      }

      ${
        structuralConclusion
          ? `<div class="a4-output-spec">
              <div class="a4-phase-label">STRUCTURAL CONCLUSION</div>
              <p class="a4-phase-copy">${escapeExportHtml(
                normalizeEditorialSentenceCase(structuralConclusion)
              )}</p>
            </div>`
          : ''
      }

      ${
        seedPrompt
          ? `<div class="a4-debris-card">
              <div class="a4-debris-kicker">SEED_TRACE // DEBRIS ANCHOR</div>
              <blockquote class="a4-debris-text">&ldquo;${escapeExportHtml(
                seedPrompt
              )}&rdquo;</blockquote>
            </div>`
          : ''
      }

      ${
        referenceLedger.length > 0 || intel || blueprint || docSources.length > 0
          ? `<div class="a4-ledger-box">
              <div class="a4-phase-label">Editorial Blueprint &amp; Epistemic Ledger</div>
              ${
                blueprint
                  ? `<p class="a4-ledger-note"><strong>Register (${blueprint.actCount} Acts):</strong> ${escapeExportHtml(
                      blueprint.editorialRegister
                    )}</p>`
                  : ''
              }
              ${
                intel?.clusters && intel.clusters.length > 0
                  ? `<div style="margin-top: 6px;">
                      <div class="a4-phase-label" style="margin-bottom: 3px;">CLUSTER RELATIONSHIPS</div>
                      <ul class="a4-ledger-list">${intel.clusters
                        .slice(0, 4)
                        .map((cl) => {
                          const label = cl.name || (cl as any).clusterName || cl.clusterId;
                          const summary =
                            cl.subtitle ||
                            cl.definition ||
                            (cl as any).editorialTakeaway ||
                            '';
                          return `<li><strong>${escapeExportHtml(label)}${
                            summary ? ':' : ''
                          }</strong> ${escapeExportHtml(summary)}</li>`;
                        })
                        .join('')}</ul>
                    </div>`
                  : ''
              }
              ${
                docSources.length > 0
                  ? `<div style="margin-top: 6px;">
                      <div class="a4-phase-label" style="margin-bottom: 3px;">DOCUMENTARY SOURCE PROVENANCE</div>
                      <ul class="a4-ledger-list">${docSources
                        .slice(0, 5)
                        .map(
                          (s) =>
                            `<li>[${escapeExportHtml(s.sourceId)}] ${escapeExportHtml(
                              s.title
                            )}${s.uri ? ` (${escapeExportHtml(s.uri)})` : ''}</li>`
                        )
                        .join('')}</ul>
                    </div>`
                  : referenceLedger.length > 0
                  ? `<div style="margin-top: 6px;">
                      <div class="a4-phase-label" style="margin-bottom: 3px;">REFERENCE LEDGER</div>
                      <ul class="a4-ledger-list">${referenceLedger
                        .slice(0, 4)
                        .map(
                          (r) =>
                            `<li>[${escapeExportHtml(r.domain || 'REF')}] ${escapeExportHtml(
                              r.title
                            )}${r.uri ? ` (${escapeExportHtml(r.uri)})` : ''}</li>`
                        )
                        .join('')}</ul>
                    </div>`
                  : ''
              }
            </div>`
          : ''
      }

      ${renderPageFooter()}
    </section>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${titleEsc} — Mimi::you A4 Archival Monograph</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,300;1,400;1,500;1,600&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: ${printPageSizeCss};
      margin: 14mm 16mm;
    }
    *, *::before, *::after {
      box-sizing: border-box;
      font-variant-ligatures: none;
      font-feature-settings: "liga" 0, "clig" 0, "dlig" 0;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #F4F2EE;
      color: #141413;
      font-family: 'Cormorant Garamond', Georgia, serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .a4-sheet {
      position: relative;
      overflow: hidden;
      width: 100%;
      max-width: ${printSheetMaxWidth};
      margin: 24px auto;
      padding: ${printSheetPadding};
      background: #FFFFFF;
      border: 1px solid #EAE6DF;
      display: flex;
      flex-direction: column;
      gap: 18px;
      font-family: ${printBodyFont};
      line-height: ${printLineHeight};
      break-inside: avoid;
      page-break-inside: avoid;
      break-after: page;
      page-break-after: always;
    }
    .a4-watermark-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      user-select: none;
      z-index: 20;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .a4-watermark-grid {
      position: absolute;
      inset: -25%;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      align-items: center;
      justify-items: center;
      gap: 110px 72px;
      transform: rotate(-28deg);
    }
    .a4-watermark-mark {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-weight: 500;
      font-size: 46px;
      letter-spacing: 0.08em;
      color: rgba(20, 20, 19, 0.075);
      text-shadow: 0 0 1px rgba(255, 255, 255, 0.35);
      white-space: nowrap;
    }
    .a4-watermark-stamp {
      position: absolute;
      right: 16px;
      bottom: 42px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 8px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: rgba(13, 122, 83, 0.45);
    }
    .a4-sheet:last-of-type {
      break-after: auto;
      page-break-after: auto;
    }
    @media print {
      html, body {
        background: #FFFFFF !important;
      }
      button, nav, .no-print {
        display: none !important;
      }
      .a4-sheet {
        max-width: none;
        width: 100%;
        min-height: auto;
        margin: 0;
        padding: ${presentationTokens.spacing.printPaddingMm};
        border: none;
        justify-content: space-between;
      }
    }
    .a4-eyebrow-row {
      display: flex;
      align-items: center;
      gap: 12px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: #78746D;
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
      font-size: 40px;
      line-height: 1.06;
      letter-spacing: -0.01em;
      text-transform: uppercase;
      text-align: ${printTitleAlign};
      color: #141413;
      overflow-wrap: break-word;
    }
    .a4-strategic-box {
      border-left: 3px solid #109E6C;
      background: #F6FAF8;
      padding: 18px 22px;
      border-radius: 0 12px 12px 0;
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
      font-size: 18px;
      line-height: 1.55;
      color: #262523;
    }
    .a4-mirror-quote {
      margin: 0;
      font-style: italic;
      font-size: 15px;
      line-height: 1.6;
      color: #6E6A63;
    }
    .a4-cover-frame {
      margin: 0;
      width: 100%;
      max-height: ${printCoverHeight + 24}px;
      overflow: hidden;
      border-radius: 12px;
      border: 1px solid #E5E0D8;
      background: #FAF8F5;
    }
    .a4-cover-frame img {
      width: 100%;
      height: ${printCoverHeight}px;
      object-fit: cover;
      display: block;
    }
    .a4-tombstone-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
      padding-top: 12px;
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
      font-style: italic;
      font-size: 13px;
      color: #141413;
      overflow-wrap: anywhere;
    }
    .a4-card-soft {
      background: #FAF8F5;
      border: 1px solid #EAE6DF;
      border-radius: 16px;
      padding: 20px;
    }
    .a4-card-elevated {
      background: #FFFFFF;
      border: 1px solid #EAE6DF;
      border-radius: 12px;
      padding: 20px;
    }
    .a4-oracle-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
    }
    .a4-section-heading {
      margin: 0 0 8px 0;
      font-style: italic;
      font-weight: 400;
      font-size: 24px;
      color: #141413;
    }
    .a4-oracle-body {
      margin: 0;
      font-style: italic;
      font-size: 15px;
      line-height: 1.55;
      color: #3A3835;
    }
    .a4-emblem {
      font-size: 26px;
      color: #D8D3CA;
      line-height: 1;
      flex-shrink: 0;
    }
    .a4-audit-row {
      margin-top: 14px;
      padding-top: 10px;
      border-top: 1px solid #EFECE6;
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #78746D;
    }
    .a4-celestial-card {
      border: 1px solid #D9E4F7;
      background: #F7FAFF;
      border-radius: 16px;
      padding: 18px 20px;
    }
    .a4-celestial-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 6px;
    }
    .a4-kicker-blue {
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      font-weight: 600;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #2563EB;
    }
    .a4-celestial-badge {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #1E40AF;
      background: #E8F0FE;
      padding: 3px 8px;
      border-radius: 999px;
    }
    .a4-celestial-sub {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #3B82F6;
      margin-bottom: 8px;
    }
    .a4-celestial-copy {
      margin: 0;
      font-style: italic;
      font-size: 15px;
      line-height: 1.55;
      color: #262523;
    }
    .a4-semiotic-card {
      border: 1px solid #C8EBDD;
      background: #F4FBF8;
      border-radius: 14px;
      padding: 18px 20px;
    }
    .a4-touchpoint-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .a4-touchpoint-list li {
      display: flex;
      align-items: baseline;
      gap: 12px;
      font-style: italic;
      font-size: 15px;
      line-height: 1.45;
      color: #262523;
    }
    .a4-num {
      font-family: 'JetBrains Mono', monospace;
      font-style: normal;
      font-size: 9.5px;
      font-weight: 600;
      color: #0D7A53;
      flex-shrink: 0;
    }
    .a4-plate-sheet {
      background: #FAF8F5;
    }
    .a4-plate-figure {
      margin: 0;
      width: 100%;
      background: #FFFFFF;
      padding: 10px;
      border: 1px solid #E5E0D8;
      border-radius: 10px;
    }
    .a4-plate-figure img {
      width: 100%;
      max-height: 410px;
      object-fit: cover;
      border-radius: 6px;
      display: block;
    }
    .a4-plate-header {
      padding-top: 4px;
    }
    .a4-plate-tag-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid #E5E0D8;
      padding-bottom: 8px;
      margin-bottom: 10px;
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
      font-style: italic;
      font-weight: 400;
      font-size: 30px;
      line-height: 1.12;
      text-transform: uppercase;
      color: #141413;
      overflow-wrap: break-word;
    }
    .a4-epistemic-line {
      font-family: 'JetBrains Mono', monospace;
      font-size: 9.5px;
      color: #0D7A53;
      line-height: 1.45;
    }
    .a4-plate-commentary {
      border-left: 2px solid #D8D3CA;
      padding-left: 16px;
    }
    .a4-plate-commentary p {
      margin: 0;
      font-style: italic;
      font-size: 16.5px;
      line-height: 1.62;
      color: #2B2A28;
    }
    .a4-plate-citations {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .a4-citation-item {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      color: #524E48;
      background: #FFFFFF;
      border: 1px solid #E5E0D8;
      padding: 4px 8px;
      border-radius: 6px;
    }
    .a4-kicker-dark {
      font-family: 'JetBrains Mono', monospace;
      font-size: 9.5px;
      font-weight: 600;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: #141413;
    }
    .a4-section-title {
      margin: 0;
      font-style: italic;
      font-weight: 400;
      font-size: 34px;
      color: #141413;
    }
    .a4-phase-block {
      border-top: 1px solid #E5E0D8;
      padding-top: 14px;
    }
    .a4-phase-label {
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #78746D;
      margin-bottom: 6px;
    }
    .a4-phase-title {
      margin: 0 0 6px 0;
      font-style: italic;
      font-weight: 400;
      font-size: 22px;
      color: #141413;
    }
    .a4-phase-copy {
      margin: 0 0 6px 0;
      font-style: italic;
      font-size: 15px;
      line-height: 1.55;
      color: #4A4742;
    }
    .a4-output-spec {
      border: 1px solid #D8D3CA;
      background: #FAF8F5;
      border-radius: 18px;
      padding: 20px 22px;
    }
    .a4-debris-card {
      border: 1px solid #EAE6DF;
      background: #FAF8F5;
      border-radius: 18px;
      padding: 22px 26px;
    }
    .a4-debris-kicker {
      text-align: center;
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: #78746D;
      margin-bottom: 12px;
    }
    .a4-debris-text {
      margin: 0;
      font-style: italic;
      font-size: 15.5px;
      line-height: 1.6;
      color: #3A3835;
    }
    .a4-provocation-block {
      text-align: center;
      padding: 18px 12px;
      border-top: 1px solid #EAE6DF;
    }
    .a4-provocation-block .a4-kicker-emerald {
      justify-content: center;
    }
    .a4-provocation-quote {
      margin: 0;
      font-style: italic;
      font-size: 22px;
      line-height: 1.45;
      color: #141413;
    }
    .a4-ledger-box {
      border-top: 1px solid #EAE6DF;
      padding-top: 12px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 9px;
      color: #524E48;
    }
    .a4-ledger-note {
      margin: 0 0 6px 0;
    }
    .a4-ledger-list {
      margin: 0;
      padding-left: 16px;
    }
    .a4-footer {
      margin-top: auto;
      padding-top: 12px;
      border-top: 1px solid #EFECE6;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      letter-spacing: 0.12em;
      color: #78746D;
    }
    .a4-footer-url {
      overflow-wrap: anywhere;
    }
    .a4-footer-meta {
      white-space: nowrap;
    }
    .a4-anchor-row {
      padding-top: 8px;
      border-top: 1px dashed #E5E0D8;
    }
    .a4-anchor-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 4px;
    }
    .a4-chip {
      font-style: italic;
      font-size: 11px;
      color: #262523;
      background: #FAF8F5;
      border: 1px solid #E5E0D8;
      padding: 2px 9px;
      border-radius: 999px;
    }
  </style>
</head>
<body>
  ${coverPageHtml}
  ${screenwritePageHtml}
  ${platesHtml}
  ${currentStudiesPageHtml}
  ${closingPageHtml}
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
    .story-foot { margin-top: auto; border-top: 1px solid #E5E0D8; padding-top: 10px; color: #0D7A53; font-weight: 600; }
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
  const readerPath = manifest.visibility === 'unlisted'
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
      ? { width: '405', height: '720' }
      : aspect === '3:4'
      ? { width: '540', height: '720' }
      : { width: '100%', height: '680' };

  const iframeHtml = `<iframe src="${embedUrl}" width="${dimensions.width}" height="${dimensions.height}" frameborder="0" allowfullscreen loading="lazy" title="${escapeExportHtml(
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

/**
 * Renders a single editorial Plate (A4 / US Letter, Portrait or Landscape) or
 * Story card (9:16 Portrait or 16:9 Landscape) to a downloadable PNG blob.
 */
export async function renderPlateToPngBlob(params: {
  plate: PublicationPlateItem;
  totalPlates: number;
  zineTitle: string;
  userHandle?: string;
  provenanceCode?: string;
  format: 'plate-a4' | '9:16';
  paperSize?: ExportPaperSize;
  orientation?: ExportOrientation;
}): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const dims = resolveExportDimensions({
    format: params.format,
    paperSize: params.paperSize,
    orientation: params.orientation,
  });
  const isVertical9x16 = params.format === '9:16' && dims.orientation === 'portrait';
  const isLandscape = dims.orientation === 'landscape';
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

  // Porcelain paper surface
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, width, height);

  const pad = isVertical9x16 ? 76 : isLandscape ? 72 : 88;
  const innerW = width - pad * 2;

  // Inner archival card border
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(pad - 24, pad - 24, innerW + 48, height - (pad - 24) * 2);
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad - 24, pad - 24, innerW + 48, height - (pad - 24) * 2);

  // Top Header Row
  const numStr = String(params.plate.plateNumber).padStart(2, '0');
  const totalStr = String(params.totalPlates).padStart(2, '0');
  ctx.fillStyle = '#6E6A63';
  ctx.font = `600 ${isVertical9x16 ? 20 : 21}px "JetBrains Mono", monospace`;
  ctx.fillText(
    `${toEditorialTitleCase(params.zineTitle).slice(0, isLandscape ? 48 : 34).toUpperCase()}`,
    pad,
    pad + 26
  );
  const rightMeta = `PLATE_${numStr} / ${totalStr}`;
  const rightMetaW = ctx.measureText(rightMeta).width;
  ctx.fillStyle = '#0D7A53';
  ctx.fillText(rightMeta, pad + innerW - rightMetaW, pad + 26);

  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, pad + 48);
  ctx.lineTo(pad + innerW, pad + 48);
  ctx.stroke();

  const footY = height - pad - 18;
  const contentTop = pad + 78;
  const contentBottom = footY - 62;

  if (isLandscape) {
    // Two-column archival horizontal gallery spread
    const gutter = 56;
    const leftW = Math.round(innerW * 0.54);
    const rightX = pad + leftW + gutter;
    const rightW = innerW - leftW - gutter;
    const imgHeight = Math.max(420, contentBottom - contentTop);

    ctx.fillStyle = '#141413';
    ctx.fillRect(pad, contentTop, leftW, imgHeight);

    if (params.plate.imageUrl) {
      const img = await loadCanvasImage(params.plate.imageUrl);
      if (img) {
        drawCoverImage(ctx, img, pad, contentTop, leftW, imgHeight);
      }
    } else {
      ctx.fillStyle = '#E5E0D8';
      ctx.font = `italic 40px "Cormorant Garamond", Georgia, serif`;
      ctx.fillText(
        toEditorialTitleCase(params.plate.headline || 'Archival Plate').slice(0, 28),
        pad + 42,
        contentTop + imgHeight / 2
      );
    }

    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, contentTop, leftW, imgHeight);

    // Right Editorial Column
    let cursorY = contentTop + 26;
    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 19px "JetBrains Mono", monospace';
    ctx.fillText(
      (params.plate.subhead || params.plate.plateCode || `PLATE_${numStr}`)
        .toUpperCase()
        .slice(0, 38),
      rightX,
      cursorY
    );
    cursorY += 54;

    const headlineText = toEditorialTitleCase(params.plate.headline || 'Untitled Plate');
    const headlineLines = wrapEditorialLines(headlineText, 24, 4);
    ctx.fillStyle = '#141413';
    ctx.font = 'italic 400 52px "Cormorant Garamond", Georgia, serif';
    for (const line of headlineLines) {
      ctx.fillText(line, rightX, cursorY);
      cursorY += 58;
    }

    cursorY += 20;

    const maxBodyLines = Math.max(4, Math.min(12, Math.floor((contentBottom - cursorY) / 40)));
    const bodyLines = wrapEditorialLines(
      normalizeEditorialSentenceCase(params.plate.bodyCopy || ''),
      36,
      maxBodyLines
    );
    if (bodyLines.length > 0) {
      const bodyBlockHeight = bodyLines.length * 40;
      ctx.fillStyle = '#109E6C';
      ctx.fillRect(rightX, cursorY - 22, 5, Math.max(36, bodyBlockHeight));
      ctx.fillStyle = '#2B2A28';
      ctx.font = 'italic 400 30px "Cormorant Garamond", Georgia, serif';
      for (const bLine of bodyLines) {
        ctx.fillText(bLine, rightX + 24, cursorY);
        cursorY += 40;
      }
    }
    void rightW;
  } else {
    // Portrait Archival Layout (A4 / Letter / 9:16)
    const imgTop = contentTop;
    const imgHeight = isVertical9x16
      ? 940
      : Math.round((contentBottom - contentTop) * 0.56);
    ctx.fillStyle = '#141413';
    ctx.fillRect(pad, imgTop, innerW, imgHeight);

    if (params.plate.imageUrl) {
      const img = await loadCanvasImage(params.plate.imageUrl);
      if (img) {
        drawCoverImage(ctx, img, pad, imgTop, innerW, imgHeight);
      }
    } else {
      ctx.fillStyle = '#E5E0D8';
      ctx.font = `italic 40px "Cormorant Garamond", Georgia, serif`;
      ctx.fillText(
        toEditorialTitleCase(params.plate.headline || 'Archival Plate'),
        pad + 48,
        imgTop + imgHeight / 2
      );
    }

    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, imgTop, innerW, imgHeight);

    // Kicker
    let cursorY = imgTop + imgHeight + 54;
    ctx.fillStyle = '#0D7A53';
    ctx.font = `600 ${isVertical9x16 ? 21 : 22}px "JetBrains Mono", monospace`;
    ctx.fillText(
      (params.plate.subhead || params.plate.plateCode || `PLATE_${numStr}`).toUpperCase(),
      pad,
      cursorY
    );
    cursorY += 54;

    // Headline
    const headlineText = toEditorialTitleCase(params.plate.headline || 'Untitled Plate');
    const headlineLines = wrapEditorialLines(headlineText, isVertical9x16 ? 28 : 34, 3);
    ctx.fillStyle = '#141413';
    ctx.font = `italic 400 ${isVertical9x16 ? 56 : 56}px "Cormorant Garamond", Georgia, serif`;
    for (const line of headlineLines) {
      ctx.fillText(line, pad, cursorY);
      cursorY += 62;
    }

    cursorY += 16;

    // Left-ruled Commentary Body
    const maxBodyLines = Math.max(
      3,
      Math.min(isVertical9x16 ? 8 : 9, Math.floor((contentBottom - cursorY) / 42))
    );
    const bodyLines = wrapEditorialLines(
      normalizeEditorialSentenceCase(params.plate.bodyCopy || ''),
      isVertical9x16 ? 48 : 56,
      maxBodyLines
    );
    const bodyBlockHeight = bodyLines.length * 42;
    if (bodyLines.length > 0) {
      ctx.fillStyle = '#109E6C';
      ctx.fillRect(pad, cursorY - 24, 5, Math.max(36, bodyBlockHeight));
      ctx.fillStyle = '#2B2A28';
      ctx.font = `italic 400 ${isVertical9x16 ? 32 : 32}px "Cormorant Garamond", Georgia, serif`;
      for (const bLine of bodyLines) {
        ctx.fillText(bLine, pad + 26, cursorY);
        cursorY += 42;
      }
    }
  }

  // Footer Provenance
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, footY - 38);
  ctx.lineTo(pad + innerW, footY - 38);
  ctx.stroke();

  ctx.fillStyle = '#6E6A63';
  ctx.font = `500 19px "JetBrains Mono", monospace`;
  ctx.fillText(
    `MIMI::YOU // @${params.userHandle || 'subject_01'}`,
    pad,
    footY
  );
  const prov = (params.provenanceCode || 'NM-001').toUpperCase();
  const provW = ctx.measureText(prov).width;
  ctx.fillStyle = '#0D7A53';
  ctx.fillText(prov, pad + innerW - provW, footY);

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

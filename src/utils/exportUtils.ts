import { PublicationEditionManifest, ZineMetadata } from '../types';
import {
  isPublishableCelestialPlate,
  sanitizeCelestialPlateForPublication,
} from './celestialProvider';
import {
  isDocumentarySupportingSource,
  sanitizeResearchIntelligenceProvenance,
  sanitizeZineProvenanceAndCitations,
} from './zineResearchIntelligence';
import { normalizeEditorialSentenceCase, toEditorialTitleCase } from './zineLogic';
import { buildArchivalPrintPagesPlan } from './zineReaderHelpers';
import {
  buildA4ArchivalMonographHtml,
  buildVertical9x16DeckHtml,
  normalizeExportSlug,
  printHtmlInHiddenIframe,
  renderPlateToPngBlob,
  resolveExportPlatesWithImages,
} from './exportRenderer';
import {
  buildPublicPublicationJsonLd,
  CanonicalPublicationJsonLd,
  evaluateSemanticEditionEligibility,
} from './semanticGraph';
import {
  createPngExportAsset,
  distributePngAssets,
  ExportFormatMode,
  ExportOrientation,
  ExportPaperSize,
  ExportSocialAspect,
  ExportVisualTheme,
  openPngExportConfigurator,
  PngExportAsset,
  resolveExportDimensions,
  sanitizePngFilename,
} from './pngExportEngine';
import {
  buildZinePrintReadyPdf,
  distributePdfAsset,
  openPdfExportConfigurator,
  PdfDistributionOutcome,
  PdfLayoutPreset,
  PdfOrientation,
  PdfPaperSize,
  PdfTheme,
} from './pdfExportEngine';
import {
  buildSocialPostCaption,
  buildZineSocialShareSpec,
  openSocialCarouselPack,
} from './socialShareCard9x16';

/**
 * High-Fidelity Export Utility
 * Generates sanitized, provenance-verified Markdown, JSON, XHTML, and Print/PDF exports
 * preserving EditorialBlueprint, ResearchIntelligence, InformationStacks, source provenance,
 * epistemic summaries, and cluster relationships while stripping unsupported sourceIds.
 */

export function buildSanitizedZineJsonManifest(
  zine: ZineMetadata,
  canonicalUrl?: string
) {
  const safeContent = sanitizeZineProvenanceAndCitations({
    ...zine.content,
    celestialCalibration: sanitizeCelestialPlateForPublication(
      zine.content.celestialCalibration
    ),
  });

  return {
    manifestVersion: '1.1.0',
    canonicalNamespace:
      canonicalUrl || `https://www.mimi.you/z/${zine.slug || zine.id}`,
    exportedAt: new Date().toISOString(),
    metadata: {
      id: zine.id,
      title: zine.title,
      tone: zine.tone,
      userHandle: zine.userHandle,
      revisionNumber: zine.revisionNumber || 1,
      timestamp: zine.timestamp,
    },
    editorialBlueprint:
      safeContent.editorialBlueprint ||
      safeContent.researchIntelligence?.blueprint,
    researchIntelligence: safeContent.researchIntelligence,
    content: safeContent,
  };
}

export function buildSanitizedEditionManifestJson(
  manifest: PublicationEditionManifest
): PublicationEditionManifest {
  const safeIntel = manifest.researchIntelligence
    ? sanitizeResearchIntelligenceProvenance(manifest.researchIntelligence)
    : undefined;
  const validDocIds = new Set(
    (safeIntel?.sources || [])
      .filter(isDocumentarySupportingSource)
      .map((s) => s.sourceId)
  );

  return {
    ...manifest,
    researchIntelligence: safeIntel,
    editorialBlueprint: manifest.editorialBlueprint || safeIntel?.blueprint,
    plates: (manifest.plates || []).map((pl) => ({
      ...pl,
      groundingCitations: pl.groundingCitations
        ? pl.groundingCitations.filter((c) => {
            if (c.sourceId) {
              return validDocIds.has(c.sourceId);
            }
            return (
              c.verificationStatus === 'verified_external' &&
              Boolean(c.pageOrUrl)
            );
          })
        : undefined,
    })),
  };
}

export function buildSemanticEditionJsonLdExport(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  isPersisted: boolean;
}): CanonicalPublicationJsonLd {
  return buildPublicPublicationJsonLd({
    manifest: params.manifest,
    zine: params.zine,
    visibility: params.manifest.visibility,
    isPersisted: params.isPersisted,
    slug: params.manifest.slug || params.zine?.slug,
  });
}

export function downloadSemanticEditionJsonLd(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  isPersisted: boolean;
}): { ok: boolean; canonicalUrl?: string; error?: string } {
  const eligibility = evaluateSemanticEditionEligibility({
    visibility: params.manifest.visibility,
    slug: params.manifest.slug || params.zine?.slug,
    isPersisted: params.isPersisted,
    publishedUrl: params.manifest.publishedUrl,
    title: params.manifest.title || params.zine?.title,
  });
  if (!eligibility.eligible || !eligibility.canonicalSlug || !eligibility.canonicalUrl) {
    return {
      ok: false,
      error: eligibility.reasons[0] || 'Edition is not eligible for public semantic JSON-LD export.',
    };
  }
  const graph = buildSemanticEditionJsonLdExport(params);
  downloadBlob(
    JSON.stringify(graph, null, 2),
    `mimi_semantic_${eligibility.canonicalSlug}.jsonld`,
    'application/ld+json;charset=utf-8'
  );
  return { ok: true, canonicalUrl: eligibility.canonicalUrl };
}

export function buildZineMarkdownExport(
  zine: ZineMetadata,
  canonicalUrl?: string
): string {
  const safeContent = sanitizeZineProvenanceAndCitations(zine.content);
  const intel = safeContent.researchIntelligence;
  const blueprint = safeContent.editorialBlueprint || intel?.blueprint;
  const lines: string[] = [];

  lines.push('---');
  lines.push(`title: "${zine.title.replace(/"/g, '\\"')}"`);
  lines.push(`author: "@${zine.userHandle || 'subject_01'}"`);
  lines.push(`revision: ${zine.revisionNumber || 1}`);
  lines.push(`frequency: "${zine.tone}"`);
  lines.push(`date: "${new Date(zine.timestamp || Date.now()).toISOString().slice(0, 10)}"`);
  if (canonicalUrl) {
    lines.push(`canonical: "${canonicalUrl}"`);
  }
  lines.push('---');
  lines.push('');
  lines.push(`# ${toEditorialTitleCase(zine.title)}`);
  lines.push('');
  if (safeContent.archetype_identity) {
    lines.push(`*${safeContent.archetype_identity}*`);
    lines.push('');
  }
  lines.push(`> "${normalizeEditorialSentenceCase(safeContent.oracular_mirror)}"`);
  lines.push('');

  if (safeContent.tombstone) {
    lines.push('## Accession Tombstone');
    lines.push(`- **Title**: ${safeContent.tombstone.title}`);
    lines.push(`- **Temporal Range**: ${safeContent.tombstone.temporal_range}`);
    lines.push(`- **Materials**: ${safeContent.tombstone.materials}`);
    lines.push(`- **Origin**: ${safeContent.tombstone.source}`);
    lines.push(`- **Note**: ${safeContent.tombstone.accession_note}`);
    lines.push('');
  }

  lines.push('## Expanded Reflection');
  lines.push(normalizeEditorialSentenceCase(safeContent.expanded_reflection || ''));
  lines.push('');

  if (blueprint || intel) {
    lines.push('## Editorial Blueprint & Research Intelligence');
    if (blueprint) {
      lines.push(`- **Planned Acts**: ${blueprint.actCount}`);
      lines.push(`- **Editorial Register**: ${blueprint.editorialRegister}`);
      if (blueprint.instrumentBriefs?.actsArc?.length) {
        lines.push(
          `- **Narrative Arc**: ${blueprint.instrumentBriefs.actsArc.join(' -> ')}`
        );
      }
    }
    if (intel) {
      lines.push(`- **Knowledge Domains**: ${intel.knowledgeDomains.join(' · ')}`);
      lines.push(`- **Synthesis Mode**: ${intel.synthesisMode}`);
      if (intel.inquiryProfile || intel.evidenceDensity) {
        lines.push(
          `- **Scope & Evidence Density**: ${intel.inquiryProfile || 'domain_specific'} / ${intel.evidenceDensity || 'moderate'}`
        );
      }
      lines.push(`- **Editorial Synthesis**: ${intel.editorialSynthesis}`);
    }
    lines.push('');
  }

  safeContent.pages.forEach((page, idx) => {
    lines.push(
      `### Plate 0${idx + 1}: ${toEditorialTitleCase(page.headline || 'Untitled Plate')}`
    );
    if (page.subhead) lines.push(`*${page.subhead}*`);
    lines.push('');
    if (page.epistemicSummary) {
      lines.push(`- **Epistemic Summary**: ${page.epistemicSummary}`);
    }
    if (page.informationStackIds?.length) {
      lines.push(`- **Information Stacks**: ${page.informationStackIds.join(', ')}`);
    }
    if (page.epistemicSummary || page.informationStackIds?.length) {
      lines.push('');
    }
    if (page.bodyCopy) {
      lines.push(normalizeEditorialSentenceCase(page.bodyCopy));
      lines.push('');
    }
    if (page.imagePrompt) {
      lines.push(`> **Visual Directive**: ${page.imagePrompt}`);
      lines.push('');
    }
    if (page.groundingCitations && page.groundingCitations.length > 0) {
      lines.push('**Plate Citations:**');
      page.groundingCitations.forEach((cite) => {
        const refTarget = cite.pageOrUrl ? ` (${cite.pageOrUrl})` : '';
        lines.push(
          `- [${cite.sourceId || 'verified'}] **${cite.sourceTitle}**${refTarget} — "${cite.citationText}"`
        );
      });
      lines.push('');
    }
    lines.push('---');
    lines.push('');
  });

  if (intel && intel.informationStacks.length > 0) {
    lines.push('## Evidence-Backed Information Stacks');
    intel.informationStacks.forEach((st) => {
      lines.push(`### [${st.stackId}] ${st.title} (Cluster: ${st.clusterId})`);
      st.claims.forEach((cl) => {
        const citeSuffix =
          cl.citationIds.length > 0 ? ` [cites: ${cl.citationIds.join(', ')}]` : '';
        const overreachTag = cl.exceedsEvidence ? ' [FLAGGED: EXCEEDS EVIDENCE]' : '';
        lines.push(
          `- **[${cl.epistemicLevel}]**${overreachTag} ${cl.statement}${citeSuffix}`
        );
      });
      lines.push(`- *Evidence Limitations*: ${st.evidenceLimitations}`);
      lines.push('');
    });
  }

  if (intel && intel.relationships.length > 0) {
    lines.push('## Conceptual Cluster Relationships');
    intel.relationships.forEach((rel) => {
      lines.push(
        `- **${rel.fromClusterId} --(${rel.relationType})--> ${rel.toClusterId}**: ${rel.tensionSummary}`
      );
    });
    lines.push('');
  }

  if (intel) {
    const docSources = intel.sources.filter(isDocumentarySupportingSource);
    lines.push('## Documentary Source Provenance');
    if (docSources.length > 0) {
      docSources.forEach((src) => {
        const uriPart = src.uri ? ` — ${src.uri}` : '';
        lines.push(
          `- **[${src.sourceId}]** ${src.title} (${src.retrievalStatus || src.retrievalMethod} · ${src.verificationStatus})${uriPart}`
        );
      });
    } else {
      lines.push(
        '- *No verified external or user-supplied documentary sources recorded for this issue.*'
      );
    }
    lines.push('');
  }

  if (safeContent.semioticTouchpoints) {
    const st = safeContent.semioticTouchpoints;
    lines.push('## Semiotic Touchpoints');
    lines.push(`### 01 / OBJECT: ${st.object.title}`);
    lines.push(`- Category: ${st.object.category}`);
    lines.push(`- Provenance: ${st.object.provenanceOrPrice || 'N/A'}`);
    lines.push(`- Description: ${st.object.description}`);
    if (st.object.sourceUri) lines.push(`- Reference: ${st.object.sourceUri}`);
    lines.push('');
    lines.push(`### 02 / LEXICON: ${st.lexicon.term}`);
    lines.push(`- ${st.lexicon.partOfSpeech} | ${st.lexicon.etymologyOrCadence}`);
    lines.push(`- Definition: ${st.lexicon.definition}`);
    lines.push(`- Contextual Citation: ${st.lexicon.contextualUsage}`);
    lines.push('');
    lines.push(`### 03 / INQUIRY: ${st.inquiry.fieldOrTopic}`);
    lines.push(`- Guiding Question: ${st.inquiry.guidingQuestion}`);
    lines.push(`- Suggested Scry Query: \`${st.inquiry.suggestedScryQuery}\``);
    lines.push('');
  }

  if (
    safeContent.marketResearchPlate &&
    safeContent.marketResearchPlate.includedInPublication !== false
  ) {
    const mkt = safeContent.marketResearchPlate;
    lines.push(`## ${mkt.title || `Market & Competitor Brief: ${mkt.subject}`}`);
    lines.push(`*As of ${mkt.asOfDate} · Google Search Grounded*`);
    lines.push('');
    if (mkt.executiveSummary) {
      lines.push(mkt.executiveSummary);
      lines.push('');
    }
    if (Array.isArray(mkt.citedFacts) && mkt.citedFacts.length > 0) {
      lines.push('### Cited Facts');
      mkt.citedFacts.forEach((fact, idx) => {
        const cites = fact.sourceIndices?.map((n) => `[${n}]`).join(' ') || '';
        lines.push(
          `${idx + 1}. ${fact.metric ? `**${fact.metric}** — ` : ''}${fact.claim}${cites ? ` ${cites}` : ''}`
        );
      });
      lines.push('');
    }
    if (Array.isArray(mkt.comparisonTable?.rows) && mkt.comparisonTable.rows.length > 0) {
      lines.push('### Competitor Comparison');
      lines.push('| Company | Positioning | Pricing & Model | Core Strength | Vulnerability | Recent Move |');
      lines.push('| --- | --- | --- | --- | --- | --- |');
      mkt.comparisonTable.rows.forEach((row) => {
        lines.push(
          `| ${row.name} | ${row.positioning} | ${row.pricingOrModel} | ${row.keyStrength} | ${row.keyVulnerability} | ${row.recentMove} |`
        );
      });
      lines.push('');
    }
    if (Array.isArray(mkt.recentNews) && mkt.recentNews.length > 0) {
      lines.push('### Recent News');
      mkt.recentNews.forEach((item) => {
        const meta = [item.date, item.publisher].filter(Boolean).join(' · ');
        const title = item.url ? `[${item.headline}](${item.url})` : item.headline;
        lines.push(`- **${title}**${meta ? ` (${meta})` : ''}: ${item.summary}`);
      });
      lines.push('');
    }
    if (Array.isArray(mkt.sources) && mkt.sources.length > 0) {
      lines.push('### Sources');
      mkt.sources.forEach((src, idx) => {
        lines.push(`[${idx + 1}] ${src.title} — ${src.url}`);
      });
      lines.push('');
    }
  }

  if (isPublishableCelestialPlate(safeContent.celestialCalibration)) {
    const cel = safeContent.celestialCalibration!;
    lines.push('## Celestial Calibration');
    lines.push(
      `- Astronomical Placements: Sun ${cel.sunSign} | Moon ${cel.moonSign || 'Omitted (unverified time window)'} | Rising ${cel.risingSign || 'Omitted (unverified time/coordinates)'}`
    );
    if (cel.calculatedDataSummary) {
      lines.push(`- Astronomical Ephemeris: ${cel.calculatedDataSummary}`);
    }
    if (cel.dominantElement) {
      lines.push(`- Symbolic Element: ${cel.dominantElement}`);
    }
    if (cel.temperamentSummary) {
      lines.push(`- Symbolic Correspondence: ${cel.temperamentSummary}`);
    }
    lines.push('');
  }

  if (safeContent.provocation) {
    lines.push('## Mimi’s Provocation');
    lines.push(`> "${safeContent.provocation}"`);
    lines.push('');
  }

  if (safeContent.structuralConclusion) {
    lines.push('## Structural Conclusion');
    lines.push(safeContent.structuralConclusion);
    lines.push('');
  }

  lines.push(`*Published via Mimi Editorial Press · @${zine.userHandle || 'subject_01'} · Hash ${zine.id.slice(-12)}*`);
  return lines.join('\n');
}

export function buildZinePrintHtmlExport(zine: ZineMetadata): string {
  const safeContent = sanitizeZineProvenanceAndCitations(zine.content);
  const plates = (safeContent.pages || []).map((page, idx) => ({
    plateNumber: idx + 1,
    plateCode: `PLATE 0${idx + 1} // ACT 0${idx + 1}`,
    headline: page.headline || `Untitled Plate ${idx + 1}`,
    subhead: page.subhead || `ARCHIVE SPREAD 0${idx + 1}`,
    bodyCopy: page.bodyCopy || '',
    imagePrompt: page.imagePrompt || '',
    imageUrl: page.originalMediaUrl || (idx === 0 ? zine.coverImageUrl || safeContent.coverMediaUrl || null : null),
    layoutType: page.layoutType || 'editorial-spread',
    informationStackIds: page.informationStackIds,
    epistemicSummary: page.epistemicSummary,
    groundingCitations: page.groundingCitations,
  }));

  const slug = zine.slug || zine.id;
  const manifest: PublicationEditionManifest = {
    schemaVersion: 1,
    editionId: `ed_${zine.id}`,
    zineId: zine.id,
    revisionId: `rev_${zine.id}`,
    revisionNumber: zine.revisionNumber || 1,
    title: zine.title,
    subtitle: safeContent.tombstone?.temporal_range || zine.tone,
    description: safeContent.expanded_reflection || zine.title,
    abstract: safeContent.expanded_reflection,
    authorHandle: zine.userHandle || 'subject_01',
    tone: zine.tone,
    createdAt: zine.timestamp,
    publishedAt: zine.timestamp,
    slug,
    visibility: zine.visibility || (zine.isPublic ? 'public' : 'unlisted'),
    publishedUrl: `https://www.mimi.you/z/${slug}`,
    provenanceCode: safeContent.tombstone?.accession_note || `LOG_${zine.id.slice(-6).toUpperCase()}`,
    coverMediaUrl: zine.coverImageUrl || safeContent.coverMediaUrl || undefined,
    plates,
    researchIntelligence: safeContent.researchIntelligence,
    editorialBlueprint: safeContent.editorialBlueprint || safeContent.researchIntelligence?.blueprint,
  };

  return buildA4ArchivalMonographHtml(manifest, zine);
}

/**
 * Generates and downloads a Markdown version of the Zine.
 */
export const exportToMarkdown = (zine: ZineMetadata) => {
  const md = buildZineMarkdownExport(zine);
  downloadBlob(md, `mimi_monograph_${zine.id.slice(0, 8)}.md`, 'text/markdown');
};

/**
 * Generates a basic EPUB-ready XHTML version.
 */
export const exportToEPUB = (zine: ZineMetadata) => {
  const safeContent = sanitizeZineProvenanceAndCitations(zine.content);
  const title = escapeHtml(toEditorialTitleCase(zine.title));

  let html = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <title>${title}</title>
  <style>
    body { font-family: Georgia, serif; line-height: 1.6; padding: 3em; color: #1a1a1a; background: #FAF8F5; }
    h1 { font-style: italic; font-size: 3em; border-bottom: 2px solid #141413; padding-bottom: 0.5em; margin-bottom: 0.5em; }
    .subtitle { font-family: sans-serif; font-size: 0.7em; text-transform: uppercase; letter-spacing: 0.2em; color: #666; margin-bottom: 2em; }
    blockquote { font-style: italic; font-size: 1.5em; color: #444; border-left: 4px solid #109E6C; padding-left: 1.5em; margin: 3em 0; }
    section { page-break-after: always; margin-bottom: 4em; border-top: 1px solid #E5E0D8; padding-top: 2em; }
    .plate-meta { font-family: monospace; font-size: 0.8em; color: #0D7A53; text-transform: uppercase; letter-spacing: 0.15em; font-weight: bold; }
    h2 { font-style: italic; font-size: 2.2em; margin-top: 0.2em; }
    .body-text { font-size: 1.2em; }
    .page-num { display: block; margin-top: 3em; font-size: 0.8em; font-family: monospace; color: #888; }
    .footer { margin-top: 5em; border-top: 1px solid #141413; padding-top: 1em; font-family: monospace; font-size: 0.7em; color: #999; text-transform: uppercase; }
  </style>
</head>
<body>
  <div class="subtitle">MIMI::YOU ARCHIVAL PUBLICATION</div>
  <h1>${title}</h1>
  <div class="subtitle">${escapeHtml(safeContent.archetype_identity || 'Editorial Monograph')}</div>
  <blockquote>“${escapeHtml(normalizeEditorialSentenceCase(safeContent.oracular_mirror))}”</blockquote>
`;

  safeContent.pages.forEach((page, idx) => {
    html += `
  <section id="plate-${idx + 1}">
    <div class="plate-meta">MIMI::PLATE 0${idx + 1} // EDITION 1.0</div>
    <h2>${escapeHtml(toEditorialTitleCase(page.headline || 'Untitled'))}</h2>
    ${page.epistemicSummary ? `<div class="subtitle">${escapeHtml(page.epistemicSummary)}</div>` : ''}
    ${page.originalMediaUrl ? `<p><img src="${escapeHtml(page.originalMediaUrl)}" alt="${escapeHtml(page.headline || 'Plate')}" style="max-width:100%;border-radius:8px;" /></p>` : ''}
    <div class="body-text">${escapeHtml(normalizeEditorialSentenceCase(page.bodyCopy || ''))}</div>
    <div class="page-num">0${idx + 1} / 0${safeContent.pages.length}</div>
  </section>
`;
  });

  html += `
  <div class="footer">
    ISSUED BY @${escapeHtml(zine.userHandle || 'subject_01')} · HASH ${escapeHtml(zine.id.slice(-8))}
  </div>
</body>
</html>`;

  downloadBlob(html, `mimi_monograph_${zine.id.slice(0, 8)}.xhtml`, 'application/xhtml+xml');
};

function buildFallbackManifestForZine(zine: ZineMetadata): PublicationEditionManifest {
  const safeContent = sanitizeZineProvenanceAndCitations(zine.content);
  const plates = (safeContent.pages || []).map((page, idx) => ({
    plateNumber: idx + 1,
    plateCode: `PLATE 0${idx + 1} // ACT 0${idx + 1}`,
    headline: page.headline || `Untitled Plate ${idx + 1}`,
    subhead: page.subhead || `ARCHIVE SPREAD 0${idx + 1}`,
    bodyCopy: page.bodyCopy || '',
    imagePrompt: page.imagePrompt || '',
    imageUrl:
      page.originalMediaUrl ||
      (idx === 0 ? zine.coverImageUrl || safeContent.coverMediaUrl || null : null),
    layoutType: page.layoutType || 'editorial-spread',
    informationStackIds: page.informationStackIds,
    epistemicSummary: page.epistemicSummary,
    groundingCitations: page.groundingCitations,
  }));

  const slug = zine.slug || zine.id;
  return {
    schemaVersion: 1,
    editionId: `ed_${zine.id}`,
    zineId: zine.id,
    revisionId: `rev_${zine.id}`,
    revisionNumber: zine.revisionNumber || 1,
    title: zine.title,
    subtitle: safeContent.tombstone?.temporal_range || zine.tone,
    description: safeContent.expanded_reflection || zine.title,
    abstract: safeContent.expanded_reflection,
    authorHandle: zine.userHandle || 'subject_01',
    tone: zine.tone,
    createdAt: zine.timestamp,
    publishedAt: zine.timestamp,
    slug,
    visibility: zine.visibility || (zine.isPublic ? 'public' : 'unlisted'),
    publishedUrl: `https://www.mimi.you/z/${slug}`,
    provenanceCode:
      safeContent.tombstone?.accession_note || `LOG_${zine.id.slice(-6).toUpperCase()}`,
    coverMediaUrl: zine.coverImageUrl || safeContent.coverMediaUrl || undefined,
    plates,
    researchIntelligence: safeContent.researchIntelligence,
    editorialBlueprint:
      safeContent.editorialBlueprint || safeContent.researchIntelligence?.blueprint,
  };
}

/**
 * Opens PdfExportSheet so the user can choose paper size (A4 / US Letter) and
 * orientation (Portrait / Landscape) before generating a clean, print-ready multi-page PDF.
 * Pass `configureBeforeGenerate: false` (or `autoDownload: true`) to compile immediately.
 */
export async function exportZineAsPrintReadyPdf(params: {
  manifest?: PublicationEditionManifest | null;
  zine?: ZineMetadata | null;
  paperSize?: PdfPaperSize;
  orientation?: PdfOrientation;
  watermark?: boolean;
  pdfTheme?: PdfTheme;
  layoutPreset?: PdfLayoutPreset;
  autoDownload?: boolean;
  configureBeforeGenerate?: boolean;
}): Promise<PdfDistributionOutcome> {
  const resolvedManifest =
    params.manifest || (params.zine ? buildFallbackManifestForZine(params.zine) : null);
  if (!resolvedManifest) {
    return {
      ok: false,
      pageCount: 0,
      sheetOpened: false,
      message: 'No active Zine found to export as PDF.',
      error: 'missing_zine',
    };
  }

  const allPlates = resolveExportPlatesWithImages(resolvedManifest, params.zine);
  const archivalPlan = buildArchivalPrintPagesPlan(
    resolvedManifest,
    params.zine,
    allPlates.map((p) => ({
      plateCode: p.plateCode,
      headline: p.headline,
      subhead: p.subhead,
      bodyCopy: p.bodyCopy,
      imageUrl: p.imageUrl || undefined,
    }))
  );
  const expectedPageCount = archivalPlan.length;

  const generatePdf = ({
    paperSize,
    orientation,
    watermark,
    pdfTheme,
    layoutPreset,
  }: {
    paperSize: PdfPaperSize;
    orientation: PdfOrientation;
    watermark?: boolean;
    pdfTheme?: PdfTheme;
    layoutPreset?: PdfLayoutPreset;
  }) =>
    buildZinePrintReadyPdf({
      manifest: resolvedManifest,
      zine: params.zine,
      paperSize,
      orientation,
      watermark: Boolean(watermark),
      pdfTheme: pdfTheme || params.pdfTheme || 'alabaster',
      layoutPreset: layoutPreset || params.layoutPreset || 'monograph',
    });

  if (params.configureBeforeGenerate !== false && !params.autoDownload) {
    return openPdfExportConfigurator({
      title: resolvedManifest.title || params.zine?.title || 'Untitled Monograph',
      subtitle: 'Live vector print dialogue — swap fonts, colors, spacing, and plates before printing or saving.',
      shareText: `${resolvedManifest.title} — Print-Ready Archival Monograph PDF`,
      initialPaperSize: params.paperSize || 'a4',
      initialOrientation: params.orientation || 'portrait',
      initialWatermark: Boolean(params.watermark),
      initialPdfTheme: params.pdfTheme || 'alabaster',
      initialLayoutPreset: params.layoutPreset || 'monograph',
      expectedPageCount,
      zine: params.zine ?? null,
      manifest: resolvedManifest,
      generatePdf,
    });
  }

  try {
    const asset = await generatePdf({
      paperSize: params.paperSize || 'a4',
      orientation: params.orientation || 'portrait',
      watermark: Boolean(params.watermark),
      pdfTheme: params.pdfTheme || 'alabaster',
      layoutPreset: params.layoutPreset || 'monograph',
    });
    return distributePdfAsset(asset, {
      autoDownload: params.autoDownload,
      generatePdf,
      zine: params.zine ?? null,
      manifest: resolvedManifest,
    });
  } catch (err) {
    return {
      ok: false,
      pageCount: 0,
      sheetOpened: false,
      message:
        err instanceof Error ? err.message : 'Unable to compile print-ready PDF.',
      error: 'pdf_build_failed',
    };
  }
}

/**
 * Opens the Print-Ready PDF Export Sheet (A4 / US Letter · Portrait / Landscape) for the Zine
 * (falls back gracefully to A4 HTML download if browser sheet rendering is unavailable).
 */
export const exportToPDF = async (zine: ZineMetadata): Promise<PdfDistributionOutcome> => {
  const outcome = await exportZineAsPrintReadyPdf({ zine });
  if (!outcome.ok) {
    const html = buildZinePrintHtmlExport(zine);
    downloadBlob(
      html,
      `mimi_a4_monograph_${normalizeExportSlug(zine.slug || zine.title)}.html`,
      'text/html;charset=utf-8'
    );
  }
  return outcome;
};

export const triggerA4PdfPrint = (
  manifest: PublicationEditionManifest,
  zine?: ZineMetadata | null,
  singlePlateIndex?: number
) => {
  const html = buildA4ArchivalMonographHtml(manifest, zine, { singlePlateIndex });
  return printHtmlInHiddenIframe(html);
};

export const downloadA4MonographHtml = (
  manifest: PublicationEditionManifest,
  zine?: ZineMetadata | null,
  singlePlateIndex?: number
) => {
  const html = buildA4ArchivalMonographHtml(manifest, zine, { singlePlateIndex });
  const slug = normalizeExportSlug(manifest.slug || manifest.title || manifest.editionId);
  const suffix =
    typeof singlePlateIndex === 'number'
      ? `_plate_${String(singlePlateIndex + 1).padStart(2, '0')}`
      : '_a4_monograph';
  downloadBlob(html, `mimi_${slug}${suffix}.html`, 'text/html;charset=utf-8');
};

export const downloadVertical9x16DeckHtml = (
  manifest: PublicationEditionManifest,
  zine?: ZineMetadata | null,
  singlePlateIndex?: number
) => {
  const html = buildVertical9x16DeckHtml(manifest, zine, { singlePlateIndex });
  const slug = normalizeExportSlug(manifest.slug || manifest.title || manifest.editionId);
  const suffix =
    typeof singlePlateIndex === 'number'
      ? `_9x16_plate_${String(singlePlateIndex + 1).padStart(2, '0')}`
      : '_9x16_series';
  downloadBlob(html, `mimi_${slug}${suffix}.html`, 'text/html;charset=utf-8');
};

export async function exportSinglePlatePng(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  plateIndex: number;
  format: ExportFormatMode;
  paperSize?: ExportPaperSize;
  orientation?: ExportOrientation;
  socialAspect?: ExportSocialAspect;
  theme?: ExportVisualTheme;
  preferSheet?: boolean;
  configureBeforeGenerate?: boolean;
}): Promise<boolean> {
  const plates = resolveExportPlatesWithImages(params.manifest, params.zine);
  const plate = plates[params.plateIndex];
  if (!plate) return false;
  const slug = normalizeExportSlug(
    params.manifest.slug || params.manifest.title || params.manifest.editionId
  );
  const numStr = String(params.plateIndex + 1).padStart(2, '0');
  const isSocialFormat = params.format !== 'plate-a4';
  const defaultAspect: ExportSocialAspect =
    params.socialAspect ||
    (params.format === '4:5' || params.format === '1:1' || params.format === '16:9' || params.format === '9:16'
      ? params.format
      : '4:5');

  const zineShareSpec = buildZineSocialShareSpec(params.zine, params.manifest);
  const socialPreviewContext = {
    zineTitle: zineShareSpec.title,
    excerpt: zineShareSpec.excerpt || plate.bodyCopy || params.manifest.description,
    subtitle: zineShareSpec.subtitle,
    eyebrow: zineShareSpec.eyebrow,
    creatorLine: zineShareSpec.creatorLine,
    provenanceLine: zineShareSpec.provenanceLine,
    canonicalUrl: zineShareSpec.canonicalUrl,
    coverImageUrl: zineShareSpec.imageUrl || plate.imageUrl || null,
  };
  const captionText = buildSocialPostCaption(
    {
      ...zineShareSpec,
      eyebrow: `PLATE ${numStr} OF ${String(plates.length).padStart(2, '0')}`,
      title: plate.headline || params.manifest.title,
      excerpt: plate.bodyCopy || params.manifest.description,
    },
    { includeUrl: true, includeTags: true }
  );

  const buildAssetForLayout = async (layout: {
    paperSize: ExportPaperSize;
    orientation: ExportOrientation;
    socialAspect?: ExportSocialAspect;
    theme?: ExportVisualTheme;
  }): Promise<PngExportAsset[]> => {
    const resolvedFormat: ExportFormatMode = isSocialFormat
      ? layout.socialAspect || defaultAspect
      : 'plate-a4';
    const dims = resolveExportDimensions({
      format: resolvedFormat,
      paperSize: layout.paperSize,
      orientation: layout.orientation,
    });
    const blob = await renderPlateToPngBlob({
      plate,
      totalPlates: plates.length,
      zineTitle: params.manifest.title,
      userHandle: params.zine?.userHandle,
      provenanceCode: params.manifest.provenanceCode,
      format: resolvedFormat,
      paperSize: dims.paperSize,
      orientation: dims.orientation,
      theme: layout.theme || params.theme || 'alabaster',
    });
    if (!blob) return [];
    const tag = isSocialFormat
      ? resolvedFormat.replace(':', 'x')
      : `${dims.paperSize}_${dims.orientation}`;
    const asset = await createPngExportAsset({
      blob,
      filename: sanitizePngFilename(`mimi_${slug}_${tag}_plate_${numStr}`),
      width: dims.width,
      height: dims.height,
      label: `Plate ${numStr} · ${plate.headline || params.manifest.title}`,
      subtitle: params.manifest.title,
      formatTag: dims.formatTag,
    });
    return [asset];
  };

  if (params.configureBeforeGenerate !== false) {
    const outcome = openPngExportConfigurator({
      title: `${params.manifest.title} — Plate ${numStr}`,
      subtitle: isSocialFormat
        ? 'Select social aspect ratio and visual theme before rendering your post-ready PNG.'
        : 'Choose paper size, orientation, and editorial surface before rendering PNG.',
      shareText: `${params.manifest.title} · Plate ${numStr} (${plate.headline || 'Archival Folio'})`,
      captionText,
      socialPreviewContext,
      formatMode: isSocialFormat ? defaultAspect : 'plate-a4',
      initialPaperSize: params.paperSize || 'a4',
      initialOrientation: params.orientation || 'portrait',
      initialSocialAspect: defaultAspect,
      initialTheme: params.theme || 'alabaster',
      supportsPaperSize: !isSocialFormat,
      supportsOrientation: !isSocialFormat,
      supportsSocialPresets: isSocialFormat,
      supportsThemes: true,
      expectedCount: 1,
      generateAssets: buildAssetForLayout,
    });
    return outcome.ok;
  }

  const assets = await buildAssetForLayout({
    paperSize: params.paperSize || 'a4',
    orientation: params.orientation || 'portrait',
    socialAspect: defaultAspect,
    theme: params.theme || 'alabaster',
  });
  if (!assets.length) return false;
  const dims = resolveExportDimensions({
    format: isSocialFormat ? defaultAspect : 'plate-a4',
    paperSize: params.paperSize,
    orientation: params.orientation,
  });
  const outcome = await distributePngAssets(assets, {
    title: `${params.manifest.title} — Plate ${numStr}`,
    subtitle: `${dims.pageSizeLabel} (${dims.width}×${dims.height} PNG)`,
    shareText: `${params.manifest.title} · Plate ${numStr} (${plate.headline || 'Archival Folio'})`,
    captionText,
    socialPreviewContext,
    preferSheet: params.preferSheet,
  });
  return outcome.ok;
}

export async function exportAllPlatesPngs(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  format: ExportFormatMode;
  paperSize?: ExportPaperSize;
  orientation?: ExportOrientation;
  socialAspect?: ExportSocialAspect;
  theme?: ExportVisualTheme;
  preferSheet?: boolean;
  configureBeforeGenerate?: boolean;
}): Promise<number> {
  const plates = resolveExportPlatesWithImages(params.manifest, params.zine);
  if (!plates.length) return 0;
  const slug = normalizeExportSlug(
    params.manifest.slug || params.manifest.title || params.manifest.editionId
  );
  const isSocialFormat = params.format !== 'plate-a4';
  const defaultAspect: ExportSocialAspect =
    params.socialAspect ||
    (params.format === '4:5' || params.format === '1:1' || params.format === '16:9' || params.format === '9:16'
      ? params.format
      : '4:5');

  const zineShareSpec = buildZineSocialShareSpec(params.zine, params.manifest);
  const socialPreviewContext = {
    zineTitle: zineShareSpec.title,
    excerpt: zineShareSpec.excerpt || params.manifest.description,
    subtitle: zineShareSpec.subtitle,
    eyebrow: zineShareSpec.eyebrow,
    creatorLine: zineShareSpec.creatorLine,
    provenanceLine: zineShareSpec.provenanceLine,
    canonicalUrl: zineShareSpec.canonicalUrl,
    coverImageUrl: zineShareSpec.imageUrl || plates[0]?.imageUrl || null,
  };
  const captionText = buildSocialPostCaption(zineShareSpec, {
    includeUrl: true,
    includeTags: true,
    slideCount: plates.length,
  });

  const buildAssetsForLayout = async (layout: {
    paperSize: ExportPaperSize;
    orientation: ExportOrientation;
    socialAspect?: ExportSocialAspect;
    theme?: ExportVisualTheme;
  }): Promise<PngExportAsset[]> => {
    const resolvedFormat: ExportFormatMode = isSocialFormat
      ? layout.socialAspect || defaultAspect
      : 'plate-a4';
    const dims = resolveExportDimensions({
      format: resolvedFormat,
      paperSize: layout.paperSize,
      orientation: layout.orientation,
    });
    const tag = isSocialFormat
      ? resolvedFormat.replace(':', 'x')
      : `${dims.paperSize}_${dims.orientation}`;

    const assets: PngExportAsset[] = [];
    for (let i = 0; i < plates.length; i += 1) {
      const plate = plates[i];
      const blob = await renderPlateToPngBlob({
        plate,
        totalPlates: plates.length,
        zineTitle: params.manifest.title,
        userHandle: params.zine?.userHandle,
        provenanceCode: params.manifest.provenanceCode,
        format: resolvedFormat,
        paperSize: dims.paperSize,
        orientation: dims.orientation,
        theme: layout.theme || params.theme || 'alabaster',
      });
      if (!blob) continue;
      const numStr = String(i + 1).padStart(2, '0');
      assets.push(
        await createPngExportAsset({
          blob,
          filename: sanitizePngFilename(`mimi_${slug}_${tag}_plate_${numStr}`),
          width: dims.width,
          height: dims.height,
          label: `Plate ${numStr} · ${plate.headline || params.manifest.title}`,
          subtitle: params.manifest.title,
          formatTag: dims.formatTag,
        })
      );
    }
    return assets;
  };

  if (params.configureBeforeGenerate !== false) {
    openPngExportConfigurator({
      title: `${params.manifest.title} (${plates.length} Plates)`,
      subtitle: isSocialFormat
        ? `Choose social ratio and editorial theme before generating ${plates.length} post-ready PNGs.`
        : `Choose paper size, orientation, and editorial theme before generating ${plates.length} PNGs.`,
      shareText: `${params.manifest.title} — ${plates.length} Archival PNG Plates`,
      captionText,
      socialPreviewContext,
      formatMode: isSocialFormat ? defaultAspect : 'plate-a4',
      initialPaperSize: params.paperSize || 'a4',
      initialOrientation: params.orientation || 'portrait',
      initialSocialAspect: defaultAspect,
      initialTheme: params.theme || 'alabaster',
      supportsPaperSize: !isSocialFormat,
      supportsOrientation: !isSocialFormat,
      supportsSocialPresets: isSocialFormat,
      supportsThemes: true,
      expectedCount: plates.length,
      generateAssets: buildAssetsForLayout,
    });
    return plates.length;
  }

  const assets = await buildAssetsForLayout({
    paperSize: params.paperSize || 'a4',
    orientation: params.orientation || 'portrait',
    socialAspect: defaultAspect,
    theme: params.theme || 'alabaster',
  });
  if (!assets.length) return 0;

  const dims = resolveExportDimensions({
    format: isSocialFormat ? defaultAspect : 'plate-a4',
    paperSize: params.paperSize,
    orientation: params.orientation,
  });
  const outcome = await distributePngAssets(assets, {
    title: `${params.manifest.title} (${assets.length} Plates)`,
    subtitle: `Complete ${dims.pageSizeLabel} Pack (${assets.length} × ${dims.width}×${dims.height} PNG)`,
    shareText: `${params.manifest.title} — ${assets.length} Archival PNG Plates`,
    captionText,
    socialPreviewContext,
    preferSheet: params.preferSheet ?? true,
  });
  return outcome.count;
}

/**
 * Launches the full Social Carousel Pack configurator (Cover + Plates + Closing Provocation)
 * tailored for Instagram 4:5 Feed Carousels, 9:16 Stories, 1:1 Squares, or 16:9 Wide decks.
 */
export async function exportZineSocialCarouselPack(params: {
  zine?: ZineMetadata | null;
  manifest?: PublicationEditionManifest | null;
  socialAspect?: ExportSocialAspect;
  theme?: ExportVisualTheme;
}) {
  return openSocialCarouselPack(params.zine, params.manifest, {
    initialAspect: params.socialAspect || '4:5',
    initialTheme: params.theme || 'alabaster',
  });
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const downloadBinaryBlob = (blob: Blob, filename: string) => {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 15_000);
};

const downloadBlob = (content: string, filename: string, contentType: string) => {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: contentType });
  downloadBinaryBlob(blob, filename);
};

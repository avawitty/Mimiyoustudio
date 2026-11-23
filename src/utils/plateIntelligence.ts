import {
  CoverCompositeMonograph,
  CulturalAtlasData,
  PlateTactileLedger,
  PlateGroundingCitation,
  ZinePage,
  ToneTag,
  ZineResearchIntelligence,
} from '../types';
import {
  attachIntelligenceProvenanceToPages,
  isDocumentarySupportingSource,
  projectCulturalAtlasFromIntelligence,
  synthesizeDeterministicResearchIntelligence,
} from './zineResearchIntelligence';

/**
 * Methodological Contract (Content-Agnostic):
 * Defines structural rules for adaptive thematic clustering, epistemic claim classification,
 * and temporal comparison WITHOUT embedding domain-specific claims, fashion microtrends,
 * or illustrative reference prose.
 */
export const RESEARCH_TAXONOMY_METHODOLOGY = {
  version: '2.1.0',
  epistemicHierarchy: [
    'documented_fact',
    'analytical_inference',
    'speculative_interpretation',
  ] as const,
  clusterRequirements: {
    minClusters: 1,
    targetClusterRange: [3, 6] as const,
    maxClusters: 6,
    adaptiveToEvidenceDensity: true,
    requiresExplicitAxes: true,
    requiresEvidenceLimitations: true,
    forbidsInventedCitations: true,
  },
  temporalComparisonContract: {
    comparesFoundationalCadenceToContemporaryHorizon: true,
    domainDerivedLabelsRequired: true,
  },
} as const;

/**
 * Generates a query-dependent Cultural Atlas projection.
 * Accepts either a pre-computed ZineResearchIntelligence packet or a title/inquiry string
 * (for backward compatibility with legacy zines lacking a persisted culturalAtlas).
 */
export function generateCulturalAtlasData(
  seedOrOptions?:
    | string
    | {
        title?: string;
        rawInquiry?: string;
        tone?: ToneTag;
        intelligence?: ZineResearchIntelligence;
      }
): CulturalAtlasData {
  if (seedOrOptions && typeof seedOrOptions === 'object') {
    const intel =
      seedOrOptions.intelligence ||
      synthesizeDeterministicResearchIntelligence({
        rawText: seedOrOptions.rawInquiry || seedOrOptions.title || 'Interdisciplinary Cultural Study',
        tone: seedOrOptions.tone,
      });
    return projectCulturalAtlasFromIntelligence(intel, seedOrOptions.title);
  }

  const seedText =
    typeof seedOrOptions === 'string' && seedOrOptions.trim().length > 0
      ? seedOrOptions.trim()
      : 'Interdisciplinary Cultural Inquiry';

  const intel = synthesizeDeterministicResearchIntelligence({
    rawText: seedText,
  });
  return projectCulturalAtlasFromIntelligence(intel, typeof seedOrOptions === 'string' ? seedOrOptions : undefined);
}

/**
 * Builds the Cover Composite Monograph (3:4 US Poster format) grounded in the zine's
 * actual inquiry domain and provenance rather than stock fashion clusters.
 */
export function buildCoverCompositeMonograph(params: {
  title: string;
  subtitle?: string;
  issueNumeral?: string;
  handle?: string;
  coverMediaUrl?: string;
  domainLabel?: string;
  intelligence?: ZineResearchIntelligence;
  tone?: ToneTag;
  audioTrackTitle?: string;
  audioTrackSubtitle?: string;
  streamUrl?: string;
  audioProvider?: 'lyria' | 'suno' | 'ambient_stream';
  shareUrl?: string;
}): CoverCompositeMonograph {
  const numeral = params.issueNumeral || '01';
  const title = params.title || 'Untitled Editorial Monograph';
  const intel =
    params.intelligence ||
    synthesizeDeterministicResearchIntelligence({
      rawText: title,
      tone: params.tone,
    });

  const primaryDomain =
    params.domainLabel ||
    intel.knowledgeDomains[0] ||
    intel.inquiryInterpretation.primarySubject ||
    'Editorial Study';
  const conciseDomainTag =
    primaryDomain.length > 34 ? `${primaryDomain.slice(0, 32).trim()}…` : primaryDomain;
  const primarySubject = intel.inquiryInterpretation.primarySubject || title;

  const audioTitle =
    params.audioTrackTitle ||
    `Score Study // ${title.length > 26 ? `${title.slice(0, 24)}…` : title}`;
  const handle = params.handle || 'studio_edition';
  const subtitle =
    params.subtitle ||
    `ca. ${new Date().getFullYear()} · ${conciseDomainTag}`;

  const sanitizedCoverTitle = title.replace(/[<>&"']/g, '').replace(/\s+/g, ' ').trim();
  const coverTitleWords = sanitizedCoverTitle.split(' ');
  let coverLine1 = '';
  let coverLine2 = '';
  for (const w of coverTitleWords) {
    const candidate = coverLine1 ? `${coverLine1} ${w}` : w;
    if (!coverLine2 && candidate.length <= 26) {
      coverLine1 = candidate;
    } else {
      const nextLine2 = coverLine2 ? `${coverLine2} ${w}` : w;
      coverLine2 = nextLine2.length > 30 ? `${nextLine2.slice(0, 28).trim()}…` : nextLine2;
    }
  }
  const safeDomainLine = conciseDomainTag.replace(/[<>&"']/g, '');

  const defaultCoverSvg = `data:image/svg+xml;utf8,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="100%" height="100%">
      <rect width="600" height="800" fill="#FAF8F5" />
      <circle cx="300" cy="300" r="180" fill="none" stroke="#E2DDD5" stroke-width="1.5" stroke-dasharray="4 4" />
      <line x1="300" y1="100" x2="300" y2="500" stroke="#D1CAC0" stroke-width="0.75" />
      <line x1="100" y1="300" x2="500" y2="300" stroke="#D1CAC0" stroke-width="0.75" />
      <text x="300" y="${coverLine2 ? 276 : 292}" text-anchor="middle" font-family="Georgia, serif" font-size="24" fill="#171413" font-style="italic">
        <tspan x="300" dy="0">${coverLine1 || 'Untitled Study'}</tspan>${coverLine2 ? `<tspan x="300" dy="32">${coverLine2}</tspan>` : ''}
      </text>
      <text x="300" y="346" text-anchor="middle" font-family="monospace" font-size="10" fill="#57534E" letter-spacing="2.5">
        ${safeDomainLine.toUpperCase()} · ${numeral}
      </text>
    </svg>
  `)}`;

  const coverUrl = params.coverMediaUrl || defaultCoverSvg;

  const iframeSnippet = `<div style="position: relative; width: 100%; height: 0; padding-top: 133.3333%; box-shadow: 0 2px 8px 0 rgba(63,69,81,0.16); margin: 1.6em 0; overflow: hidden; border-radius: 8px;">
  <iframe loading="lazy" style="position: absolute; width: 100%; height: 0; min-height: 100%; top: 0; left: 0; border: none; padding: 0; margin: 0;"
    src="https://mimi.you/embed/zine/${numeral}?title=${encodeURIComponent(title)}" allow="fullscreen">
  </iframe>
</div>`;

  const provenanceModeLabel =
    intel.synthesisMode === 'ai_grounded'
      ? 'GROUNDED PROVENANCE'
      : intel.synthesisMode === 'ai_ungrounded'
      ? 'ANALYTICAL SYNTHESIS'
      : 'STUDIO DRAFT';

  return {
    aspectRatio: '3:4',
    headerWatermark: 'M I M I : : Y O U',
    coverMediaUrl: coverUrl,
    coverImagePrompt: `Editorial monograph study for "${title}" grounded in ${primaryDomain.toLowerCase()}, natural directional lighting, 3:4 aspect ratio`,
    audioEmbed: {
      provider: params.audioProvider || (params.streamUrl?.includes('suno.com') ? 'suno' : 'lyria'),
      trackTitle: audioTitle,
      trackSubtitle: params.audioTrackSubtitle || `Acoustic Study · ${conciseDomainTag}`,
      streamUrl: params.streamUrl || '#ambient-stream',
      artworkUrl: `data:image/svg+xml;utf8,${encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
          <rect width="80" height="80" fill="#0F172A"/>
          <circle cx="40" cy="40" r="22" fill="#1E293B"/>
          <path d="M35 28 L52 40 L35 52 Z" fill="#F8FAFC"/>
        </svg>
      `)}`,
      ambientDescription: `Measured acoustic texture calibrated to ${primarySubject.toLowerCase()} across ${primaryDomain.toLowerCase()}. Prepared for @${handle}.`,
      durationLabel: '06:40',
    },
    specimenAnchor: {
      registryCode: `REG // ${intel.packetId.toUpperCase()}`,
      specimenTitle: `${primarySubject} — Primary Study`,
      specimenOrigin: `${conciseDomainTag} · Edition ${numeral}`,
    },
    titleHierarchy: {
      mainTitle: title,
      subtitle,
    },
    provenanceTombstone: {
      classificationCode: subtitle,
      caseCitation: `Studio Edition · @${handle} (${provenanceModeLabel})`,
      accessionDate: new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    },
    issueNumeral: numeral,
    footerWatermark: 'M I M I : : Y O U',
    embedCode: {
      iframeHtml: iframeSnippet,
      shareUrl: params.shareUrl || `https://www.mimi.you/z/${numeral}`,
    },
  };
}

/**
 * Builds query-specific Editorial Act plates from structured Research Intelligence
 * without artificial 5-Act padding, stock architectural clichés, or fabricated URLs.
 */
export function buildCuratedPlateNarrative(params: {
  rawThought: string;
  tone: ToneTag;
  handle: string;
  actCount?: number;
  intelligence?: ZineResearchIntelligence;
}): {
  acts: Array<{
    actNumber: number;
    stageName: string;
    actTitle: string;
    sceneObjective: string;
    clockDynamic: string;
  }>;
  pages: ZinePage[];
} {
  const intel =
    params.intelligence ||
    synthesizeDeterministicResearchIntelligence({
      rawText: params.rawThought,
      tone: params.tone,
    });

  const targetCount = Math.max(
    2,
    Math.min(4, params.actCount ?? intel.blueprint.actCount ?? 4)
  );
  const hash = Math.abs(
    params.rawThought.split('').reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) | 0, 11)
  );

  const stageNames = ['Premise', 'Codification', 'Counter-Evidence', 'Synthesis'];
  const fallbackClusters =
    intel.clusters.length > 0
      ? intel.clusters
      : synthesizeDeterministicResearchIntelligence({
          rawText: params.rawThought,
          tone: params.tone,
        }).clusters;

  const actsMeta = Array.from({ length: targetCount }, (_, idx) => {
    const cluster = fallbackClusters[idx % fallbackClusters.length];
    const actTitle =
      idx < fallbackClusters.length
        ? cluster.name
        : `${cluster.name} — ${stageNames[idx] || `Movement ${idx + 1}`}`;
    return {
      actNumber: idx + 1,
      stageName: stageNames[idx] || `Movement ${idx + 1}`,
      actTitle,
      sceneObjective:
        intel.blueprint.instrumentBriefs.actsArc[idx] || cluster.definition,
      clockDynamic: cluster.growthTrajectory,
    };
  });

  const rawPages: ZinePage[] = actsMeta.map((act, idx) => {
    const cluster = fallbackClusters[idx % fallbackClusters.length];
    const stack =
      intel.informationStacks.length > 0
        ? intel.informationStacks[idx % intel.informationStacks.length]
        : undefined;
    const rel =
      intel.relationships.length > 0
        ? intel.relationships[idx % intel.relationships.length]
        : undefined;

    const tactileLedger: PlateTactileLedger = {
      primarySubstrate: `Archival study sheet grounded in ${intel.knowledgeDomains[0]}`,
      hardwareOrFinishes: `Documentary registration marks · ${cluster.subtitle}`,
      sensoryProperties: cluster.visualCodes.slice(0, 3),
    };

    const bodyParagraph1 = cluster.definition;
    const bodyParagraph2 = rel
      ? `In analytical cross-section, ${rel.tensionSummary} ${stack?.claims[1]?.statement || stack?.claims[0]?.statement || ''}`.trim()
      : stack?.claims.map((c) => c.statement).join(' ') || '';
    const limitationSentence = stack?.evidenceLimitations
      ? `Evidentiary scope: ${stack.evidenceLimitations}`
      : '';

    const citations: PlateGroundingCitation[] = [];
    if (stack && stack.sources.length > 0) {
      for (const src of stack.sources.filter(isDocumentarySupportingSource).slice(0, 2)) {
        const matchingClaim =
          stack.claims.find((c) => c.citationIds.includes(src.sourceId)) ||
          stack.claims[0];
        citations.push({
          sourceId: src.sourceId,
          sourceTitle: src.title,
          citationText: matchingClaim?.statement || cluster.definition,
          pageOrUrl: src.uri,
          relation: 'supports',
          epistemicLevel: matchingClaim?.epistemicLevel || 'analytical_inference',
          verificationStatus: src.verificationStatus,
        });
      }
    }

    return {
      id: `plate_${hash}_0${act.actNumber}`,
      pageNumber: act.actNumber,
      layoutType: idx === 2 ? 'museum-label' : 'split-image-text',
      headline: act.actTitle,
      subhead: `Act 0${act.actNumber} // ${act.stageName}`,
      bodyCopy: [bodyParagraph1, bodyParagraph2, limitationSentence].filter(Boolean).join(' '),
      imagePrompt: `Documentary and editorial study for "${act.actTitle}" within ${intel.knowledgeDomains[0]}: ${cluster.visualCodes.slice(0, 2).join(', ')}, composed natural light, 3:4 frame`,
      tactileLedger,
      groundingCitations: citations.length > 0 ? citations : undefined,
      visualDirection: {
        prompt: `Documentary plate illustrating ${act.actTitle} (${cluster.subtitle})`,
        aspectRatio: '3:4',
        lighting: idx % 2 === 0 ? 'Measured directional daylight' : 'Even archival inspection light',
        filmStock: 'Medium-format color/monochrome documentary stock',
        paletteSwatches: ['#FAF8F5', '#1C1917', '#334155', '#0D7A53'],
      },
    };
  });

  return {
    acts: actsMeta,
    pages: attachIntelligenceProvenanceToPages(rawPages, intel),
  };
}

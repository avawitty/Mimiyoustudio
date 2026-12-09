import type {
  ArchivistOracleContextSnapshot,
  AttractionCuriositySynthesis,
  ContinuumGossipDispatch,
  ZineMetadata,
} from '../types';

const cleanClip = (value: unknown, maxLen: number): string => {
  const raw = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!raw) return '';
  return raw.length > maxLen ? `${raw.slice(0, maxLen - 1).trimEnd()}…` : raw;
};

/**
 * Extracts a compact, strictly grounded snapshot of the currently loaded zine and active section
 * so The Archivist and The Oracle interrogate real page materials rather than generic abstractions.
 */
export function buildArchivistOracleContextSnapshot(
  metadata: ZineMetadata,
  activeReaderTab?: string | number
): ArchivistOracleContextSnapshot {
  const content = metadata.content;
  const pages = Array.isArray(content.pages) ? content.pages : [];

  let activeSectionLabel = 'Full Issue';
  let activePlate: ArchivistOracleContextSnapshot['activePlate'];

  if (typeof activeReaderTab === 'number' && pages[activeReaderTab]) {
    const page = pages[activeReaderTab];
    const plateNum = String(activeReaderTab + 1).padStart(2, '0');
    activeSectionLabel = `Act ${plateNum}`;
    activePlate = {
      label: `Plate ${plateNum}`,
      headline: cleanClip(page.headline, 160),
      subhead: cleanClip(page.subhead, 160) || undefined,
      bodyExcerpt: cleanClip(page.bodyCopy, 480),
      imagePrompt: cleanClip(page.imagePrompt, 320) || undefined,
    };
  } else if (activeReaderTab === 'cover') {
    activeSectionLabel = 'Cover Plate';
    activePlate = {
      label: 'Cover Plate',
      headline: cleanClip(metadata.title || content.title, 160),
      subhead: cleanClip(content.oracular_mirror, 200) || undefined,
      bodyExcerpt: cleanClip(
        content.editorialThesis?.conceptualTension ||
          content.editorialThesis?.narrativeDirection ||
          content.structuralConclusion,
        480
      ),
      imagePrompt: cleanClip(content.coverImagePrompt, 320) || undefined,
    };
  } else if (activeReaderTab === 'semiotic') {
    activeSectionLabel = 'Semiotic Touchpoints';
  } else if (activeReaderTab === 'conclusion') {
    activeSectionLabel = 'Structural Conclusion';
    activePlate = {
      label: 'Conclusion',
      headline: cleanClip(content.conclusionPlate?.title || 'Structural Conclusion', 160),
      bodyExcerpt: cleanClip(
        content.conclusionPlate?.finalEditorialObservation ||
          content.conclusionPlate?.centralQuestionRevisited ||
          content.structuralConclusion ||
          content.oracular_mirror,
        480
      ),
    };
  } else if (pages[0]) {
    activeSectionLabel = 'Cover & Full Issue';
    activePlate = {
      label: 'Cover & Opening Plate',
      headline: cleanClip(pages[0].headline || metadata.title, 160),
      subhead: cleanClip(pages[0].subhead || content.oracular_mirror, 180) || undefined,
      bodyExcerpt: cleanClip(
        pages[0].bodyCopy ||
          content.editorialThesis?.conceptualTension ||
          content.structuralConclusion,
        440
      ),
      imagePrompt: cleanClip(content.coverImagePrompt || pages[0].imagePrompt, 300) || undefined,
    };
  }

  const plateInventory = pages.slice(0, 6).map((page, index) => ({
    label: `Plate ${String(index + 1).padStart(2, '0')}`,
    headline: cleanClip(page.headline, 120) || `Plate ${index + 1}`,
    summary: cleanClip(page.subhead || page.bodyCopy, 180),
  }));

  const semioticTouchpoints = (
    Array.isArray(content.semioticTouchpoints) ? content.semioticTouchpoints : []
  )
    .slice(0, 6)
    .map((tp: any) => ({
      category: cleanClip(tp?.category || tp?.domain || 'Motif', 48),
      title: cleanClip(tp?.title || tp?.label || tp?.name, 100),
      note: cleanClip(tp?.note || tp?.description || tp?.rationale || tp?.signal, 180),
    }))
    .filter((tp) => tp.title);

  const materialCues: string[] = [];
  if (Array.isArray(content.materialIndex)) {
    for (const entry of content.materialIndex.slice(0, 8)) {
      const label = cleanClip((entry as any)?.title || (entry as any)?.name || (entry as any)?.label, 80);
      if (label) materialCues.push(label);
    }
  }
  if (Array.isArray(content.studioPlateBindings)) {
    for (const binding of content.studioPlateBindings.slice(0, 6)) {
      const label = cleanClip(
        [binding.label, binding.wardrobeLabel, binding.subjectLabel, binding.treatmentLabel]
          .filter(Boolean)
          .join(' · '),
        100
      );
      if (label && !materialCues.includes(label)) {
        materialCues.push(label);
      }
    }
  }

  const referenceLinks = (Array.isArray(content.referenceLedger) ? content.referenceLedger : [])
    .slice(0, 5)
    .map((ref) => cleanClip(ref.title || ref.domain || ref.uri, 90))
    .filter(Boolean);

  const loadedSummaryChips: string[] = [activeSectionLabel];
  if (plateInventory.length > 0) {
    loadedSummaryChips.push(`${plateInventory.length} Plate${plateInventory.length === 1 ? '' : 's'}`);
  }
  if (semioticTouchpoints.length > 0) {
    loadedSummaryChips.push(`${semioticTouchpoints.length} Semiotic Signals`);
  }
  if (materialCues.length > 0) {
    loadedSummaryChips.push(`${materialCues.length} Material Cues`);
  }

  return {
    zineId: metadata.id,
    title: cleanClip(metadata.title || content.title || 'Untitled Edition', 160),
    tone: cleanClip(metadata.tone || 'Editorial', 60),
    activeSectionLabel,
    seedPrompt: cleanClip(content.seedPrompt, 320) || undefined,
    oracularMirror: cleanClip(content.oracular_mirror, 320) || undefined,
    structuralConclusion: cleanClip(content.structuralConclusion, 360) || undefined,
    activePlate,
    plateInventory,
    semioticTouchpoints,
    materialCues,
    referenceLinks,
    loadedSummaryChips,
  };
}

/**
 * Formats a synthesized Archivist & Oracle attraction/curiosity packet into a ready-to-launch
 * Continuum Studio prompt that carries both directional thesis and concrete curiosity vectors.
 */
export function buildContinuumPromptFromSynthesis(
  synthesis: AttractionCuriositySynthesis,
  sourceTitle: string
): string {
  const vectorLines = synthesis.attractionVectors
    .slice(0, 4)
    .map(
      (v) =>
        `- ${v.label} (${v.dimension}, ${Math.round(Math.max(0, Math.min(1, v.intensity)) * 100)}%): ${v.trajectory}`
    );

  const curiosityLines = synthesis.curiosityPoints
    .slice(0, 3)
    .map((c) => `- ${c.question} [Anchor: ${c.referencedMaterial}] -> ${c.continuumSeed}`);

  const sections = [
    `CONTINUUM DISPATCH FROM "${cleanClip(sourceTitle, 120)}"`,
    `Primary Direction: ${cleanClip(synthesis.suggestedContinuumPrompt, 420)}`,
    `Aesthetic Tension: ${cleanClip(synthesis.aestheticTension, 200)}`,
    `Unique Contrast: ${cleanClip(synthesis.uniqueContrast, 260)}`,
    vectorLines.length > 0 ? `Attraction Vectors:\n${vectorLines.join('\n')}` : '',
    curiosityLines.length > 0 ? `Curiosity Points:\n${curiosityLines.join('\n')}` : '',
    synthesis.tags.length > 0 ? `Signal Tags: ${synthesis.tags.slice(0, 8).join(', ')}` : '',
  ].filter(Boolean);

  return sections.join('\n\n');
}

/**
 * Converts an AttractionCuriositySynthesis into a persisted ContinuumGossipDispatch entry
 * that can be appended to the zine's Continuum lineage without duplicating an existing synthesis.
 */
export function synthesisToContinuumDispatch(
  synthesis: AttractionCuriositySynthesis
): ContinuumGossipDispatch {
  const slugBase = synthesis.aestheticTension
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42);

  return {
    id: `ao-dispatch-${synthesis.id}`,
    slug: slugBase || `continuum-${synthesis.id.slice(0, 8)}`,
    episodeCode: 'ARCHIVIST × ORACLE',
    stamp: 'ATTRACTION VECTOR DISPATCH',
    headline: cleanClip(synthesis.aestheticTension, 140) || 'Dual-Persona Continuum Synthesis',
    excerpt: cleanClip(
      `${synthesis.summary} Unique Contrast: ${synthesis.uniqueContrast}`,
      320
    ),
    motifs: synthesis.tags.slice(0, 6),
    ctaLabel: 'Continue Vector',
  };
}

/**
 * Serializes the synthesis object into clean, copy-ready JSON for export or external workflows.
 */
export function formatSynthesisAsJson(synthesis: AttractionCuriositySynthesis): string {
  return JSON.stringify(
    {
      schema: 'mimi.continuum.attraction_vectors.v1',
      zineId: synthesis.zineId,
      zineTitle: synthesis.zineTitle,
      generatedAt: new Date(synthesis.generatedAt).toISOString(),
      summary: synthesis.summary,
      aestheticTension: synthesis.aestheticTension,
      uniqueContrast: synthesis.uniqueContrast,
      archivistAnchor: synthesis.archivistAnchor,
      oracleTrajectory: synthesis.oracleTrajectory,
      attractionVectors: synthesis.attractionVectors,
      curiosityPoints: synthesis.curiosityPoints,
      audienceSignal: synthesis.audienceSignal,
      suggestedContinuumPrompt: synthesis.suggestedContinuumPrompt,
      tags: synthesis.tags,
    },
    null,
    2
  );
}

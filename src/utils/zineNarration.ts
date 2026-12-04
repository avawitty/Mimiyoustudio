/**
 * Full-Zine Read Aloud Narration Compiler
 *
 * Deterministically extracts the entire zine into an ordered sequence of
 * spoken chapters and sentence-bounded audio chunks so Read Aloud reads
 * the whole publication from Cover & Masthead through every Act/Plate,
 * Semiotic Touchpoints, Screenplay Plate, Celestial Calibration,
 * Structural Conclusion, and Context Colophon.
 */

import type { ZineMetadata } from '../types';

export type NarrationChapterKind =
  | 'cover'
  | 'epigraph'
  | 'reflection'
  | 'plate'
  | 'semiotic'
  | 'screenplay'
  | 'celestial'
  | 'conclusion'
  | 'colophon';

export interface NarrationChunk {
  id: string;
  chapterId: string;
  chapterIndex: number;
  chapterTitle: string;
  chapterCode: string;
  kind: NarrationChapterKind;
  plateIndex?: number;
  chunkIndexInChapter: number;
  totalChunksInChapter: number;
  text: string;
  estimatedSeconds: number;
}

export interface NarrationChapter {
  id: string;
  index: number;
  code: string;
  title: string;
  kind: NarrationChapterKind;
  plateIndex?: number;
  fullText: string;
  chunkStartIndex: number;
  chunkCount: number;
  estimatedSeconds: number;
}

export interface CompiledZineNarration {
  zineId: string;
  zineTitle: string;
  chapters: NarrationChapter[];
  chunks: NarrationChunk[];
  totalWords: number;
  totalEstimatedSeconds: number;
}

const DEFAULT_MAX_CHUNK_CHARS = 620;
const WORDS_PER_SECOND = 2.45; // Measured editorial narration cadence (~147 wpm)

/**
 * Strips markdown formatting, excessive whitespace, and non-spoken control characters
 * so TTS narration reads cleanly and naturally.
 */
export function cleanTextForNarration(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_~#>]+/g, ' ')
    .replace(/\s*\|\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function estimateSpeechSeconds(text: string): number {
  const words = cleanTextForNarration(text).split(/\s+/).filter(Boolean).length;
  if (words === 0) return 0;
  return Math.max(2, Math.round(words / WORDS_PER_SECOND));
}

export function formatNarrationDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Splits prose into natural sentence-bounded chunks <= maxChars so TTS synthesis
 * starts rapidly and transitions seamlessly between chunks.
 */
export function splitProseIntoNarrationChunks(
  rawText: string,
  maxChars = DEFAULT_MAX_CHUNK_CHARS
): string[] {
  const cleaned = cleanTextForNarration(rawText);
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const sentences = cleaned
    .split(/(?<=[.!?…。！？])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = '';

  const pushLongSentence = (sentence: string) => {
    const clauses = sentence.split(/(?<=[,;:\u2014–])\s+/).filter(Boolean);
    let sub = '';
    for (const clause of clauses) {
      if (clause.length > maxChars) {
        if (sub) {
          chunks.push(sub.trim());
          sub = '';
        }
        const words = clause.split(/\s+/);
        let wordBuf = '';
        for (const w of words) {
          if (wordBuf && wordBuf.length + w.length + 1 > maxChars) {
            chunks.push(wordBuf.trim());
            wordBuf = w;
          } else {
            wordBuf = wordBuf ? `${wordBuf} ${w}` : w;
          }
        }
        if (wordBuf) chunks.push(wordBuf.trim());
      } else if (sub && sub.length + clause.length + 1 > maxChars) {
        chunks.push(sub.trim());
        sub = clause;
      } else {
        sub = sub ? `${sub} ${clause}` : clause;
      }
    }
    if (sub) chunks.push(sub.trim());
  };

  for (const sentence of sentences) {
    if (sentence.length > maxChars) {
      if (buffer) {
        chunks.push(buffer.trim());
        buffer = '';
      }
      pushLongSentence(sentence);
      continue;
    }

    if (buffer && buffer.length + sentence.length + 1 > maxChars) {
      chunks.push(buffer.trim());
      buffer = sentence;
    } else {
      buffer = buffer ? `${buffer} ${sentence}` : sentence;
    }
  }

  if (buffer) {
    chunks.push(buffer.trim());
  }

  return chunks;
}

/**
 * Compiles the entire ZineMetadata into ordered chapters and chunks covering:
 * 1. Cover & Masthead
 * 2. Oracular Mirror / Conceptual Thesis
 * 3. Opening Reflection / Abstract & Cultural Context
 * 4. Every Act / Plate (headline, subhead, bodyCopy, epistemicSummary, audioNotes)
 * 5. Semiotic Touchpoints Plate (when present)
 * 6. Screenplay Plate (when present)
 * 7. Celestial Calibration symbolic reading (when authorized)
 * 8. Structural Conclusion & Conclusion Plate (when present)
 * 9. Context Colophon & Archival Provenance Note (when present)
 */
export function compileFullZineNarration(
  zine: ZineMetadata,
  maxChunkChars = DEFAULT_MAX_CHUNK_CHARS
): CompiledZineNarration {
  const rawChapters: Array<{
    id: string;
    code: string;
    title: string;
    kind: NarrationChapterKind;
    plateIndex?: number;
    text: string;
  }> = [];

  const content = zine.content || ({} as ZineMetadata['content']);

  // 1. Cover & Masthead
  const coverParts: string[] = [];
  if (zine.title) coverParts.push(`${cleanTextForNarration(zine.title)}.`);
  if (zine.subtitle) coverParts.push(`${cleanTextForNarration(zine.subtitle)}.`);
  if (content.tombstone?.accession_note) {
    coverParts.push(`${cleanTextForNarration(content.tombstone.accession_note)}.`);
  }
  const byline = zine.authorCredit || zine.userHandle;
  if (byline) {
    coverParts.push(`Curated by ${cleanTextForNarration(byline)}.`);
  }
  const coverText = coverParts.join(' ').trim();
  if (coverText) {
    rawChapters.push({
      id: 'cover',
      code: 'COVER',
      title: cleanTextForNarration(zine.title) || 'Cover & Masthead',
      kind: 'cover',
      text: coverText,
    });
  }

  // 2. Oracular Mirror / Conceptual Thesis
  const epigraphParts: string[] = [];
  if (content.oracular_mirror) {
    epigraphParts.push(cleanTextForNarration(content.oracular_mirror));
  }
  if (
    zine.conceptualThesis &&
    cleanTextForNarration(zine.conceptualThesis) !== cleanTextForNarration(content.oracular_mirror)
  ) {
    epigraphParts.push(cleanTextForNarration(zine.conceptualThesis));
  }
  const epigraphText = epigraphParts.filter(Boolean).join(' ');
  if (epigraphText) {
    rawChapters.push({
      id: 'epigraph',
      code: 'EPIGRAPH',
      title: 'Oracular Mirror',
      kind: 'epigraph',
      text: epigraphText,
    });
  }

  // 3. Opening Reflection / Abstract & Cultural Context
  const reflectionParts: string[] = [];
  if (zine.abstract) reflectionParts.push(cleanTextForNarration(zine.abstract));
  if (content.expanded_reflection) {
    const cleanRef = cleanTextForNarration(content.expanded_reflection);
    if (cleanRef && cleanRef !== cleanTextForNarration(zine.abstract)) {
      reflectionParts.push(cleanRef);
    }
  }
  if (content.culturalContext) {
    const cleanCtx = cleanTextForNarration(content.culturalContext);
    if (cleanCtx && !reflectionParts.includes(cleanCtx)) {
      reflectionParts.push(cleanCtx);
    }
  }
  const reflectionText = reflectionParts.filter(Boolean).join(' ');
  if (reflectionText) {
    rawChapters.push({
      id: 'reflection',
      code: 'OPENING',
      title: 'Opening Reflection',
      kind: 'reflection',
      text: reflectionText,
    });
  }

  // 4. Every Act / Plate in content.pages
  const pages = Array.isArray(content.pages) ? content.pages : [];
  pages.forEach((page, idx) => {
    const plateNum = String(page.pageNumber || idx + 1).padStart(2, '0');
    const headline = cleanTextForNarration(page.headline);
    const subhead = cleanTextForNarration(page.subhead);
    const body = cleanTextForNarration(page.bodyCopy);
    const epistemic = cleanTextForNarration(page.epistemicSummary);
    const audioNotes = cleanTextForNarration(page.audioNotes);

    const parts: string[] = [];
    parts.push(`Plate ${plateNum}${headline ? `: ${headline}` : ''}.`);
    if (subhead) parts.push(`${subhead}.`);
    if (body) parts.push(body);
    if (epistemic && epistemic !== body) parts.push(epistemic);
    if (audioNotes && audioNotes !== body && audioNotes !== subhead) {
      parts.push(`Listening note: ${audioNotes}.`);
    }

    const plateText = parts.join(' ').trim();
    if (plateText) {
      rawChapters.push({
        id: `plate-${idx}`,
        code: `PLATE ${plateNum}`,
        title: headline || `Plate ${plateNum}`,
        kind: 'plate',
        plateIndex: idx,
        text: plateText,
      });
    }
  });

  // 5. Semiotic Touchpoints Plate (if present)
  if (content.semioticTouchpoints) {
    const stp = content.semioticTouchpoints;
    const tpItems = Array.isArray(stp.touchpoints) && stp.touchpoints.length > 0
      ? stp.touchpoints
      : stp.object
      ? [stp.object]
      : [];
    const tpParts: string[] = [];
    if (stp.subtitle) tpParts.push(`${cleanTextForNarration(stp.subtitle)}.`);
    for (const item of tpItems) {
      const title = cleanTextForNarration(item.title || item.name);
      const desc = cleanTextForNarration(item.description || item.signified);
      const combined = [title, desc].filter(Boolean).join('. ');
      if (combined) tpParts.push(combined);
    }
    const touchpointText = tpParts.join(' ').trim();
    if (touchpointText) {
      rawChapters.push({
        id: 'semiotic-touchpoints',
        code: 'SEMIOTIC',
        title: 'Semiotic Touchpoints',
        kind: 'semiotic',
        text: `Semiotic Touchpoints. ${touchpointText}`,
      });
    }
  }

  // 6. Screenplay Plate (if present)
  if (content.screenwritePlate) {
    const sp = content.screenwritePlate;
    const spParts: string[] = [];
    if (sp.sceneHeading) spParts.push(`${cleanTextForNarration(sp.sceneHeading)}.`);
    if (sp.setting) spParts.push(`${cleanTextForNarration(sp.setting)}.`);
    if (sp.action) spParts.push(cleanTextForNarration(sp.action));
    if (sp.sensoryAtmosphere) spParts.push(cleanTextForNarration(sp.sensoryAtmosphere));
    if (Array.isArray(sp.dialogue)) {
      for (const line of sp.dialogue) {
        const char = cleanTextForNarration(line.character);
        const spoken = cleanTextForNarration(line.line);
        if (spoken) {
          spParts.push(char ? `${char}: ${spoken}` : spoken);
        }
      }
    }
    const screenplayText = spParts.join(' ').trim();
    if (screenplayText) {
      rawChapters.push({
        id: 'screenplay',
        code: 'SCRIPT',
        title: cleanTextForNarration(sp.sceneHeading) || 'Screenplay Plate',
        kind: 'screenplay',
        text: `Screenplay Plate. ${screenplayText}`,
      });
    }
  }

  // 7. Celestial Calibration (only when explicitly authorized)
  if (
    content.celestialCalibration &&
    (content.celestialCalibration.isUserAuthorized ||
      content.celestialCalibration.status === 'authorized')
  ) {
    const cel = content.celestialCalibration;
    const celParts: string[] = [];
    if (cel.title) celParts.push(`${cleanTextForNarration(cel.title)}.`);
    if (cel.astrologicalInsight) celParts.push(cleanTextForNarration(cel.astrologicalInsight));
    if (cel.temperamentSummary) celParts.push(cleanTextForNarration(cel.temperamentSummary));
    if (cel.narrativeMotif) celParts.push(cleanTextForNarration(cel.narrativeMotif));
    const celText = celParts.join(' ').trim();
    if (celText) {
      rawChapters.push({
        id: 'celestial',
        code: 'CELESTIAL',
        title: cleanTextForNarration(cel.title) || 'Celestial Calibration',
        kind: 'celestial',
        text: celText,
      });
    }
  }

  // 8. Structural Conclusion & Conclusion Plate
  const concParts: string[] = [];
  if (content.conclusionPlate) {
    const cp = content.conclusionPlate;
    if (cp.title) concParts.push(`${cleanTextForNarration(cp.title)}.`);
    if (cp.centralQuestionRevisited) {
      concParts.push(cleanTextForNarration(cp.centralQuestionRevisited));
    }
    if (Array.isArray(cp.keyDiscoveries) && cp.keyDiscoveries.length > 0) {
      concParts.push(
        `Key discoveries: ${cp.keyDiscoveries.map((d) => cleanTextForNarration(d)).filter(Boolean).join('. ')}.`
      );
    }
    if (cp.finalEditorialObservation) {
      concParts.push(cleanTextForNarration(cp.finalEditorialObservation));
    }
  } else if (content.structuralConclusion) {
    concParts.push(cleanTextForNarration(content.structuralConclusion));
  }
  const concText = concParts.join(' ').trim();
  if (concText) {
    rawChapters.push({
      id: 'conclusion',
      code: 'FINALE',
      title: cleanTextForNarration(content.conclusionPlate?.title) || 'Structural Conclusion',
      kind: 'conclusion',
      text: concText,
    });
  }

  // 9. Context Colophon & Archival Provenance Note
  const colophonParts: string[] = [];
  if (content.colophonProvenance?.summaryNote) {
    colophonParts.push(cleanTextForNarration(content.colophonProvenance.summaryNote));
  }
  if (content.tombstone?.materials || content.tombstone?.temporal_range) {
    const metaBits = [
      content.tombstone.temporal_range
        ? `Temporal range: ${cleanTextForNarration(content.tombstone.temporal_range)}`
        : '',
      content.tombstone.materials
        ? `Materials: ${cleanTextForNarration(content.tombstone.materials)}`
        : '',
    ]
      .filter(Boolean)
      .join('. ');
    if (metaBits) colophonParts.push(`${metaBits}.`);
  }
  if (zine.branchLabel) {
    colophonParts.push(
      `Edition continuation: ${cleanTextForNarration(zine.branchLabel)}.`
    );
  }
  const colophonText = colophonParts.filter(Boolean).join(' ').trim();
  if (colophonText) {
    rawChapters.push({
      id: 'colophon',
      code: 'COLOPHON',
      title: 'Context Colophon',
      kind: 'colophon',
      text: `Colophon. ${colophonText}`,
    });
  }

  // Fallback if zine had minimal text
  if (rawChapters.length === 0) {
    rawChapters.push({
      id: 'cover',
      code: 'COVER',
      title: zine.title || 'Editorial Edition',
      kind: 'cover',
      text: cleanTextForNarration(zine.title) || 'Untitled Mimi Edition.',
    });
  }

  const chapters: NarrationChapter[] = [];
  const chunks: NarrationChunk[] = [];
  let totalWords = 0;
  let totalEstimatedSeconds = 0;

  rawChapters.forEach((raw, chapterIndex) => {
    const split = splitProseIntoNarrationChunks(raw.text, maxChunkChars);
    const chunkStartIndex = chunks.length;
    let chapterSeconds = 0;

    split.forEach((chunkText, chunkIdx) => {
      const est = estimateSpeechSeconds(chunkText);
      chapterSeconds += est;
      totalEstimatedSeconds += est;
      totalWords += chunkText.split(/\s+/).filter(Boolean).length;

      chunks.push({
        id: `${raw.id}::${chunkIdx}`,
        chapterId: raw.id,
        chapterIndex,
        chapterTitle: raw.title,
        chapterCode: raw.code,
        kind: raw.kind,
        plateIndex: raw.plateIndex,
        chunkIndexInChapter: chunkIdx,
        totalChunksInChapter: split.length,
        text: chunkText,
        estimatedSeconds: est,
      });
    });

    chapters.push({
      id: raw.id,
      index: chapterIndex,
      code: raw.code,
      title: raw.title,
      kind: raw.kind,
      plateIndex: raw.plateIndex,
      fullText: raw.text,
      chunkStartIndex,
      chunkCount: split.length,
      estimatedSeconds: chapterSeconds,
    });
  });

  return {
    zineId: zine.id,
    zineTitle: zine.title,
    chapters,
    chunks,
    totalWords,
    totalEstimatedSeconds,
  };
}

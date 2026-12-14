import { ZineMetadata } from '../types';
import { extractAuthorCuratedReferences } from './intellectualLineage';

export type EditorialFootnoteCategory =
  | 'Lexicon'
  | 'Object'
  | 'Inquiry'
  | 'Source'
  | 'Biosemiotics'
  | 'Mirror'
  | 'Colophon';

export interface EditorialFootnote {
  id: string;
  index: number;
  category: EditorialFootnoteCategory;
  title: string;
  body: string;
  meta?: string;
  url?: string;
  /** Target reader tab or anchor ID to jump to the full plate if desired */
  jumpTarget?: 'semiotic' | 'biosemiotics' | 'mirror' | 'celestial' | 'continuum';
  /** Keywords/phrases to subtly link inside essay prose */
  matchTerms: string[];
}

function cleanText(value?: string | null): string {
  if (!value) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

function extractSignificantTerms(raw: string): string[] {
  const cleaned = cleanText(raw);
  if (!cleaned) return [];
  const terms: string[] = [];
  // Keep the full short phrase if it's 1–4 words and <= 36 chars
  if (cleaned.length >= 4 && cleaned.length <= 36 && cleaned.split(' ').length <= 4) {
    terms.push(cleaned);
  }
  // Also extract distinctive individual words (>= 6 chars)
  const stopWords = new Set([
    'between',
    'through',
    'without',
    'around',
    'before',
    'during',
    'within',
    'across',
    'toward',
    'towards',
    'against',
    'because',
    'should',
    'editorial',
    'edition',
    'specimen',
    'studies',
    'section',
    'chapter',
    'narrative',
    'culture',
    'modern',
    'visual',
    'system',
    'design',
  ]);
  const words = cleaned
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 6 && !stopWords.has(w.toLowerCase()));
  for (const w of words.slice(0, 3)) {
    if (!terms.some((t) => t.toLowerCase() === w.toLowerCase())) {
      terms.push(w);
    }
  }
  return terms;
}

/**
 * Compiles a curated, deduplicated catalog of inline margin footnotes from
 * the active zine's deep analytical layers (Semiotic Touchpoints, Biosemiotics,
 * Mirror Specimen, Grounded Sources, and Editorial Colophon).
 */
export function buildEditionFootnotes(zine: ZineMetadata | null | undefined): EditorialFootnote[] {
  if (!zine?.content) return [];
  const items: Omit<EditorialFootnote, 'index'>[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (entry: Omit<EditorialFootnote, 'index'>) => {
    const key = `${entry.category}:${entry.title.toLowerCase()}`;
    if (!entry.title || !entry.body || seenKeys.has(key)) return;
    seenKeys.add(key);
    items.push(entry);
  };

  // 1. Semiotic Touchpoints — Lexicon, Object, Inquiry
  const touchpoints = zine.content.semioticTouchpoints;
  if (touchpoints) {
    if (touchpoints.lexicon?.term && touchpoints.lexicon?.definition) {
      const term = cleanText(touchpoints.lexicon.term);
      const pos = cleanText(touchpoints.lexicon.partOfSpeech);
      const etym = cleanText(touchpoints.lexicon.etymologyOrCadence);
      pushUnique({
        id: 'fn-semiotic-lexicon',
        category: 'Lexicon',
        title: term,
        body: cleanText(touchpoints.lexicon.definition),
        meta: [pos, etym].filter(Boolean).join(' · ') || undefined,
        url: touchpoints.lexicon.sourceUri || undefined,
        jumpTarget: 'semiotic',
        matchTerms: extractSignificantTerms(term),
      });
    }

    if (touchpoints.object?.title && (touchpoints.object?.description || touchpoints.object?.signified)) {
      const objTitle = cleanText(touchpoints.object.title);
      const originMeta = [
        cleanText(touchpoints.object.category),
        cleanText(touchpoints.object.materialSubstrate),
        cleanText(touchpoints.object.provenanceOrPrice),
      ]
        .filter(Boolean)
        .join(' · ');
      pushUnique({
        id: 'fn-semiotic-object',
        category: 'Object',
        title: objTitle,
        body: cleanText(touchpoints.object.description || touchpoints.object.signified),
        meta: originMeta || undefined,
        url: touchpoints.object.sourceUri || undefined,
        jumpTarget: 'semiotic',
        matchTerms: extractSignificantTerms(objTitle),
      });
    }

    if (touchpoints.inquiry) {
      const inquiryTitle = cleanText(
        touchpoints.inquiry.fieldOrTopic || touchpoints.inquiry.suggestedScryQuery
      );
      const inquiryBody = cleanText(
        touchpoints.inquiry.guidingQuestion ||
          touchpoints.inquiry.curatorialThesis ||
          touchpoints.inquiry.observationNote
      );
      if (inquiryTitle && inquiryBody) {
        pushUnique({
          id: 'fn-semiotic-inquiry',
          category: 'Inquiry',
          title: inquiryTitle,
          body: inquiryBody,
          url: touchpoints.inquiry.sourceUri || undefined,
          jumpTarget: 'semiotic',
          matchTerms: extractSignificantTerms(inquiryTitle),
        });
      }
    }
  }

  // 2. Biosemiotics Plate
  const bio = zine.content.biosemioticsPlate;
  if (bio && (bio.concept || bio.biologicalDefinition)) {
    const bioTitle = cleanText(bio.concept || 'Biosemiotic Sign Process');
    const bioBody = cleanText(
      bio.editorialTranslation || bio.creativeApplication || bio.biologicalDefinition
    );
    pushUnique({
      id: 'fn-biosemiotics',
      category: 'Biosemiotics',
      title: bioTitle,
      body: bioBody,
      meta: cleanText(bio.signClassification || bio.relationshipType) || undefined,
      jumpTarget: 'biosemiotics',
      matchTerms: extractSignificantTerms(bioTitle),
    });
  }

  // 3. Mirror Specimen Plate
  const mirror = zine.content.mirrorSpecimenPlate;
  if (mirror && (mirror.motifTitle || mirror.reflectiveInterpretation)) {
    const mirrorTitle = cleanText(mirror.motifTitle || 'Mirror Specimen');
    const mirrorBody = cleanText(mirror.reflectiveInterpretation || mirror.qualitativeAlignment);
    pushUnique({
      id: 'fn-mirror',
      category: 'Mirror',
      title: mirrorTitle,
      body: mirrorBody,
      meta: cleanText(mirror.qualitativeAlignment) || undefined,
      jumpTarget: 'mirror',
      matchTerms: extractSignificantTerms(mirrorTitle),
    });
  }

  // 4. Author-Curated & Grounded Research References
  try {
    const curatedRefs = extractAuthorCuratedReferences(zine);
    for (let i = 0; i < Math.min(curatedRefs.length, 4); i += 1) {
      const ref = curatedRefs[i];
      const refTitle = cleanText(ref.title);
      const refBody = cleanText(
        ref.attribution || ref.url || `${ref.originLabel || 'Archive'} (${ref.kind || 'reference'})`
      );
      if (refTitle && refBody) {
        pushUnique({
          id: `fn-ref-${i}`,
          category: 'Source',
          title: refTitle,
          body: refBody,
          meta: cleanText(ref.originLabel || ref.kind) || undefined,
          url: ref.url && /^https?:\/\//i.test(ref.url) ? ref.url : undefined,
          matchTerms: extractSignificantTerms(refTitle),
        });
      }
    }
  } catch {
    // Gracefully skip if lineage references aren't structured on older issues
  }

  // Fallback grounded sources from researchIntelligence
  const intelSources = (zine.content.researchIntelligence as any)?.sources;
  if (Array.isArray(intelSources)) {
    for (let i = 0; i < Math.min(intelSources.length, 3); i += 1) {
      const src = intelSources[i];
      const srcTitle = cleanText(src?.title || src?.label);
      const srcSnippet = cleanText(src?.snippet || src?.summary || src?.url);
      if (srcTitle && srcSnippet) {
        pushUnique({
          id: `fn-intel-${i}`,
          category: 'Source',
          title: srcTitle,
          body: srcSnippet,
          url: typeof src?.url === 'string' && /^https?:\/\//i.test(src.url) ? src.url : undefined,
          matchTerms: extractSignificantTerms(srcTitle),
        });
      }
    }
  }

  // 5. Edition Provenance / Colophon Note
  const tombstone = zine.content.tombstone;
  const archetype = cleanText(zine.content.archetype_identity);
  if (tombstone?.accession_note || archetype) {
    const colophonTitle = cleanText(tombstone?.accession_note || archetype || 'Edition Provenance');
    const colophonBody = cleanText(
      zine.content.oracular_mirror ||
        zine.content.editorialThesis?.conceptualTension ||
        tombstone?.materials ||
        `Archived under ${archetype || zine.tone || 'Mimi Editorial'} coordinates.`
    );
    pushUnique({
      id: 'fn-colophon',
      category: 'Colophon',
      title: colophonTitle,
      body: colophonBody,
      meta: [cleanText(tombstone?.temporal_range), archetype].filter(Boolean).join(' · ') || undefined,
      matchTerms: extractSignificantTerms(archetype),
    });
  }

  return items.slice(0, 9).map((item, idx) => ({
    ...item,
    index: idx + 1,
  }));
}

export interface FootnoteProseSegment {
  type: 'text' | 'anchor';
  text: string;
  footnote?: EditorialFootnote;
}

/**
 * Matches footnote terms subtly inside a paragraph (at most one anchor per footnote
 * within the paragraph) so prose remains serene and uncluttered.
 */
export function annotateParagraphWithFootnotes(
  paragraph: string,
  footnotes: EditorialFootnote[],
  alreadyLinkedIds: Set<string>,
  maxPerParagraph = 2
): { segments: FootnoteProseSegment[]; linkedIds: string[] } {
  if (!paragraph || footnotes.length === 0) {
    return { segments: [{ type: 'text', text: paragraph }], linkedIds: [] };
  }

  interface MatchHit {
    start: number;
    end: number;
    footnote: EditorialFootnote;
  }

  const hits: MatchHit[] = [];
  const lowerPara = paragraph.toLowerCase();

  for (const fn of footnotes) {
    if (hits.length >= maxPerParagraph) break;
    if (alreadyLinkedIds.has(fn.id)) continue;

    let bestHit: MatchHit | null = null;
    for (const term of fn.matchTerms) {
      if (term.length < 4) continue;
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      const match = regex.exec(paragraph);
      if (match && match.index >= 0) {
        const start = match.index;
        const end = start + match[0].length;
        const overlaps = hits.some((h) => !(end <= h.start || start >= h.end));
        if (!overlaps) {
          bestHit = { start, end, footnote: fn };
          break;
        }
      }
    }

    // Fallback: partial case-insensitive check for multi-word titles
    if (!bestHit && fn.title.length >= 5 && fn.title.length <= 28) {
      const idx = lowerPara.indexOf(fn.title.toLowerCase());
      if (idx !== -1) {
        const end = idx + fn.title.length;
        const overlaps = hits.some((h) => !(end <= h.start || idx >= h.end));
        if (!overlaps) {
          bestHit = { start: idx, end, footnote: fn };
        }
      }
    }

    if (bestHit) {
      hits.push(bestHit);
    }
  }

  if (hits.length === 0) {
    return { segments: [{ type: 'text', text: paragraph }], linkedIds: [] };
  }

  hits.sort((a, b) => a.start - b.start);
  const segments: FootnoteProseSegment[] = [];
  const linkedIds: string[] = [];
  let cursor = 0;

  for (const hit of hits) {
    if (hit.start > cursor) {
      segments.push({ type: 'text', text: paragraph.slice(cursor, hit.start) });
    }
    segments.push({
      type: 'anchor',
      text: paragraph.slice(hit.start, hit.end),
      footnote: hit.footnote,
    });
    linkedIds.push(hit.footnote.id);
    cursor = hit.end;
  }

  if (cursor < paragraph.length) {
    segments.push({ type: 'text', text: paragraph.slice(cursor) });
  }

  return { segments, linkedIds };
}

import type {
  SemioticTouchpointInquiry,
  SemioticTouchpointLexicon,
  SemioticTouchpointObject,
  SemioticTouchpointsPlate,
} from '../types';

export interface ExternalGroundingSourceRef {
  title?: string;
  uri?: string;
  domain?: string;
}

/**
 * Validates that an external link uses http(s) and rejects unsafe schemes (javascript:, data:, etc.).
 */
export function sanitizeExternalGroundingUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function extractDisplayHost(url?: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

function tokenize(text?: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

function findBestMatchingGroundingSource(
  queryText: string,
  sources: ExternalGroundingSourceRef[],
  usedUris: Set<string>
): { title: string; uri: string } | null {
  const valid = sources
    .map((s) => ({
      title: String(s.title || '').trim(),
      uri: sanitizeExternalGroundingUrl(s.uri),
    }))
    .filter((s): s is { title: string; uri: string } => Boolean(s.uri));

  if (valid.length === 0) return null;

  const tokens = tokenize(queryText);
  let best: { title: string; uri: string; score: number } | null = null;

  for (const candidate of valid) {
    const haystack = `${candidate.title} ${candidate.uri}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (haystack.includes(tok)) score += 2;
    }
    if (!usedUris.has(candidate.uri)) {
      score += 1;
    }
    if (!best || score > best.score) {
      best = { ...candidate, score };
    }
  }

  if (!best) return null;
  return {
    title: best.title || extractDisplayHost(best.uri) || 'External Source',
    uri: best.uri,
  };
}

/**
 * Builds an authentic, always-working external reference URL for each of the 3 Semiotic Touchpoints
 * when live search grounding did not return a direct item/word/concept link:
 * - Item to buy or observe: Google Shopping / archival search for the exact item title
 * - Word to learn: Online Etymology Dictionary / Wiktionary lookup for the exact term
 * - Concept to learn: Wikipedia / scholarly reference search for the exact concept
 */
export function buildFallbackObjectLookupLink(obj: SemioticTouchpointObject): {
  uri: string;
  label: string;
} {
  const cleanTitle = String(obj.title || 'archival object')
    .replace(/—\s*Primary Documentary Specimen/i, '')
    .trim();
  const isShoppable = /buy|price|\$|€|£|edition|garment|coat|lamp|chair|book|monograph|perfume|ceramic|glass|linen|wool|silk|watch|camera|vinyl|print|object/i.test(
    `${obj.title || ''} ${obj.category || ''} ${obj.provenanceOrPrice || ''}`
  );
  const query = encodeURIComponent(cleanTitle || 'design object');
  if (isShoppable) {
    return {
      uri: `https://www.google.com/search?tbm=shop&q=${query}`,
      label: `Find & Observe "${cleanTitle.slice(0, 32)}"`,
    };
  }
  return {
    uri: `https://www.google.com/search?q=${query}`,
    label: `Inspect "${cleanTitle.slice(0, 32)}"`,
  };
}

export function buildFallbackLexiconLookupLink(lex: SemioticTouchpointLexicon): {
  uri: string;
  label: string;
} {
  const cleanTerm = String(lex.term || 'semiotics').trim();
  const singleWord = /^[a-zA-Z-]+$/.test(cleanTerm);
  if (singleWord) {
    return {
      uri: `https://www.etymonline.com/search?q=${encodeURIComponent(cleanTerm)}`,
      label: `Etymonline · "${cleanTerm}"`,
    };
  }
  return {
    uri: `https://en.wiktionary.org/w/index.php?search=${encodeURIComponent(cleanTerm)}`,
    label: `Wiktionary · "${cleanTerm}"`,
  };
}

export function buildFallbackInquiryLookupLink(inq: SemioticTouchpointInquiry): {
  uri: string;
  label: string;
} {
  const topic = String(inq.fieldOrTopic || inq.suggestedScryQuery || 'cultural semiotics')
    .replace(/^[^:]+:\s*/, '')
    .trim();
  return {
    uri: `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(topic)}`,
    label: `Reference · "${topic.slice(0, 34)}"`,
  };
}

/**
 * Ensures every Semiotic Touchpoints plate carries safe, verified external grounding links
 * across all three slots:
 * 1. Item to buy or observe (object.sourceUri + object.sourceLabel)
 * 2. Word to learn (lexicon.sourceUri + lexicon.sourceLabel)
 * 3. Concept to learn (inquiry.sourceUri + inquiry.sourceLabel + inquiry.searchGroundingSources)
 */
export function enrichSemioticTouchpointsWithGroundingLinks(
  plate: SemioticTouchpointsPlate,
  groundingSources: ExternalGroundingSourceRef[] = []
): SemioticTouchpointsPlate {
  if (!plate || typeof plate !== 'object' || !plate.object || !plate.lexicon || !plate.inquiry) {
    return plate;
  }
  const usedUris = new Set<string>();

  const existingObjUri = sanitizeExternalGroundingUrl(
    plate.object.sourceUri ||
      (plate.object as any).shoppableUrl ||
      (plate.object as any).sourceUrl
  );
  let objectUri = existingObjUri;
  let objectLabel = plate.object.sourceLabel?.trim();

  if (objectUri) {
    usedUris.add(objectUri);
    objectLabel = objectLabel || extractDisplayHost(objectUri) || 'View Item Source';
  } else if (plate.object.nativeInstrument) {
    // Native Mimi instruments route directly to Mimi chambers (Darkroom, Foundry, Wardrobe, Doll Passport)
    // rather than falling back to generic external web search URLs.
    objectUri = undefined;
    objectLabel = plate.object.nativeInstrument.badgeLabel || objectLabel;
  } else {
    const matched = findBestMatchingGroundingSource(
      `${plate.object.title} ${plate.object.category} ${plate.object.provenanceOrPrice || ''}`,
      groundingSources,
      usedUris
    );
    if (matched) {
      objectUri = matched.uri;
      objectLabel = matched.title;
      usedUris.add(matched.uri);
    } else {
      const fb = buildFallbackObjectLookupLink(plate.object);
      objectUri = fb.uri;
      objectLabel = fb.label;
    }
  }

  const existingLexUri = sanitizeExternalGroundingUrl(plate.lexicon.sourceUri);
  let lexiconUri = existingLexUri;
  let lexiconLabel = plate.lexicon.sourceLabel?.trim();
  if (lexiconUri) {
    usedUris.add(lexiconUri);
    lexiconLabel = lexiconLabel || extractDisplayHost(lexiconUri) || `Lexicon · ${plate.lexicon.term}`;
  } else {
    const fb = buildFallbackLexiconLookupLink(plate.lexicon);
    lexiconUri = fb.uri;
    lexiconLabel = fb.label;
  }

  const normalizedExistingInquirySources = (plate.inquiry.searchGroundingSources || [])
    .map((s) => ({
      title: String(s.title || '').trim() || extractDisplayHost(s.uri) || 'External Source',
      uri: sanitizeExternalGroundingUrl(s.uri),
    }))
    .filter((s): s is { title: string; uri: string } => Boolean(s.uri));

  const extraGroundingSources = groundingSources
    .map((s) => ({
      title: String(s.title || '').trim() || extractDisplayHost(s.uri) || 'Grounded Source',
      uri: sanitizeExternalGroundingUrl(s.uri),
    }))
    .filter((s): s is { title: string; uri: string } => Boolean(s.uri));

  const mergedInquirySourcesMap = new Map<string, { title: string; uri: string }>();
  for (const s of [...normalizedExistingInquirySources, ...extraGroundingSources]) {
    if (!mergedInquirySourcesMap.has(s.uri)) {
      mergedInquirySourcesMap.set(s.uri, s);
    }
  }

  const existingInqUri = sanitizeExternalGroundingUrl(plate.inquiry.sourceUri);
  let inquiryUri = existingInqUri;
  let inquiryLabel = plate.inquiry.sourceLabel?.trim();
  if (inquiryUri) {
    inquiryLabel = inquiryLabel || extractDisplayHost(inquiryUri) || 'Explore Concept Source';
    if (!mergedInquirySourcesMap.has(inquiryUri)) {
      mergedInquirySourcesMap.set(inquiryUri, { title: inquiryLabel, uri: inquiryUri });
    }
  } else {
    const matched = findBestMatchingGroundingSource(
      `${plate.inquiry.fieldOrTopic || ''} ${plate.inquiry.suggestedScryQuery || ''} ${plate.inquiry.guidingQuestion || ''}`,
      Array.from(mergedInquirySourcesMap.values()),
      usedUris
    );
    if (matched) {
      inquiryUri = matched.uri;
      inquiryLabel = matched.title;
      usedUris.add(matched.uri);
    } else {
      const fb = buildFallbackInquiryLookupLink(plate.inquiry);
      inquiryUri = fb.uri;
      inquiryLabel = fb.label;
      mergedInquirySourcesMap.set(fb.uri, { title: fb.label, uri: fb.uri });
    }
  }

  return {
    ...plate,
    object: {
      ...plate.object,
      sourceUri: objectUri,
      sourceLabel: objectLabel,
    },
    lexicon: {
      ...plate.lexicon,
      sourceUri: lexiconUri,
      sourceLabel: lexiconLabel,
    },
    inquiry: {
      ...plate.inquiry,
      sourceUri: inquiryUri,
      sourceLabel: inquiryLabel,
      searchGroundingSources: Array.from(mergedInquirySourcesMap.values()).slice(0, 4),
    },
  };
}

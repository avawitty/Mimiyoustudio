import type {
  LexicalFirstApprovedUse,
  LexicalRecord,
  LexicalSourceRef,
  LexiconAdoptionState,
} from '../types';

const STORAGE_PREFIX = 'mimi_unratified_lexicon_v1_';

/**
 * Canonical seed record illustrating the Mimi principle:
 * external scientific/encyclopedic definitions coexist alongside
 * creator-developed Mimi studio meanings without conflating the two.
 */
export function buildDefaultLexiconSeed(): LexicalRecord[] {
  const now = Date.now();
  return [
    {
      id: 'lex_mesopic_canonical',
      term: 'Mesopic',
      partOfSpeech: 'adjective',
      externalDefinition:
        'Pertaining to intermediate illumination levels between photopic (daylight) and scotopic (night) vision, where both rod and cone photoreceptors operate simultaneously.',
      studioMeaning:
        'The threshold chamber between raw curiosity and ratified personal taste—where research remains provisionally legible without prematurely locking into identity.',
      sourceRefs: [
        {
          label: 'CIE Photometry & Vision Science',
          chamber: 'External',
        },
        {
          label: 'Obsidian Mirror (historically Mesopic Lens)',
          chamber: 'Obsidian Mirror',
          uri: 'https://www.mimi.you/#obsidian-mirror',
        },
      ],
      adoptionState: 'adopted',
      firstApprovedUse: {
        zineTitle: 'Foundational Chamber Architecture',
        approvedAt: now - 14 * 24 * 60 * 60 * 1000,
        excerpt: 'Mesopic attention holds a reference in twilight before deciding whether it belongs to the self.',
      },
      createdAt: now - 14 * 24 * 60 * 60 * 1000,
      updatedAt: now - 2 * 24 * 60 * 60 * 1000,
    },
    {
      id: 'lex_acoustic_aperture_seed',
      term: 'Acoustic Aperture',
      partOfSpeech: 'noun phrase',
      externalDefinition:
        'An opening or boundary in an acoustic enclosure or transducer system that regulates the admission and directional coupling of sound waves.',
      studioMeaning:
        'A single accountable audio-capture boundary separating interface instruments (Studio, Scribe, Journal) from underlying microphone session ownership.',
      sourceRefs: [
        {
          label: 'Mimi Motif Intelligence Pulse · Nov 23',
          chamber: 'Aesthetic Dossier',
        },
      ],
      adoptionState: 'contextualized',
      createdAt: now - 24 * 60 * 60 * 1000,
      updatedAt: now - 24 * 60 * 60 * 1000,
    },
  ];
}

function readStorage(uid: string): LexicalRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return buildDefaultLexiconSeed();
  }
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
    if (!raw) {
      const seed = buildDefaultLexiconSeed();
      window.localStorage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as LexicalRecord[];
    }
  } catch {
    // Fall through to seed
  }
  return buildDefaultLexiconSeed();
}

function writeStorage(uid: string, records: LexicalRecord[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function getUnratifiedLexicon(uid: string): LexicalRecord[] {
  return readStorage(uid).sort((a, b) => b.updatedAt - a.updatedAt);
}

export function saveUnratifiedLexicon(uid: string, records: LexicalRecord[]): LexicalRecord[] {
  writeStorage(uid, records);
  return [...records].sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Proposes a candidate term into the Unratified Lexicon (starts as `encountered`
 * unless already contextualized). Never mutates Taste Graph automatically.
 */
export function proposeLexiconTerm(
  uid: string,
  input: {
    term: string;
    partOfSpeech?: string;
    externalDefinition: string;
    studioMeaning?: string;
    sourceRef: LexicalSourceRef;
  }
): { record: LexicalRecord; records: LexicalRecord[]; isNew: boolean } {
  const cleanTerm = input.term.trim();
  const existing = readStorage(uid);
  const now = Date.now();
  const foundIdx = existing.findIndex(
    (r) => r.term.trim().toLowerCase() === cleanTerm.toLowerCase()
  );

  if (foundIdx >= 0) {
    const current = existing[foundIdx];
    const hasRef = current.sourceRefs.some(
      (ref) =>
        ref.label.toLowerCase() === input.sourceRef.label.toLowerCase() &&
        ref.chamber === input.sourceRef.chamber
    );
    const updated: LexicalRecord = {
      ...current,
      externalDefinition:
        current.externalDefinition || input.externalDefinition.trim(),
      studioMeaning:
        current.studioMeaning || (input.studioMeaning || '').trim(),
      sourceRefs: hasRef ? current.sourceRefs : [...current.sourceRefs, input.sourceRef],
      updatedAt: now,
    };
    const next = [...existing];
    next[foundIdx] = updated;
    return { record: updated, records: saveUnratifiedLexicon(uid, next), isNew: false };
  }

  const record: LexicalRecord = {
    id: `lex_${now}_${Math.random().toString(36).slice(2, 7)}`,
    term: cleanTerm,
    partOfSpeech: input.partOfSpeech?.trim() || undefined,
    externalDefinition: input.externalDefinition.trim(),
    studioMeaning: (input.studioMeaning || '').trim(),
    sourceRefs: [input.sourceRef],
    adoptionState: input.studioMeaning?.trim() ? 'contextualized' : 'encountered',
    createdAt: now,
    updatedAt: now,
  };

  return {
    record,
    records: saveUnratifiedLexicon(uid, [record, ...existing]),
    isNew: true,
  };
}

/**
 * Pure lifecycle updater: transitions a lexical record across
 * encountered -> contextualized -> adopted -> applied, preserving externalDefinition.
 */
export function transitionLexiconRecord(
  record: LexicalRecord,
  nextState: LexiconAdoptionState,
  updates?: {
    studioMeaning?: string;
    externalDefinition?: string;
    firstApprovedUse?: LexicalFirstApprovedUse;
  }
): LexicalRecord {
  const now = Date.now();
  const studioMeaning =
    updates?.studioMeaning !== undefined ? updates.studioMeaning.trim() : record.studioMeaning;
  const externalDefinition =
    updates?.externalDefinition !== undefined && updates.externalDefinition.trim()
      ? updates.externalDefinition.trim()
      : record.externalDefinition;

  const nextFirstApprovedUse =
    updates?.firstApprovedUse ||
    record.firstApprovedUse ||
    (nextState === 'adopted' || nextState === 'applied'
      ? {
          zineTitle: 'Account Dossier Ratification',
          approvedAt: now,
          excerpt: studioMeaning || externalDefinition,
        }
      : undefined);

  return {
    ...record,
    externalDefinition,
    studioMeaning,
    adoptionState: nextState,
    firstApprovedUse: nextFirstApprovedUse,
    updatedAt: now,
  };
}

export function updateLexiconRecordInStore(
  uid: string,
  recordId: string,
  nextState: LexiconAdoptionState,
  updates?: {
    studioMeaning?: string;
    externalDefinition?: string;
    firstApprovedUse?: LexicalFirstApprovedUse;
  }
): LexicalRecord[] {
  const current = readStorage(uid);
  const next = current.map((rec) =>
    rec.id === recordId ? transitionLexiconRecord(rec, nextState, updates) : rec
  );
  return saveUnratifiedLexicon(uid, next);
}

export function removeLexiconRecordInStore(uid: string, recordId: string): LexicalRecord[] {
  const current = readStorage(uid);
  return saveUnratifiedLexicon(
    uid,
    current.filter((r) => r.id !== recordId)
  );
}

export function partitionLexiconForDossier(records: LexicalRecord[]): {
  researched: LexicalRecord[];
  adopted: LexicalRecord[];
} {
  return {
    researched: records.filter(
      (r) => r.adoptionState === 'encountered' || r.adoptionState === 'contextualized'
    ),
    adopted: records.filter(
      (r) => r.adoptionState === 'adopted' || r.adoptionState === 'applied'
    ),
  };
}

export function buildLexiconDirectiveBlock(record: LexicalRecord): string {
  const lines = [
    `[LEXICON DIRECTIVE · ${record.term.toUpperCase()}]`,
    `Status: ${record.adoptionState.toUpperCase()}`,
    `External Definition: ${record.externalDefinition}`,
  ];
  if (record.studioMeaning) {
    lines.push(`Mimi Studio Meaning: ${record.studioMeaning}`);
  }
  if (record.firstApprovedUse) {
    lines.push(
      `First Approved Callback: "${record.firstApprovedUse.zineTitle}"`
    );
  }
  return lines.join('\n');
}

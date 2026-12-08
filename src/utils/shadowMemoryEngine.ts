import {
  Anchor,
  ConcordanceMotif,
  ConcordanceSourceType,
  EditReport,
  LexicalRecord,
  PocketItem,
  ResearchFinding,
  ScryKeywordTelemetryItem,
  UniversalReference,
  WardrobeItem,
  WorktableDraft,
  ZineMetadata,
} from '../types';
import {
  cosineSimilarity,
  computeDeterministicSemanticVector,
} from './scryTelemetryAndVectors';

export type ShadowMemoryKind =
  | 'scry_finding'
  | 'pocket_item'
  | 'zine_draft'
  | 'material_trace'
  | 'lexicon_motif'
  | 'dormant_motif';

export type ShadowMemoryState =
  | 'proposed'
  | 'dormant'
  | 'draft'
  | 'rejected'
  | 'archived';

export interface ShadowMemoryEntry {
  id: string;
  sourceId: string;
  kind: ShadowMemoryKind;
  chamberLabel: string;
  title: string;
  summary: string;
  detailText: string;
  provenance: string;
  state: ShadowMemoryState;
  timestamp: number;
  tags: string[];
  imageUrl?: string;
  studioSourceType?: ConcordanceSourceType;
  matchedTerms: string[];
  relevanceScore: number;
  matchReason: string;
}

export interface ShadowMemoryCorpusInput {
  scryFindings?: ResearchFinding[];
  pocketItems?: PocketItem[];
  zines?: ZineMetadata[];
  drafts?: WorktableDraft[];
  wardrobeItems?: WardrobeItem[];
  edits?: EditReport[];
  anchors?: Anchor[];
  lexiconTerms?: LexicalRecord[];
  motifs?: ConcordanceMotif[];
  keywords?: ScryKeywordTelemetryItem[];
  dismissedIds?: string[];
}

export interface ShadowMemoryQueryOptions {
  query?: string;
  kindFilter?: 'all' | ShadowMemoryKind;
  stateFilter?: 'all' | ShadowMemoryState;
  limit?: number;
  includeDismissed?: boolean;
}

export interface ShadowMemoryQueryResult {
  entries: ShadowMemoryEntry[];
  totalCorpusCount: number;
  countsByKind: Record<ShadowMemoryKind, number>;
  matchedQueryTokens: string[];
}

const DISMISSED_KEY_PREFIX = 'mimi_shadow_dismissed_v1_';

export function getDismissedShadowIds(uid: string = 'ghost_user'): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(`${DISMISSED_KEY_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function dismissShadowEntryId(
  entryId: string,
  uid: string = 'ghost_user'
): string[] {
  const existing = getDismissedShadowIds(uid);
  const next = Array.from(new Set([entryId, ...existing]));
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${DISMISSED_KEY_PREFIX}${uid}`, JSON.stringify(next));
    }
  } catch {}
  return next;
}

export function restoreDismissedShadowIds(uid: string = 'ghost_user'): string[] {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(`${DISMISSED_KEY_PREFIX}${uid}`);
    }
  } catch {}
  return [];
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'into',
  'that',
  'this',
  'your',
  'about',
  'over',
  'under',
  'through',
  'between',
  'after',
  'before',
  'study',
  'item',
  'archive',
]);

export function tokenizeQuery(query: string): string[] {
  return Array.from(
    new Set(
      (query || '')
        .toLowerCase()
        .replace(/::/g, ' ')
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
    )
  );
}

function safeTimestamp(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function normalizeTags(list: Array<string | undefined | null>): string[] {
  return Array.from(
    new Set(
      list
        .map((v) => String(v || '').trim())
        .filter((v) => v.length > 0 && v.length <= 48)
    )
  ).slice(0, 8);
}

/**
 * Collects genuine, account-bound Shadow Memory records across all chambers:
 * unpromoted/rejected Scry findings, Pocket fragments, unfinished Worktable drafts &
 * older Zines, unused/desired Wardrobe & proposed Edit relationships, unratified Lexicon
 * & proposed Motifs, and real dormant keyword motifs backed by user corpus hits.
 */
export function collectShadowMemoryEntries(
  corpus: ShadowMemoryCorpusInput
): ShadowMemoryEntry[] {
  const entries: ShadowMemoryEntry[] = [];
  const seenIds = new Set<string>();
  const now = Date.now();
  const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;

  const pushEntry = (entry: Omit<ShadowMemoryEntry, 'matchedTerms' | 'relevanceScore' | 'matchReason'>) => {
    if (!entry.title.trim() || seenIds.has(entry.id)) return;
    seenIds.add(entry.id);
    entries.push({
      ...entry,
      matchedTerms: [],
      relevanceScore: 50,
      matchReason: entry.provenance,
    });
  };

  // 1. Scry Findings (unapproved/proposed, rejected counterpoints, or older dormant findings)
  for (const f of corpus.scryFindings || []) {
    const state: ShadowMemoryState =
      f.approvalState === 'rejected'
        ? 'rejected'
        : f.approvalState === 'approved'
        ? 'dormant'
        : 'proposed';
    const ts = safeTimestamp(f.updatedAt || f.createdAt, now);
    pushEntry({
      id: `shadow_scry_${f.id}`,
      sourceId: f.id,
      kind: 'scry_finding',
      chamberLabel: 'Scry',
      title: f.title || 'Untitled Scry Reference',
      summary: f.retrievedEvidence || f.whyItConnects || f.modelInterpretation || '',
      detailText: [
        f.title,
        f.creatorOrEra,
        f.category,
        f.query,
        f.retrievedEvidence,
        f.modelInterpretation,
        f.whyItConnects,
        ...(f.matchedZineKeywords || []),
      ]
        .filter(Boolean)
        .join(' '),
      provenance: `${f.mode} · ${f.category}${f.query ? ` · Query: ${f.query}` : ''}`,
      state,
      timestamp: ts,
      tags: normalizeTags([f.category, f.mode, f.creatorOrEra, ...(f.matchedZineKeywords || [])]),
      imageUrl: f.visualPreviewUrl,
      studioSourceType: 'scry_finding',
    });
  }

  // 2. Pocket Fragments (images, saved plates, mirror readings, omens, scripts, zine cards)
  for (const p of corpus.pocketItems || []) {
    const title =
      p.content?.zineTitle ||
      p.content?.plateHeadline ||
      p.content?.scriptHeadline ||
      (p.content?.prompt ? p.content.prompt.slice(0, 72) : '') ||
      (p.content?.omenText ? p.content.omenText.slice(0, 72) : '') ||
      `Pocket ${p.type.replace(/_/g, ' ')}`;
    const summary =
      p.content?.prompt ||
      p.content?.omenText ||
      p.content?.scriptBody ||
      p.content?.mirrorReading?.reflectiveInterpretation ||
      p.content?.mirrorReading?.todaysMotif?.summary ||
      p.content?.zineArchetype ||
      `Saved ${p.type.replace(/_/g, ' ')} fragment in Pocket custody.`;
    const state: ShadowMemoryState = p.archived
      ? 'archived'
      : p.approvalState === 'approved'
      ? 'dormant'
      : 'proposed';
    pushEntry({
      id: `shadow_pocket_${p.id}`,
      sourceId: p.id,
      kind: 'pocket_item',
      chamberLabel: 'Pocket',
      title,
      summary,
      detailText: [
        title,
        summary,
        p.type,
        p.content?.zineTone,
        p.content?.zineArchetype,
        p.content?.plateLayout,
      ]
        .filter(Boolean)
        .join(' '),
      provenance: `Pocket ${p.type.replace(/_/g, ' ')}${p.pinned ? ' · Pinned' : ''}`,
      state,
      timestamp: safeTimestamp(p.savedAt, now),
      tags: normalizeTags([p.type.replace(/_/g, ' '), p.content?.zineTone, p.content?.zineArchetype]),
      imageUrl: p.content?.imageUrl || p.content?.coverImageUrl,
      studioSourceType: 'pocket_item',
    });
  }

  // 3. Worktable Drafts & Dormant Zines
  for (const draft of corpus.drafts || []) {
    const rawPrompt = (draft.input || '').trim();
    const title = draft.title || rawPrompt.slice(0, 68) || 'Untitled Worktable Draft';
    const draftTone = draft.tone || draft.selectedTone;
    pushEntry({
      id: `shadow_draft_${draft.id}`,
      sourceId: draft.id,
      kind: 'zine_draft',
      chamberLabel: 'Worktable Draft',
      title,
      summary: rawPrompt || 'Unfinished Studio draft preserved on the Worktable.',
      detailText: [title, rawPrompt, draftTone].filter(Boolean).join(' '),
      provenance: `Unfinished Studio Draft${draftTone ? ` · ${draftTone}` : ''}`,
      state: 'draft',
      timestamp: safeTimestamp(draft.updatedAt || draft.createdAt, now),
      tags: normalizeTags(['draft', draftTone]),
    });
  }

  for (const z of corpus.zines || []) {
    const ts = safeTimestamp(z.timestamp, now);
    const isOlder = now - ts > fourteenDaysMs;
    const isArchived = z.lifecycleState === 'archived' || z.lifecycleState === 'draft';
    const seedPrompt = z.content?.seedPrompt || '';
    const thesis = z.content?.editorialThesis?.subject || z.content?.culturalContext || '';
    const summary =
      thesis ||
      seedPrompt ||
      z.content?.expanded_reflection ||
      z.content?.oracular_mirror ||
      `Saved issue in ${z.tone || 'Editorial'} tone.`;

    pushEntry({
      id: `shadow_zine_${z.id}`,
      sourceId: z.id,
      kind: 'zine_draft',
      chamberLabel: 'Zine Archive',
      title: z.title || 'Untitled Zine Issue',
      summary,
      detailText: [
        z.title,
        z.tone,
        seedPrompt,
        thesis,
        z.content?.culturalContext,
        z.content?.expanded_reflection,
        z.content?.editorialThesis?.conceptualTension,
        ...(z.content?.pages || []).map((a) => `${a.headline || ''} ${a.bodyCopy || ''}`),
      ]
        .filter(Boolean)
        .join(' '),
      provenance: `${isArchived ? 'Archived' : isOlder ? 'Dormant' : 'Recent'} Issue · ${z.tone || 'Editorial'}`,
      state: isArchived ? 'archived' : 'dormant',
      timestamp: ts,
      tags: normalizeTags([z.tone, ...(z.content?.editorialThesis?.inquiryDomains || [])]),
      imageUrl: z.coverImageUrl || undefined,
      studioSourceType: 'previous_zine',
    });
  }

  // 4. Material Traces: Wardrobe items (wishlist, considering, archived, or unworn) + proposed Edit relationships
  for (const item of corpus.wardrobeItems || []) {
    const isWanted = item.status === 'wishlist' || item.status === 'considering';
    const isShadowCandidate =
      isWanted ||
      item.status === 'archived' ||
      (item.wearCount ?? 0) === 0 ||
      Boolean(item.userCommentary);
    if (!isShadowCandidate) continue;
    const summary =
      item.userCommentary ||
      item.stylingNotes ||
      [item.materials, item.silhouette, item.color, item.brandOrMaker]
        .filter(Boolean)
        .join(' · ');
    pushEntry({
      id: `shadow_wardrobe_${item.id}`,
      sourceId: item.id,
      kind: 'material_trace',
      chamberLabel: 'Wardrobe',
      title: item.title,
      summary: summary || `${item.category} material specimen.`,
      detailText: [
        item.title,
        item.category,
        item.brandOrMaker,
        item.materials,
        item.silhouette,
        item.color,
        item.userCommentary,
        item.stylingNotes,
        ...(item.aestheticTags || []),
        ...(item.aliases || []),
      ]
        .filter(Boolean)
        .join(' '),
      provenance: `Wardrobe · ${item.status} · ${item.category}${item.brandOrMaker ? ` (${item.brandOrMaker})` : ''}`,
      state: item.status === 'archived' ? 'archived' : isWanted ? 'proposed' : 'dormant',
      timestamp: safeTimestamp(item.updatedAt || item.createdAt, now),
      tags: normalizeTags([item.category, item.color, item.materials, ...(item.aestheticTags || [])]),
      imageUrl: item.imageUrl || item.assetDataUrl || undefined,
      studioSourceType: 'wardrobe_item',
    });
  }

  for (const edit of corpus.edits || []) {
    const proposedRels = (edit.relationships || []).filter((r) => r.approvalState !== 'approved');
    if (proposedRels.length > 0 || edit.editorialThesis) {
      const summary =
        proposedRels.length > 0
          ? `${proposedRels.length} unapproved curatorial relationship${proposedRels.length === 1 ? '' : 's'}: ${proposedRels[0].rationale}`
          : edit.editorialThesis || `Curated Edit with ${edit.members?.length || 0} items.`;
      pushEntry({
        id: `shadow_edit_${edit.id}`,
        sourceId: edit.id,
        kind: 'material_trace',
        chamberLabel: 'The Edit',
        title: edit.title,
        summary,
        detailText: [
          edit.title,
          edit.editorialThesis,
          edit.inquiryQuestion,
          ...proposedRels.map((r) => `${r.relationshipType} ${r.rationale}`),
        ]
          .filter(Boolean)
          .join(' '),
        provenance: `The Edit · ${proposedRels.length > 0 ? `${proposedRels.length} Proposed Links` : 'Curatorial Board'}`,
        state: proposedRels.length > 0 ? 'proposed' : 'dormant',
        timestamp: safeTimestamp(edit.updatedAt || edit.createdAt, now),
        tags: normalizeTags(['The Edit', ...proposedRels.map((r) => r.relationshipType)]),
        studioSourceType: 'edit',
      });
    }
  }

  // 5. Unratified Lexicon Terms & Proposed Motifs / Anchors
  for (const lex of corpus.lexiconTerms || []) {
    if (lex.adoptionState === 'applied') continue;
    pushEntry({
      id: `shadow_lex_${lex.id}`,
      sourceId: lex.id,
      kind: 'lexicon_motif',
      chamberLabel: 'Lexicon',
      title: lex.term,
      summary: lex.studioMeaning || lex.externalDefinition || 'Unratified studio vocabulary term.',
      detailText: [lex.term, lex.studioMeaning, lex.externalDefinition, lex.partOfSpeech]
        .filter(Boolean)
        .join(' '),
      provenance: `Unratified Lexicon · ${lex.adoptionState}`,
      state: lex.adoptionState === 'adopted' ? 'dormant' : 'proposed',
      timestamp: safeTimestamp(lex.updatedAt || lex.createdAt, now),
      tags: normalizeTags(['lexicon', lex.adoptionState, lex.partOfSpeech]),
    });
  }

  for (const motif of corpus.motifs || []) {
    const isShadow = motif.approvalState !== 'approved' || motif.appearances.length <= 1;
    if (!isShadow) continue;
    pushEntry({
      id: `shadow_motif_${motif.id}`,
      sourceId: motif.id,
      kind: 'lexicon_motif',
      chamberLabel: 'Continuum Motif',
      title: `${motif.motifCode}: ${motif.title}`,
      summary: motif.approvedMeaning || `Tracked ${motif.kind} motif across ${motif.appearances.length} issue(s).`,
      detailText: [
        motif.motifCode,
        motif.title,
        motif.kind,
        motif.approvedMeaning,
        ...motif.appearances.map((a) => `${a.zineTitle} ${a.notes || ''}`),
      ]
        .filter(Boolean)
        .join(' '),
      provenance: `Continuum · ${motif.approvalState} · ${motif.appearances.length} appearance(s)`,
      state: motif.approvalState === 'approved' ? 'dormant' : 'proposed',
      timestamp: safeTimestamp(motif.updatedAt || motif.createdAt, now),
      tags: normalizeTags([motif.kind, motif.approvalState]),
      studioSourceType: 'motif',
    });
  }

  for (const anc of corpus.anchors || []) {
    if (anc.approvalState === 'approved' && (anc.usageCount || 0) > 1) continue;
    pushEntry({
      id: `shadow_anchor_${anc.id}`,
      sourceId: anc.id,
      kind: 'lexicon_motif',
      chamberLabel: 'Semantic Anchor',
      title: anc.label,
      summary: anc.description || `Underused ${anc.anchorType.replace(/_/g, ' ')} anchor.`,
      detailText: [anc.label, anc.description, anc.anchorType].filter(Boolean).join(' '),
      provenance: `Anchor · ${anc.approvalState} · Used ${anc.usageCount || 0}x`,
      state: anc.approvalState === 'rejected' ? 'rejected' : anc.approvalState === 'proposed' ? 'proposed' : 'dormant',
      timestamp: safeTimestamp(anc.updatedAt || anc.createdAt, now),
      tags: normalizeTags([anc.anchorType.replace(/_/g, ' ')]),
    });
  }

  // 6. Real Dormant Keyword Motifs (ONLY those actually grounded in Zines or Pocket items)
  for (const kw of corpus.keywords || []) {
    if (kw.cadence !== 'dormant_shadow' && kw.cadence !== 'rising') continue;
    if (kw.zineCount === 0 && kw.pocketCount === 0 && kw.count <= 1) continue;
    pushEntry({
      id: `shadow_kw_${kw.keyword.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      sourceId: kw.keyword,
      kind: 'dormant_motif',
      chamberLabel: 'Motif Telemetry',
      title: kw.keyword,
      summary:
        kw.zineTitles.length > 0
          ? `Recurring ${kw.cadence.replace('_', ' ')} motif (${kw.count} hits across ${kw.zineTitles.slice(0, 3).join(', ')}).`
          : `Recurring ${kw.cadence.replace('_', ' ')} motif (${kw.count} hits across Pocket & saved archives).`,
      detailText: [kw.keyword, kw.category, ...kw.zineTitles].filter(Boolean).join(' '),
      provenance: `${kw.cadence === 'dormant_shadow' ? 'Dormant Shadow Motif' : 'Rising Motif'} · ${kw.count} hits · ${kw.tasteAffinity}% affinity`,
      state: 'dormant',
      timestamp: now - 3600 * 1000,
      tags: normalizeTags([kw.category, kw.cadence.replace('_', ' ')]),
    });
  }

  return entries;
}

/**
 * Queries, filters, and relevance-ranks Shadow Memory entries using combined
 * lexical token matching + 64D semantic cosine similarity + dormancy priority.
 */
export function queryShadowMemory(
  corpus: ShadowMemoryCorpusInput,
  options: ShadowMemoryQueryOptions = {}
): ShadowMemoryQueryResult {
  const {
    query = '',
    kindFilter = 'all',
    stateFilter = 'all',
    limit = 40,
    includeDismissed = false,
  } = options;

  const dismissedSet = new Set(corpus.dismissedIds || []);
  const allEntries = collectShadowMemoryEntries(corpus).filter(
    (e) => includeDismissed || !dismissedSet.has(e.id)
  );

  const countsByKind: Record<ShadowMemoryKind, number> = {
    scry_finding: 0,
    pocket_item: 0,
    zine_draft: 0,
    material_trace: 0,
    lexicon_motif: 0,
    dormant_motif: 0,
  };
  for (const entry of allEntries) {
    countsByKind[entry.kind] = (countsByKind[entry.kind] || 0) + 1;
  }

  const queryTokens = tokenizeQuery(query);
  const trimmedQuery = query.trim();
  const queryVec = trimmedQuery
    ? computeDeterministicSemanticVector(trimmedQuery, 64)
    : null;

  const scored = allEntries
    .filter((entry) => {
      if (kindFilter !== 'all' && entry.kind !== kindFilter) return false;
      if (stateFilter !== 'all' && entry.state !== stateFilter) return false;
      return true;
    })
    .map((entry) => {
      if (!trimmedQuery) {
        // Default browse ranking: prioritize actionable proposed/draft items & recent items
        const stateBonus =
          entry.state === 'proposed'
            ? 24
            : entry.state === 'draft'
            ? 20
            : entry.state === 'dormant'
            ? 14
            : entry.state === 'rejected'
            ? 6
            : 4;
        const kindBonus =
          entry.kind === 'scry_finding'
            ? 10
            : entry.kind === 'pocket_item'
            ? 9
            : entry.kind === 'zine_draft'
            ? 8
            : entry.kind === 'material_trace'
            ? 7
            : 5;
        const baseScore = Math.min(96, 52 + stateBonus + kindBonus);
        return {
          ...entry,
          matchedTerms: [],
          relevanceScore: baseScore,
          matchReason:
            entry.state === 'proposed'
              ? `Unreviewed ${entry.chamberLabel} trace awaiting approval or Studio binding.`
              : entry.state === 'draft'
              ? `Unfinished Worktable draft ready to resume in Studio.`
              : entry.provenance,
        };
      }

      const lowerTitle = entry.title.toLowerCase();
      const lowerDetail = entry.detailText.toLowerCase();
      const matchedTerms: string[] = [];
      let lexicalScore = 0;

      if (lowerTitle.includes(trimmedQuery.toLowerCase())) {
        lexicalScore += 55;
      } else if (lowerDetail.includes(trimmedQuery.toLowerCase())) {
        lexicalScore += 38;
      }

      for (const tok of queryTokens) {
        if (lowerTitle.includes(tok)) {
          matchedTerms.push(tok);
          lexicalScore += 24;
        } else if (lowerDetail.includes(tok)) {
          matchedTerms.push(tok);
          lexicalScore += 14;
        }
      }

      const entryVec = computeDeterministicSemanticVector(
        `${entry.title} ${entry.summary} ${entry.tags.join(' ')}`,
        64
      );
      const cosine = queryVec ? Math.max(0, cosineSimilarity(queryVec, entryVec)) : 0;
      const semanticScore = Math.round(cosine * 42);

      const totalScore = Math.min(99, Math.round(lexicalScore + semanticScore));
      const uniqueMatched = Array.from(new Set(matchedTerms));
      const matchReason =
        uniqueMatched.length > 0
          ? `Matched “${uniqueMatched.slice(0, 4).join('”, “')}” in ${entry.chamberLabel}`
          : cosine >= 0.22
          ? `Semantic vector resonance (${Math.round(cosine * 100)}%) in ${entry.chamberLabel}`
          : `Related trace from ${entry.chamberLabel}`;

      return {
        ...entry,
        matchedTerms: uniqueMatched,
        relevanceScore: totalScore,
        matchReason,
      };
    })
    .filter((entry) => {
      if (!trimmedQuery) return true;
      // When searching, exclude completely unrelated zero-overlap noise
      return entry.matchedTerms.length > 0 || entry.relevanceScore >= 18;
    })
    .sort((a, b) => {
      if (b.relevanceScore !== a.relevanceScore) {
        return b.relevanceScore - a.relevanceScore;
      }
      return b.timestamp - a.timestamp;
    })
    .slice(0, limit);

  return {
    entries: scored,
    totalCorpusCount: allEntries.length,
    countsByKind,
    matchedQueryTokens: queryTokens,
  };
}

/**
 * Converts a Shadow Memory entry into a typed Studio Concordance reference when supported,
 * plus a clean fallback prompt seed for entries without a direct sourceType.
 */
export function buildStudioBridgeFromShadowEntry(entry: ShadowMemoryEntry): {
  concordanceRef?: UniversalReference;
  promptSeed: string;
} {
  const promptSeed = `Revisit Shadow Memory trace “${entry.title}” (${entry.chamberLabel}): ${entry.summary.slice(0, 260)}`;

  if (!entry.studioSourceType) {
    return { promptSeed };
  }

  const intentByType: Record<ConcordanceSourceType, UniversalReference['intent']> = {
    wardrobe_item: 'material',
    edit: 'thesis',
    pocket_item: 'semiotic',
    specimen: 'semiotic',
    darkroom_treatment: 'composition',
    scry_finding: 'research',
    scribe_sample: 'narrative',
    signature_dimension: 'thesis',
    previous_zine: 'narrative',
    motif: 'semiotic',
    doll_subject: 'feature',
    doll_manifestation: 'feature',
  };

  const aliasSlug = entry.title
    .replace(/[^a-zA-Z0-9]+/g, '')
    .slice(0, 24);

  const concordanceRef: UniversalReference = {
    referenceId: `ref_shadow_${entry.sourceId}_${Date.now().toString(36)}`,
    sourceType: entry.studioSourceType,
    sourceId: entry.sourceId,
    sourceVersion: 1,
    displayLabel: entry.title,
    aliasToken: aliasSlug ? `@${aliasSlug}` : undefined,
    intent: intentByType[entry.studioSourceType] || 'research',
    fidelity: 'interpretive',
    authorizedFields: ['metadata', 'research', 'commentary'],
    publicationPermission: false,
  };

  return { concordanceRef, promptSeed };
}

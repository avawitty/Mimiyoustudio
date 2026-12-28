import type {
  ExpressiveStatement,
  TailorCalibrationInput,
  ToneTag,
  WorktableDraft,
  ZineMetadata,
} from '../types';
import {
  cleanMeaningfulList,
  isMeaningfulCreatorValue,
  normalizeExpressiveOntology,
} from './tailorExpressiveOntology';

export type JournalTouchpointKind =
  | 'visual_object'
  | 'material'
  | 'palette'
  | 'atmosphere'
  | 'theme'
  | 'lexicon'
  | 'tone'
  | 'treatment';

export interface JournalTouchpoint {
  id: string;
  kind: JournalTouchpointKind;
  label: string;
  detail?: string;
  sourceZineId: string;
  sourceZineTitle: string;
  sourceCoverUrl?: string | null;
  count: number;
  alreadyInProfile: boolean;
}

export interface JournalSourceDigest {
  id: string;
  title: string;
  kind: 'zine' | 'draft';
  tone?: string;
  coverImageUrl?: string | null;
  timestamp: number;
  touchpointCount: number;
}

export interface JournalExtractionResult {
  sources: JournalSourceDigest[];
  touchpoints: JournalTouchpoint[];
  newTouchpoints: JournalTouchpoint[];
  byKind: Record<JournalTouchpointKind, JournalTouchpoint[]>;
  dominantTones: string[];
  candidateHexes: string[];
  candidateMaterials: string[];
  candidateVocabulary: string[];
  candidateAtmospheres: string[];
  candidateThemes: string[];
  candidateLexicon: Array<{ term: string; detail?: string; zineTitle: string }>;
}

const HEX_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const MATERIAL_SCAN_PATTERNS: Array<{ re: RegExp; label: string }> = [
  { re: /\btravertine\b/i, label: 'Honed travertine' },
  { re: /\blimestone\b/i, label: 'Raw limestone' },
  { re: /\bcotton rag\b/i, label: 'Uncoated cotton rag' },
  { re: /\bvellum\b/i, label: 'Translucent vellum' },
  { re: /\braw linen|linen\b/i, label: 'Raw linen' },
  { re: /\bsilver[- ]gelatin|silver[- ]halide\b/i, label: '35mm silver halide' },
  { re: /\bbrushed brass|patina brass|brass\b/i, label: 'Brushed brass patina' },
  { re: /\bfrosted glass|smoked glass\b/i, label: 'Smoked & frosted glass' },
  { re: /\bobsidian\b/i, label: 'Obsidian glass' },
  { re: /\bconcrete\b/i, label: 'Board-formed concrete' },
  { re: /\bceramic|porcelain|stoneware\b/i, label: 'Matte ceramic stoneware' },
  { re: /\bvelvet|silk\b/i, label: 'Raw silk & velvet' },
  { re: /\bplaster|limewash\b/i, label: 'Lime plaster' },
];

export function createEmptyJournalExtraction(): JournalExtractionResult {
  return {
    sources: [],
    touchpoints: [],
    newTouchpoints: [],
    byKind: {
      visual_object: [],
      material: [],
      palette: [],
      atmosphere: [],
      theme: [],
      lexicon: [],
      tone: [],
      treatment: [],
    },
    dominantTones: [],
    candidateHexes: [],
    candidateMaterials: [],
    candidateVocabulary: [],
    candidateAtmospheres: [],
    candidateThemes: [],
    candidateLexicon: [],
  };
}

function asCleanString(raw: unknown): string {
  if (typeof raw === 'string') return raw.trim();
  if (raw && typeof raw === 'object') {
    const rec = raw as Record<string, unknown>;
    const candidate = rec.label ?? rec.name ?? rec.title ?? rec.hex ?? rec.value ?? rec.term;
    if (typeof candidate === 'string') return candidate.trim();
  }
  return '';
}

function asSafeArray<T = unknown>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/[,;·•/|]+/)
      .map((s) => s.trim())
      .filter(Boolean) as unknown as T[];
  }
  return [];
}

function slugKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9#]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function splitCleanTokens(raw?: unknown): string[] {
  const str = asCleanString(raw);
  if (!isMeaningfulCreatorValue(str)) return [];
  return str
    .split(/[,;·•/|]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 64 && isMeaningfulCreatorValue(s));
}

function buildExistingProfileIndex(calibration?: TailorCalibrationInput | null): Set<string> {
  if (!calibration || typeof calibration !== 'object') return new Set();
  const ontology = normalizeExpressiveOntology(calibration.expressiveOntology);
  const items = [
    ...cleanMeaningfulList(calibration.visualVocabulary),
    ...cleanMeaningfulList(calibration.materiality),
    ...cleanMeaningfulList(calibration.culturalLineage),
    ...cleanMeaningfulList(calibration.narrativeRegister),
    ...cleanMeaningfulList(calibration.chromatics?.favoriteColors),
    ...cleanMeaningfulList(ontology.aestheticAura?.conceptualAssociations),
    ...cleanMeaningfulList(ontology.culturalPositioning?.symbolicMotifs),
    ...cleanMeaningfulList(ontology.culturalPositioning?.recurringThemes),
  ];
  return new Set(items.map((item) => item.toLowerCase()));
}

/**
 * Extracts aesthetic touchpoints across recent zines and journal drafts, deduplicating
 * against the creator's current Tailor calibration and preserving exact source provenance.
 * Defensive against legacy/partial/LLM-shaped Firestore records so Tailor never crashes.
 */
export function extractJournalTouchpointsFromZines(params: {
  zines: ZineMetadata[];
  drafts?: WorktableDraft[];
  calibration: TailorCalibrationInput;
  maxZines?: number;
  selectedSourceIds?: string[] | null;
}): JournalExtractionResult {
  try {
    const { zines = [], drafts = [], calibration, maxZines = 8, selectedSourceIds } = params || {};
    const existingSet = buildExistingProfileIndex(calibration);
    const selectedSet =
      Array.isArray(selectedSourceIds) && selectedSourceIds.length > 0
        ? new Set(selectedSourceIds.filter((id): id is string => typeof id === 'string'))
        : null;

    const safeZines = Array.isArray(zines) ? zines : [];
    const safeDrafts = Array.isArray(drafts) ? drafts : [];

    const sortedZines = [...safeZines]
      .filter((z) => Boolean(z && typeof z === 'object' && typeof z.id === 'string' && z.id && asCleanString(z.title)))
      .sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0))
      .slice(0, maxZines);

    const sortedDrafts = [...safeDrafts]
      .filter(
        (d) =>
          Boolean(
            d &&
              typeof d === 'object' &&
              typeof d.id === 'string' &&
              d.id &&
              (asCleanString(d.title) || asCleanString(d.input))
          )
      )
      .sort(
        (a, b) =>
          (Number(b.updatedAt || b.createdAt) || 0) - (Number(a.updatedAt || a.createdAt) || 0)
      )
      .slice(0, 4);

    const touchpointMap = new Map<string, JournalTouchpoint>();
    const sourceCountById = new Map<string, number>();
    const toneFreq = new Map<string, number>();

    const register = (input: {
      kind: JournalTouchpointKind;
      label: unknown;
      detail?: unknown;
      sourceId: string;
      sourceTitle: string;
      coverUrl?: unknown;
    }) => {
      const cleanLabel = asCleanString(input.label);
      if (!isMeaningfulCreatorValue(cleanLabel)) return;
      if (input.kind === 'palette' && !HEX_RE.test(cleanLabel)) return;

      const cleanDetail = asCleanString(input.detail) || undefined;
      const cleanCover = typeof input.coverUrl === 'string' && input.coverUrl.trim() ? input.coverUrl.trim() : null;
      const normalizedLabel = input.kind === 'palette' ? cleanLabel.toUpperCase() : cleanLabel;
      const mapKey = `${input.kind}:${slugKey(normalizedLabel)}`;
      if (!slugKey(normalizedLabel)) return;

      const alreadyInProfile = existingSet.has(normalizedLabel.toLowerCase());

      sourceCountById.set(input.sourceId, (sourceCountById.get(input.sourceId) || 0) + 1);

      const existing = touchpointMap.get(mapKey);
      if (existing) {
        existing.count += 1;
        if (!existing.detail && cleanDetail) existing.detail = cleanDetail;
        return;
      }

      touchpointMap.set(mapKey, {
        id: `jt_${mapKey}`,
        kind: input.kind,
        label: normalizedLabel,
        detail: cleanDetail,
        sourceZineId: input.sourceId,
        sourceZineTitle: input.sourceTitle,
        sourceCoverUrl: cleanCover,
        count: 1,
        alreadyInProfile,
      });
    };

    for (const zine of sortedZines) {
      if (selectedSet && !selectedSet.has(zine.id)) continue;
      const title = asCleanString(zine.title);
      if (!title) continue;
      const content = zine.content && typeof zine.content === 'object' ? zine.content : undefined;
      const cover =
        (typeof zine.coverImageUrl === 'string' && zine.coverImageUrl.trim()) ||
        (typeof content?.coverMediaUrl === 'string' && content.coverMediaUrl.trim()) ||
        null;

      // 1. Tone
      const toneStr = asCleanString(zine.tone);
      if (isMeaningfulCreatorValue(toneStr)) {
        toneFreq.set(toneStr, (toneFreq.get(toneStr) || 0) + 1);
        register({
          kind: 'tone',
          label: toneStr,
          detail: `Editorial tone of “${title}”`,
          sourceId: zine.id,
          sourceTitle: title,
          coverUrl: cover,
        });
      }

      // 2. Semiotic touchpoint objects & substrates
      const semiotic = content?.semioticTouchpoints;
      if (semiotic && typeof semiotic === 'object') {
        const objects = [
          ...(semiotic.object && typeof semiotic.object === 'object' ? [semiotic.object] : []),
          ...(Array.isArray(semiotic.touchpoints) ? semiotic.touchpoints : []),
        ];
        for (const obj of objects) {
          if (!obj || typeof obj !== 'object') continue;
          const objLabel =
            asCleanString((obj as any).title) ||
            asCleanString((obj as any).name) ||
            asCleanString((obj as any).primaryObject);
          if (isMeaningfulCreatorValue(objLabel)) {
            register({
              kind: 'visual_object',
              label: objLabel,
              detail:
                asCleanString((obj as any).signified) ||
                asCleanString((obj as any).description) ||
                asCleanString((obj as any).category),
              sourceId: zine.id,
              sourceTitle: title,
              coverUrl: (obj as any).imageUrl || cover,
            });
          }
          if ((obj as any).materialSubstrate) {
            for (const mat of splitCleanTokens((obj as any).materialSubstrate)) {
              register({
                kind: 'material',
                label: mat,
                detail: `Material substrate from ${objLabel || title}`,
                sourceId: zine.id,
                sourceTitle: title,
                coverUrl: cover,
              });
            }
          }
        }

        if (semiotic.lexicon && typeof semiotic.lexicon === 'object') {
          const term = asCleanString(semiotic.lexicon.term);
          if (isMeaningfulCreatorValue(term)) {
            register({
              kind: 'lexicon',
              label: term,
              detail:
                asCleanString(semiotic.lexicon.definition) ||
                asCleanString(semiotic.lexicon.etymologyOrCadence) ||
                asCleanString(semiotic.lexicon.contextualUsage),
              sourceId: zine.id,
              sourceTitle: title,
              coverUrl: cover,
            });
          }
        }

        if (semiotic.inquiry && typeof semiotic.inquiry === 'object') {
          const fieldOrTopic = asCleanString(semiotic.inquiry.fieldOrTopic);
          if (isMeaningfulCreatorValue(fieldOrTopic)) {
            register({
              kind: 'theme',
              label: fieldOrTopic,
              detail:
                asCleanString(semiotic.inquiry.curatorialThesis) ||
                asCleanString(semiotic.inquiry.guidingQuestion),
              sourceId: zine.id,
              sourceTitle: title,
              coverUrl: cover,
            });
          }
        }
      }

      // 3. Tombstone materials
      if (content?.tombstone && typeof content.tombstone === 'object' && content.tombstone.materials) {
        for (const mat of splitCleanTokens(content.tombstone.materials)) {
          register({
            kind: 'material',
            label: mat,
            detail: `Cataloged in “${title}” colophon`,
            sourceId: zine.id,
            sourceTitle: title,
            coverUrl: cover,
          });
        }
      }

      // 4. Zine analysis (visual palette, emotional palette, themes, central metaphor, vibe index)
      const analysis = content?.analysis;
      if (analysis && typeof analysis === 'object') {
        for (const swatch of asSafeArray(analysis.visualPalette)) {
          const swatchStr = asCleanString(swatch);
          if (HEX_RE.test(swatchStr)) {
            register({
              kind: 'palette',
              label: swatchStr,
              detail: asCleanString(analysis.colorTheory) || `Chromatic swatch from “${title}”`,
              sourceId: zine.id,
              sourceTitle: title,
              coverUrl: cover,
            });
          }
        }
        for (const emo of asSafeArray(analysis.emotionalPalette)) {
          register({
            kind: 'atmosphere',
            label: emo,
            detail: `Emotional register in “${title}”`,
            sourceId: zine.id,
            sourceTitle: title,
            coverUrl: cover,
          });
        }
        for (const theme of asSafeArray(analysis.recurringThemes)) {
          register({
            kind: 'theme',
            label: theme,
            detail: `Recurring theme in “${title}”`,
            sourceId: zine.id,
            sourceTitle: title,
            coverUrl: cover,
          });
        }
        for (const vibe of asSafeArray(analysis.vibeIndex)) {
          register({
            kind: 'visual_object',
            label: vibe,
            detail: `Aesthetic index in “${title}”`,
            sourceId: zine.id,
            sourceTitle: title,
            coverUrl: cover,
          });
        }
        const metaphor = asCleanString(analysis.centralMetaphor);
        if (isMeaningfulCreatorValue(metaphor)) {
          register({
            kind: 'atmosphere',
            label: metaphor.slice(0, 72),
            detail: `Central metaphor of “${title}”`,
            sourceId: zine.id,
            sourceTitle: title,
            coverUrl: cover,
          });
        }
      }

      // 5. Active treatment & tags
      if (content?.activeTreatment && typeof content.activeTreatment === 'object') {
        const treatmentName = asCleanString(content.activeTreatment.name);
        if (isMeaningfulCreatorValue(treatmentName)) {
          register({
            kind: 'treatment',
            label: treatmentName,
            detail:
              asCleanString(content.activeTreatment.description) || `Image look used on “${title}”`,
            sourceId: zine.id,
            sourceTitle: title,
            coverUrl: cover,
          });
        }
      }

      for (const rawTag of asSafeArray(zine.tags)) {
        const tagStr = asCleanString(rawTag).replace(/^#/, '');
        if (tagStr) {
          register({
            kind: 'theme',
            label: tagStr,
            detail: `Tagged in “${title}”`,
            sourceId: zine.id,
            sourceTitle: title,
            coverUrl: cover,
          });
        }
      }

      // 6. Scan visual prompts & write-ups for physical materiality cues
      const safePages = Array.isArray(content?.pages) ? content.pages : [];
      const promptCorpus = [
        asCleanString(zine.coverImagePrompt),
        asCleanString(content?.coverImagePrompt),
        ...safePages
          .slice(0, 4)
          .map((p) =>
            p && typeof p === 'object'
              ? `${asCleanString((p as any).imagePrompt)} ${asCleanString((p as any).headline)}`
              : ''
          ),
      ].join(' ');
      for (const pat of MATERIAL_SCAN_PATTERNS) {
        if (pat.re.test(promptCorpus)) {
          register({
            kind: 'material',
            label: pat.label,
            detail: `Observed in plate direction of “${title}”`,
            sourceId: zine.id,
            sourceTitle: title,
            coverUrl: cover,
          });
        }
      }
    }

    // 7. Also scan recent unpublished journal drafts (WorktableDraft)
    for (const draft of sortedDrafts) {
      if (selectedSet && !selectedSet.has(draft.id)) continue;
      const title = asCleanString(draft.title) || 'Journal Draft';
      const rawTone = asCleanString(draft.selectedTone || draft.tone);
      if (isMeaningfulCreatorValue(rawTone)) {
        toneFreq.set(rawTone, (toneFreq.get(rawTone) || 0) + 1);
        register({
          kind: 'tone',
          label: rawTone,
          detail: `Draft journal note “${title}”`,
          sourceId: draft.id,
          sourceTitle: title,
        });
      }
      for (const topic of asSafeArray(draft.customTopicTags)) {
        register({
          kind: 'theme',
          label: topic,
          detail: `Topic in journal draft “${title}”`,
          sourceId: draft.id,
          sourceTitle: title,
        });
      }
      const textCorpus = `${asCleanString(draft.title)} ${asCleanString(draft.input)}`;
      for (const pat of MATERIAL_SCAN_PATTERNS) {
        if (pat.re.test(textCorpus)) {
          register({
            kind: 'material',
            label: pat.label,
            detail: `Noted in journal draft “${title}”`,
            sourceId: draft.id,
            sourceTitle: title,
          });
        }
      }
    }

    const allTouchpoints = Array.from(touchpointMap.values()).sort((a, b) => {
      if (a.alreadyInProfile !== b.alreadyInProfile) return a.alreadyInProfile ? 1 : -1;
      if (b.count !== a.count) return b.count - a.count;
      return a.label.localeCompare(b.label);
    });

    const newTouchpoints = allTouchpoints.filter((t) => !t.alreadyInProfile);

    const byKind: Record<JournalTouchpointKind, JournalTouchpoint[]> = {
      visual_object: [],
      material: [],
      palette: [],
      atmosphere: [],
      theme: [],
      lexicon: [],
      tone: [],
      treatment: [],
    };
    for (const tp of allTouchpoints) {
      byKind[tp.kind].push(tp);
    }

    const sources: JournalSourceDigest[] = [
      ...sortedZines.map((z) => ({
        id: z.id,
        title: asCleanString(z.title) || 'Untitled Zine',
        kind: 'zine' as const,
        tone: asCleanString(z.tone) || undefined,
        coverImageUrl:
          (typeof z.coverImageUrl === 'string' && z.coverImageUrl.trim()) ||
          (typeof z.content?.coverMediaUrl === 'string' && z.content.coverMediaUrl.trim()) ||
          null,
        timestamp: Number(z.timestamp) || 0,
        touchpointCount: sourceCountById.get(z.id) || 0,
      })),
      ...sortedDrafts.map((d) => ({
        id: d.id,
        title: asCleanString(d.title) || 'Untitled Journal Draft',
        kind: 'draft' as const,
        tone: asCleanString(d.selectedTone || d.tone) || undefined,
        coverImageUrl: null,
        timestamp: Number(d.updatedAt || d.createdAt) || 0,
        touchpointCount: sourceCountById.get(d.id) || 0,
      })),
    ];

    const dominantTones = Array.from(toneFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tone]) => tone);

    const pickNewFirst = (list: JournalTouchpoint[], limit: number) =>
      [...list.filter((i) => !i.alreadyInProfile), ...list.filter((i) => i.alreadyInProfile)].slice(
        0,
        limit
      );

    return {
      sources,
      touchpoints: allTouchpoints,
      newTouchpoints,
      byKind,
      dominantTones,
      candidateHexes: pickNewFirst(byKind.palette, 6).map((t) => t.label),
      candidateMaterials: pickNewFirst(byKind.material, 6).map((t) => t.label),
      candidateVocabulary: pickNewFirst(
        [...byKind.visual_object, ...byKind.treatment],
        6
      ).map((t) => t.label),
      candidateAtmospheres: pickNewFirst(byKind.atmosphere, 5).map((t) => t.label),
      candidateThemes: pickNewFirst(byKind.theme, 6).map((t) => t.label),
      candidateLexicon: pickNewFirst(byKind.lexicon, 4).map((t) => ({
        term: t.label,
        detail: t.detail,
        zineTitle: t.sourceZineTitle,
      })),
    };
  } catch (err) {
    console.warn('[TailorJournalIntake] Safe fallback on malformed journal archive:', err);
    return createEmptyJournalExtraction();
  }
}

function mergeDistinctStrings(base: string[] | undefined, additions: string[], max: number): string[] {
  const existing = cleanMeaningfulList(base || []);
  const seen = new Set(existing.map((s) => s.toLowerCase()));
  const next = [...existing];
  for (const item of additions) {
    const clean = asCleanString(item);
    if (!isMeaningfulCreatorValue(clean)) continue;
    if (!seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      next.push(clean);
    }
  }
  return next.slice(0, max);
}

/**
 * Stages selected or newly discovered journal aesthetic touchpoints into the Tailor
 * calibration as a PROVISIONAL working draft (creatorConfirmed: false on provenance statements),
 * never silently overwriting approved laws or mixing Brand/Celestial layers.
 */
export function populateCalibrationFromJournalTouchpoints(params: {
  calibration: TailorCalibrationInput;
  extraction: JournalExtractionResult;
  onlyTouchpointIds?: string[];
  now?: number;
}): {
  nextCalibration: TailorCalibrationInput;
  addedCount: number;
  summary: string;
} {
  const { calibration, extraction, onlyTouchpointIds, now = Date.now() } = params;
  const ontology = normalizeExpressiveOntology(calibration.expressiveOntology);
  const aura = { ...ontology.aestheticAura! };
  const cp = { ...ontology.culturalPositioning! };

  const filterSet =
    onlyTouchpointIds && onlyTouchpointIds.length > 0 ? new Set(onlyTouchpointIds) : null;
  const targetItems = (extraction?.newTouchpoints || []).filter((tp) =>
    filterSet ? filterSet.has(tp.id) : true
  );

  if (targetItems.length === 0) {
    return {
      nextCalibration: calibration,
      addedCount: 0,
      summary: 'All discovered journal touchpoints are already represented in your Tailor profile.',
    };
  }

  const vocabAdds = targetItems
    .filter((t) => t.kind === 'visual_object' || t.kind === 'treatment')
    .slice(0, 6)
    .map((t) => t.label);
  const matAdds = targetItems
    .filter((t) => t.kind === 'material')
    .slice(0, 6)
    .map((t) => t.label);
  const hexAdds = targetItems
    .filter((t) => t.kind === 'palette')
    .slice(0, 4)
    .map((t) => t.label);
  const atmAdds = targetItems
    .filter((t) => t.kind === 'atmosphere')
    .slice(0, 4)
    .map((t) => t.label);
  const themeAdds = targetItems
    .filter((t) => t.kind === 'theme')
    .slice(0, 5)
    .map((t) => t.label);
  const toneAdds = targetItems
    .filter((t) => t.kind === 'tone')
    .slice(0, 3)
    .map((t) => t.label);
  const lexAdds = targetItems
    .filter((t) => t.kind === 'lexicon')
    .slice(0, 3)
    .map((t) => t.label);

  const nextVocab = mergeDistinctStrings(calibration.visualVocabulary, vocabAdds, 18);
  const nextMaterials = mergeDistinctStrings(calibration.materiality, matAdds, 18);
  const nextFavColors = mergeDistinctStrings(calibration.chromatics?.favoriteColors, hexAdds, 14);
  const nextRegisters = mergeDistinctStrings(
    Array.isArray(calibration.narrativeRegister) ? calibration.narrativeRegister.map(String) : [],
    toneAdds,
    12
  ) as ToneTag[];

  aura.conceptualAssociations = mergeDistinctStrings(
    aura.conceptualAssociations,
    [...themeAdds, ...lexAdds],
    12
  );
  if (!isMeaningfulCreatorValue(aura.emotionalAtmosphere) && atmAdds.length > 0) {
    aura.emotionalAtmosphere = `Atmosphere recurring across recent journals: ${atmAdds.join(', ')}.`;
  }
  cp.recurringThemes = mergeDistinctStrings(cp.recurringThemes, themeAdds, 12);
  cp.symbolicMotifs = mergeDistinctStrings(cp.symbolicMotifs, vocabAdds.slice(0, 4), 10);

  const sourceTitles = Array.from(new Set(targetItems.map((t) => t.sourceZineTitle))).slice(0, 4);
  const addedSummaryParts = [
    vocabAdds.length ? `${vocabAdds.length} visual touchpoint${vocabAdds.length === 1 ? '' : 's'}` : '',
    matAdds.length ? `${matAdds.length} material${matAdds.length === 1 ? '' : 's'}` : '',
    hexAdds.length ? `${hexAdds.length} swatch${hexAdds.length === 1 ? '' : 'es'}` : '',
    atmAdds.length ? `${atmAdds.length} atmosphere cue${atmAdds.length === 1 ? '' : 's'}` : '',
    themeAdds.length ? `${themeAdds.length} theme${themeAdds.length === 1 ? '' : 's'}` : '',
  ].filter(Boolean);

  const statements: ExpressiveStatement[] = [
    ...(ontology.statements || []),
    {
      id: `stmt_journal_seed_${now.toString(36)}`,
      domain: 'aestheticAura',
      statement: `Provisional synthesis from recent journals (${sourceTitles.join(', ')}): ${[
        ...vocabAdds.slice(0, 3),
        ...matAdds.slice(0, 3),
        ...atmAdds.slice(0, 2),
      ].join(', ')}.`,
      scope: 'personal',
      evidenceRefs: sourceTitles.map((t) => `zine:${t}`),
      creatorConfirmed: false, // Provisional until reviewed & approved in Dossier
      updatedAt: now,
    },
  ];

  const addedCount =
    vocabAdds.length +
    matAdds.length +
    hexAdds.length +
    atmAdds.length +
    themeAdds.length +
    toneAdds.length +
    lexAdds.length;

  return {
    nextCalibration: {
      ...calibration,
      visualVocabulary: nextVocab,
      materiality: nextMaterials,
      narrativeRegister: nextRegisters,
      chromatics: {
        ...calibration.chromatics,
        favoriteColors: nextFavColors,
      },
      expressiveOntology: {
        ...ontology,
        aestheticAura: aura,
        culturalPositioning: cp,
        statements,
      },
    },
    addedCount,
    summary: `Staged ${addedSummaryParts.join(', ')} from ${sourceTitles.join(', ')} into your provisional Tailor draft.`,
  };
}

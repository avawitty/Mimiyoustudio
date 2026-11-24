import type {
  CompiledMaterialReferenceContext,
  EditCuratorialRelationshipType,
  EditReport,
  MaterialIndexEntry,
  MaterialReference,
  MaterialReferenceFidelity,
  MaterialReferenceInstrument,
  MaterialReferenceIntent,
  MissingMaterialReference,
  ObjectLineageAppearance,
  ResolvedMaterialReference,
  WardrobeItem,
  WardrobeMaterialPassport,
  ZineContent,
  ZineMetadata,
} from '../types';

export const MATERIAL_REFERENCE_INTENTS: Array<{
  id: MaterialReferenceIntent;
  label: string;
  shortLabel: string;
  directive: string;
  defaultInstruments: MaterialReferenceInstrument[];
}> = [
  {
    id: 'feature',
    label: 'Feature Object',
    shortLabel: 'Feature',
    directive: 'Reference the item directly as a garment, prop, or focal visual subject.',
    defaultInstruments: ['threshold', 'cover_composer', 'screenwriter', 'acts', 'conclusion', 'continuum', 'export'],
  },
  {
    id: 'material',
    label: 'Material',
    shortLabel: 'Material',
    directive:
      'Extract texture, fabric, construction, and surface characteristics ONLY. Do NOT depict the literal garment or generate a product recommendation.',
    defaultInstruments: ['threshold', 'cover_composer', 'darkroom', 'acts', 'conclusion'],
  },
  {
    id: 'chromatic',
    label: 'Chromatic',
    shortLabel: 'Chromatic',
    directive:
      'Extract color values, tonal harmony, and surface finish interplay ONLY without featuring the literal object.',
    defaultInstruments: ['cover_composer', 'darkroom', 'acts'],
  },
  {
    id: 'styling',
    label: 'Styling / Silhouette',
    shortLabel: 'Styling',
    directive: 'Derive silhouette proportions, drape, pairing grammar, and visual restraint.',
    defaultInstruments: ['cover_composer', 'screenwriter', 'acts', 'darkroom'],
  },
  {
    id: 'semiotic',
    label: 'Semiotic',
    shortLabel: 'Semiotic',
    directive: 'Explore symbolic resonance, cultural meaning, motifs, and lexical associations.',
    defaultInstruments: ['threshold', 'semiotic_touchpoints', 'cultural_atlas', 'conclusion'],
  },
  {
    id: 'research',
    label: 'Research Lineage',
    shortLabel: 'Research',
    directive: 'Investigate documented historical era, craft provenance, and archival citations.',
    defaultInstruments: ['cultural_atlas', 'semiotic_touchpoints', 'conclusion'],
  },
  {
    id: 'narrative',
    label: 'Narrative Motif',
    shortLabel: 'Narrative',
    directive: 'Carry the item as a recurring narrative object, costume anchor, or memory motif across Acts 1–4.',
    defaultInstruments: ['threshold', 'screenwriter', 'acts', 'conclusion', 'continuum'],
  },
  {
    id: 'composition',
    label: 'Composition / Curatorial Set',
    shortLabel: 'Composition',
    directive: 'Treat the selected objects as an interrelated curatorial ensemble with defined roles and dialogue.',
    defaultInstruments: ['threshold', 'cover_composer', 'acts', 'darkroom', 'conclusion', 'export'],
  },
  {
    id: 'thesis',
    label: 'Editorial Thesis',
    shortLabel: 'Thesis',
    directive: 'Use the Edit thesis, tensions, and curatorial framing to anchor the conceptual argument of the zine.',
    defaultInstruments: ['threshold', 'cultural_atlas', 'semiotic_touchpoints', 'conclusion', 'continuum'],
  },
];

export const MATERIAL_REFERENCE_FIDELITY_OPTIONS: Array<{
  id: MaterialReferenceFidelity;
  label: string;
  guidance: string;
}> = [
  {
    id: 'literal',
    label: 'Literal',
    guidance: 'Preserve documented materials, colors, and silhouette faithfully without invention.',
  },
  {
    id: 'interpretive',
    label: 'Interpretive',
    guidance: 'Translate documented traits into editorial atmosphere while remaining traceable to the source.',
  },
  {
    id: 'abstract',
    label: 'Abstract',
    guidance: 'Distill only sensory essence, tension, and structural rhythm; avoid literal depiction.',
  },
];

export const EDIT_RELATIONSHIP_TYPE_LABELS: Record<EditCuratorialRelationshipType, string> = {
  material_rhyme: 'Material rhyme',
  chromatic_rhyme: 'Chromatic rhyme',
  historical_lineage: 'Historical lineage',
  contrast: 'Contrast',
  narrative_association: 'Narrative association',
  personal_significance: 'Personal significance',
  compositional_role: 'Compositional role',
};

export const INSTRUMENT_LABELS: Record<MaterialReferenceInstrument, string> = {
  threshold: 'Threshold',
  cover_composer: 'Cover Composer',
  cultural_atlas: 'Cultural Atlas',
  screenwriter: 'Screenwriter',
  acts: 'Acts 1–4',
  semiotic_touchpoints: 'Semiotic Touchpoints',
  darkroom: 'Darkroom',
  conclusion: 'Conclusion',
  continuum: 'Continuum',
  export: 'Export',
};

function splitListString(val?: string | string[]): string[] {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val.map((v) => String(v).trim()).filter(Boolean);
  }
  return String(val)
    .split(/[,;/·]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function normalizeAliasHandle(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^[@*]+/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '');
  if (!cleaned) return '@Specimen';
  return `@${cleaned}`;
}

export function buildWardrobeAlias(item: Pick<WardrobeItem, 'title' | 'aliases' | 'starTag' | 'id'>): string {
  if (Array.isArray(item.aliases) && item.aliases.length > 0 && item.aliases[0].trim()) {
    return normalizeAliasHandle(item.aliases[0]);
  }
  if (item.starTag && item.starTag.trim()) {
    return normalizeAliasHandle(item.starTag);
  }
  // CamelCase compact alias from title, e.g. "Ivory Silk Blouse" -> "@IvorySilkBlouse"
  const camel = String(item.title || item.id)
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  return normalizeAliasHandle(camel || item.id);
}

export function buildEditAlias(edit: Pick<EditReport, 'title' | 'alias' | 'id'>): string {
  if (edit.alias && edit.alias.trim()) {
    return normalizeAliasHandle(edit.alias);
  }
  const camel = String(edit.title || edit.id)
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  return normalizeAliasHandle(camel || edit.id);
}

/**
 * Derives a structured Material Passport from a canonical WardrobeItem without fabricating
 * missing fields (missing data stays empty/undefined).
 */
export function deriveMaterialPassport(item: WardrobeItem): WardrobeMaterialPassport {
  const existing = item.materialPassport;
  const materials = existing?.materials?.length
    ? [...existing.materials]
    : Array.from(new Set([...splitListString(item.fiber), ...splitListString(item.materials)]));
  const colors = existing?.colors?.length
    ? [...existing.colors]
    : splitListString(item.color);
  const textures = existing?.textures?.length
    ? [...existing.textures]
    : splitListString(item.weight);
  return {
    materials,
    colors,
    textures,
    silhouette: existing?.silhouette || item.silhouette || undefined,
    brand: existing?.brand || item.brandOrMaker || undefined,
    era:
      existing?.era ||
      (Array.isArray(item.season) ? item.season.join(', ') : item.season) ||
      undefined,
    finish: existing?.finish || undefined,
    construction: existing?.construction || item.care || undefined,
  };
}

export function getIntentMeta(intent: MaterialReferenceIntent) {
  return (
    MATERIAL_REFERENCE_INTENTS.find((i) => i.id === intent) ||
    MATERIAL_REFERENCE_INTENTS[0]
  );
}

export function createWardrobeMaterialReference(
  item: WardrobeItem,
  overrides: Partial<MaterialReference> = {}
): MaterialReference {
  const isPublicDefault =
    item.publicationAuthorized === true || item.visibility === 'public';
  return {
    referenceId: overrides.referenceId || `mref_w_${item.id}_${Date.now().toString(36)}`,
    sourceType: 'wardrobe_item',
    sourceId: item.id,
    sourceVersion: item.version || 1,
    displayLabel: item.title,
    aliasToken: buildWardrobeAlias(item),
    intent: overrides.intent || 'material',
    fidelity: overrides.fidelity || 'interpretive',
    includeImages: overrides.includeImages ?? false,
    includeMetadata: overrides.includeMetadata ?? true,
    includeCommentary: overrides.includeCommentary ?? Boolean(item.userCommentary || item.stylingNotes),
    publicationPermission: overrides.publicationPermission ?? isPublicDefault,
    targetInstruments: overrides.targetInstruments,
  };
}

export function createEditMaterialReference(
  edit: EditReport,
  overrides: Partial<MaterialReference> = {}
): MaterialReference {
  const isPublicDefault = edit.visibility === 'public';
  return {
    referenceId: overrides.referenceId || `mref_e_${edit.id}_${Date.now().toString(36)}`,
    sourceType: 'edit',
    sourceId: edit.id,
    sourceVersion: edit.version || 1,
    displayLabel: edit.title,
    aliasToken: buildEditAlias(edit),
    intent: overrides.intent || 'composition',
    selectedItemIds: overrides.selectedItemIds,
    fidelity: overrides.fidelity || 'interpretive',
    includeImages: overrides.includeImages ?? false,
    includeMetadata: overrides.includeMetadata ?? true,
    includeCommentary: overrides.includeCommentary ?? true,
    publicationPermission: overrides.publicationPermission ?? isPublicDefault,
    targetInstruments: overrides.targetInstruments,
  };
}

/** Navigation is contingent on a confirmed local save; referencing never grants publication. */
export async function sendSavedEditToStudio(
  report: EditReport,
  save: () => Promise<boolean>,
  send: (reference: MaterialReference, prompt: string) => void
): Promise<boolean> {
  if (!await save()) return false;
  const reference = createEditMaterialReference(report, { intent: 'composition' });
  send(reference, `Compose an editorial edition anchored by ${reference.aliasToken} (${report.title}).`);
  return true;
}

function extractItemEpistemicLayers(
  item: WardrobeItem,
  includeMetadata: boolean,
  includeCommentary: boolean
): {
  userFacts: string[];
  observedNotes: string[];
  researchRefs: string[];
  userCommentary?: string;
} {
  const passport = deriveMaterialPassport(item);
  const userFacts: string[] = [];
  if (includeMetadata) {
    if (passport.brand) userFacts.push(`Maker/Brand: ${passport.brand}`);
    if (item.category) userFacts.push(`Category: ${item.category}`);
    if (passport.materials.length > 0) userFacts.push(`Materials: ${passport.materials.join(', ')}`);
    if (passport.colors.length > 0) userFacts.push(`Color: ${passport.colors.join(', ')}`);
    if (passport.textures.length > 0) userFacts.push(`Texture/Weight: ${passport.textures.join(', ')}`);
    if (passport.silhouette) userFacts.push(`Silhouette: ${passport.silhouette}`);
    if (passport.era) userFacts.push(`Era/Season: ${passport.era}`);
    if (passport.finish) userFacts.push(`Finish: ${passport.finish}`);
    if (passport.construction) userFacts.push(`Construction/Care: ${passport.construction}`);
    if (item.provenance) userFacts.push(`Provenance: ${item.provenance}`);
    if (item.status) userFacts.push(`Ownership: ${item.status}`);
  }

  const observedNotes: string[] = [];
  if (Array.isArray(item.observations)) {
    for (const obs of item.observations) {
      if (obs?.note) {
        observedNotes.push(`[${obs.category} · ${obs.provenance}] ${obs.note}`);
      }
    }
  }

  const researchRefs: string[] = [];
  if (Array.isArray(item.researchRefs)) {
    researchRefs.push(...item.researchRefs.filter(Boolean));
  }
  if (Array.isArray(item.semioticRefs)) {
    researchRefs.push(...item.semioticRefs.map((s) => `Semiotic motif: ${s}`));
  }
  if (item.makerProvenanceNotes) {
    researchRefs.push(`Maker archive note: ${item.makerProvenanceNotes}`);
  }

  const commentaryParts = [item.userCommentary, item.stylingNotes].filter(
    (c): c is string => typeof c === 'string' && c.trim().length > 0
  );
  const userCommentary =
    includeCommentary && commentaryParts.length > 0
      ? commentaryParts.join(' · ')
      : undefined;

  return { userFacts, observedNotes, researchRefs, userCommentary };
}

function buildSnapshotSummary(
  title: string,
  passport: WardrobeMaterialPassport,
  intent: MaterialReferenceIntent,
  role?: string
): string {
  const parts: string[] = [];
  if (passport.brand) parts.push(passport.brand);
  if (passport.materials.length > 0) parts.push(passport.materials.slice(0, 2).join(', '));
  if (passport.colors.length > 0) parts.push(passport.colors.slice(0, 2).join('/'));
  if (role) parts.push(`Role: ${role}`);
  const detail = parts.length > 0 ? ` (${parts.join(' · ')})` : '';
  return `${title}${detail} — ${getIntentMeta(intent).label}`;
}

/**
 * Extracts `@Alias` mentions from Studio prompt text and matches them to canonical
 * Wardrobe items or Curatorial Edits without duplicating explicitly selected references.
 */
export function matchPromptAliasesToMaterialReferences(params: {
  promptText: string;
  wardrobeItems: WardrobeItem[];
  edits: EditReport[];
  existingReferences: MaterialReference[];
}): { autoReferences: MaterialReference[]; matchedAliasTokens: string[] } {
  const { promptText, wardrobeItems, edits, existingReferences } = params;
  const tokens = Array.from(
    new Set(
      (promptText.match(/@[a-zA-Z0-9_-]{2,64}/g) || []).map((t) => t.toLowerCase())
    )
  );
  if (tokens.length === 0) {
    return { autoReferences: [], matchedAliasTokens: [] };
  }

  const autoReferences: MaterialReference[] = [];
  const matchedAliasTokens: string[] = [];

  const isAlreadyBound = (sourceType: 'wardrobe_item' | 'edit', sourceId: string) =>
    existingReferences.some((r) => r.sourceType === sourceType && r.sourceId === sourceId) ||
    autoReferences.some((r) => r.sourceType === sourceType && r.sourceId === sourceId);

  for (const tokenLower of tokens) {
    // 1. Check Wardrobe items by explicit aliases, canonical buildWardrobeAlias, or starTag
    const matchedWardrobe = wardrobeItems.find((item) => {
      const candidates = [
        buildWardrobeAlias(item),
        ...(item.aliases || []).map(normalizeAliasHandle),
        item.starTag ? normalizeAliasHandle(item.starTag) : '',
      ]
        .filter(Boolean)
        .map((c) => c.toLowerCase());
      return candidates.includes(tokenLower);
    });

    if (matchedWardrobe) {
      matchedAliasTokens.push(buildWardrobeAlias(matchedWardrobe));
      if (!isAlreadyBound('wardrobe_item', matchedWardrobe.id)) {
        autoReferences.push(
          createWardrobeMaterialReference(matchedWardrobe, {
            referenceId: `mref_at_w_${matchedWardrobe.id}`,
            intent: 'feature',
          })
        );
      }
      continue;
    }

    // 2. Check Curatorial Edits by explicit alias or canonical buildEditAlias
    const matchedEdit = edits.find((edit) => {
      const candidates = [
        buildEditAlias(edit),
        edit.alias ? normalizeAliasHandle(edit.alias) : '',
      ]
        .filter(Boolean)
        .map((c) => c.toLowerCase());
      return candidates.includes(tokenLower);
    });

    if (matchedEdit) {
      matchedAliasTokens.push(buildEditAlias(matchedEdit));
      if (!isAlreadyBound('edit', matchedEdit.id)) {
        autoReferences.push(
          createEditMaterialReference(matchedEdit, {
            referenceId: `mref_at_e_${matchedEdit.id}`,
            intent: 'composition',
          })
        );
      }
    }
  }

  return { autoReferences, matchedAliasTokens };
}

/**
 * Shared 7-stage Reference Resolver:
 * Selection -> Stable ID Resolution -> Intent Compilation -> Instrument Routing
 * -> Generation Context Compilation -> Frozen Material Index Attribution -> Immutability.
 */
export function resolveMaterialReferences(params: {
  references: MaterialReference[];
  promptText?: string;
  wardrobeItems: WardrobeItem[];
  edits: EditReport[];
}): CompiledMaterialReferenceContext {
  const { references, promptText = '', wardrobeItems, edits } = params;

  const wardrobeById = new Map<string, WardrobeItem>();
  for (const item of wardrobeItems) {
    wardrobeById.set(item.id, item);
  }
  const editById = new Map<string, EditReport>();
  for (const edit of edits) {
    editById.set(edit.id, edit);
  }

  const { autoReferences, matchedAliasTokens } = matchPromptAliasesToMaterialReferences({
    promptText,
    wardrobeItems,
    edits,
    existingReferences: references,
  });

  const combinedReferences: MaterialReference[] = [...references, ...autoReferences];
  const resolved: ResolvedMaterialReference[] = [];
  const missingReferences: MissingMaterialReference[] = [];
  const materialIndex: MaterialIndexEntry[] = [];

  const instrumentMap: Record<MaterialReferenceInstrument, string[]> = {
    threshold: [],
    cover_composer: [],
    cultural_atlas: [],
    screenwriter: [],
    acts: [],
    semiotic_touchpoints: [],
    darkroom: [],
    conclusion: [],
    continuum: [],
    export: [],
  };

  let catalogueCounter = 1;

  for (const ref of combinedReferences) {
    const intentMeta = getIntentMeta(ref.intent);
    const routedInstruments: MaterialReferenceInstrument[] =
      ref.targetInstruments && ref.targetInstruments.length > 0
        ? [...ref.targetInstruments]
        : [...intentMeta.defaultInstruments];

    if (ref.sourceType === 'wardrobe_item') {
      const item = wardrobeById.get(ref.sourceId);
      if (!item) {
        missingReferences.push({
          referenceId: ref.referenceId,
          sourceType: 'wardrobe_item',
          sourceId: ref.sourceId,
          reason: `Wardrobe item "${ref.sourceId}" could not be found in the canonical Wardrobe archive.`,
        });
        continue;
      }

      const passport = deriveMaterialPassport(item);
      const layers = extractItemEpistemicLayers(
        item,
        ref.includeMetadata,
        ref.includeCommentary
      );
      const aliasToken = buildWardrobeAlias(item);
      const catalogueCode = `W / ${String(catalogueCounter++).padStart(3, '0')}`;
      const allowImage = Boolean(ref.includeImages);
      const resolvedImageUrl = allowImage
        ? item.assetDataUrl || item.imageUrl || undefined
        : undefined;

      const resolvedEntry: ResolvedMaterialReference = {
        reference: { ...ref, sourceVersion: item.version || ref.sourceVersion || 1 },
        title: item.title,
        aliasToken,
        userAuthoredFacts: layers.userFacts,
        observedAttributes: layers.observedNotes,
        researchSignals: layers.researchRefs,
        userCommentary: layers.userCommentary,
        approvedRelationships: [],
        unapprovedRelationshipCount: 0,
        resolvedItems: [
          {
            id: item.id,
            version: item.version || 1,
            title: item.title,
            brandOrMaker: item.brandOrMaker,
            category: item.category,
            passport,
            userFacts: layers.userFacts,
            observedNotes: layers.observedNotes,
            researchRefs: layers.researchRefs,
            userCommentary: layers.userCommentary,
            imageUrl: resolvedImageUrl,
            publicationPermission: Boolean(ref.publicationPermission),
          },
        ],
        routedInstruments,
        directiveSummary: `${intentMeta.directive} (Fidelity: ${ref.fidelity})`,
      };
      resolved.push(resolvedEntry);

      for (const inst of routedInstruments) {
        instrumentMap[inst].push(
          `${catalogueCode} ${item.title} (${intentMeta.shortLabel} · ${ref.fidelity})`
        );
      }

      materialIndex.push({
        catalogueCode,
        referenceId: ref.referenceId,
        sourceType: 'wardrobe_item',
        sourceId: item.id,
        sourceVersion: item.version || 1,
        title: item.title,
        brandOrMaker: item.brandOrMaker,
        category: item.category,
        intent: ref.intent,
        fidelity: ref.fidelity,
        instrumentsInfluenced: [...routedInstruments],
        attributionState: 'included_in_model_request',
        publicationPermission: Boolean(ref.publicationPermission),
        snapshotSummary: buildSnapshotSummary(item.title, passport, ref.intent),
        materialPassportSnapshot: {
          materials: [...passport.materials],
          colors: [...passport.colors],
          textures: [...passport.textures],
          silhouette: passport.silhouette,
          brand: passport.brand,
          era: passport.era,
          finish: passport.finish,
          construction: passport.construction,
        },
        ...(allowImage && ref.publicationPermission && resolvedImageUrl
          ? { publicSafeImageUrl: resolvedImageUrl }
          : {}),
        ...(layers.userCommentary ? { privateUserCommentary: layers.userCommentary } : {}),
      });
    } else if (ref.sourceType === 'edit') {
      const edit = editById.get(ref.sourceId);
      if (!edit) {
        missingReferences.push({
          referenceId: ref.referenceId,
          sourceType: 'edit',
          sourceId: ref.sourceId,
          reason: `Curatorial Edit "${ref.sourceId}" could not be found in saved Edits.`,
        });
        continue;
      }

      const aliasToken = buildEditAlias(edit);
      // Determine canonical Wardrobe member IDs from edit.members (preferred) or sourceSnapshotIds / productMentions
      const memberDescriptors: Array<{ itemId: string; role?: string; commentary?: string }> =
        Array.isArray(edit.members) && edit.members.length > 0
          ? edit.members.map((m) => ({
              itemId: m.itemId,
              role: m.role,
              commentary: m.commentary,
            }))
          : (edit.sourceSnapshotIds || []).map((itemId) => ({ itemId }));

      const filteredMembers =
        Array.isArray(ref.selectedItemIds) && ref.selectedItemIds.length > 0
          ? memberDescriptors.filter((m) => ref.selectedItemIds!.includes(m.itemId))
          : memberDescriptors;

      // Also report any explicitly requested selectedItemIds that are missing
      if (Array.isArray(ref.selectedItemIds)) {
        for (const reqId of ref.selectedItemIds) {
          if (!wardrobeById.has(reqId)) {
            missingReferences.push({
              referenceId: ref.referenceId,
              sourceType: 'wardrobe_item',
              sourceId: reqId,
              reason: `Selected item "${reqId}" inside Edit "${edit.title}" does not exist in Wardrobe.`,
            });
          }
        }
      }

      const resolvedItems: ResolvedMaterialReference['resolvedItems'] = [];
      const aggregatedFacts: string[] = [];
      const aggregatedObservations: string[] = [];
      const aggregatedResearch: string[] = [];

      if (ref.includeMetadata) {
        aggregatedFacts.push(`Edit Title: ${edit.title}`);
        if (edit.subtitle) aggregatedFacts.push(`Edit Subtitle: ${edit.subtitle}`);
        if (edit.aestheticTags?.length) {
          aggregatedFacts.push(`Aesthetic Tags: ${edit.aestheticTags.join(', ')}`);
        }
      }
      if (edit.tensions?.length) {
        aggregatedResearch.push(`Curatorial Tensions: ${edit.tensions.join(' | ')}`);
      }
      if (edit.motifs?.length) {
        aggregatedResearch.push(
          `Edit Motifs: ${edit.motifs.map((m) => `${m.label} (${m.confidenceBand})`).join(', ')}`
        );
      }

      for (const member of filteredMembers) {
        const wItem = wardrobeById.get(member.itemId);
        if (!wItem) {
          // Only report missing if it wasn't already reported above
          if (!missingReferences.some((m) => m.sourceId === member.itemId && m.referenceId === ref.referenceId)) {
            missingReferences.push({
              referenceId: ref.referenceId,
              sourceType: 'wardrobe_item',
              sourceId: member.itemId,
              reason: `Canonical Wardrobe member "${member.itemId}" referenced by Edit "${edit.title}" is missing.`,
            });
          }
          continue;
        }

        const passport = deriveMaterialPassport(wItem);
        const layers = extractItemEpistemicLayers(
          wItem,
          ref.includeMetadata,
          ref.includeCommentary
        );
        const allowImage = Boolean(ref.includeImages);
        const resolvedImageUrl = allowImage
          ? wItem.assetDataUrl || wItem.imageUrl || undefined
          : undefined;
        const memberCommentary = [member.commentary, layers.userCommentary]
          .filter(Boolean)
          .join(' · ');

        resolvedItems.push({
          id: wItem.id,
          version: wItem.version || 1,
          title: wItem.title,
          brandOrMaker: wItem.brandOrMaker,
          category: wItem.category,
          role: member.role,
          passport,
          userFacts: layers.userFacts,
          observedNotes: layers.observedNotes,
          researchRefs: layers.researchRefs,
          userCommentary: ref.includeCommentary && memberCommentary ? memberCommentary : undefined,
          imageUrl: resolvedImageUrl,
          publicationPermission: Boolean(ref.publicationPermission),
        });

        const catalogueCode = `W / ${String(catalogueCounter++).padStart(3, '0')}`;
        for (const inst of routedInstruments) {
          instrumentMap[inst].push(
            `${catalogueCode} ${wItem.title} via Edit "${edit.title}" (${intentMeta.shortLabel} · ${ref.fidelity})`
          );
        }

        materialIndex.push({
          catalogueCode,
          referenceId: ref.referenceId,
          sourceType: 'wardrobe_item',
          sourceId: wItem.id,
          sourceVersion: wItem.version || 1,
          title: wItem.title,
          brandOrMaker: wItem.brandOrMaker,
          category: wItem.category,
          intent: ref.intent,
          fidelity: ref.fidelity,
          derivedFromEditId: edit.id,
          derivedFromEditTitle: edit.title,
          instrumentsInfluenced: [...routedInstruments],
          attributionState: 'included_in_model_request',
          publicationPermission: Boolean(ref.publicationPermission),
          snapshotSummary: buildSnapshotSummary(wItem.title, passport, ref.intent, member.role),
          materialPassportSnapshot: {
            materials: [...passport.materials],
            colors: [...passport.colors],
            textures: [...passport.textures],
            silhouette: passport.silhouette,
            brand: passport.brand,
            era: passport.era,
            finish: passport.finish,
            construction: passport.construction,
          },
          ...(allowImage && ref.publicationPermission && resolvedImageUrl
            ? { publicSafeImageUrl: resolvedImageUrl }
            : {}),
          ...(ref.includeCommentary && memberCommentary
            ? { privateUserCommentary: memberCommentary }
            : {}),
        });
      }

      // If the Edit has no canonical Wardrobe members linked yet, still record the Edit thesis itself in Material Index
      if (resolvedItems.length === 0) {
        const editCode = `E / ${String(catalogueCounter++).padStart(3, '0')}`;
        for (const inst of routedInstruments) {
          instrumentMap[inst].push(
            `${editCode} Edit "${edit.title}" (${intentMeta.shortLabel} · ${ref.fidelity})`
          );
        }
        materialIndex.push({
          catalogueCode: editCode,
          referenceId: ref.referenceId,
          sourceType: 'edit',
          sourceId: edit.id,
          sourceVersion: edit.version || 1,
          title: edit.title,
          intent: ref.intent,
          fidelity: ref.fidelity,
          derivedFromEditId: edit.id,
          derivedFromEditTitle: edit.title,
          instrumentsInfluenced: [...routedInstruments],
          attributionState: 'included_in_model_request',
          publicationPermission: Boolean(ref.publicationPermission),
          snapshotSummary: `${edit.title} — ${edit.editorialThesis.slice(0, 140)}`,
          ...(ref.includeCommentary && edit.editorialThesis
            ? { privateUserCommentary: edit.editorialThesis }
            : {}),
        });
      }

      // Compile ONLY explicitly approved relationships between included items
      const includedIds = new Set(resolvedItems.map((i) => i.id));
      const allRelationships = Array.isArray(edit.relationships) ? edit.relationships : [];
      const approvedRelationships: ResolvedMaterialReference['approvedRelationships'] = [];
      let unapprovedRelationshipCount = 0;

      for (const rel of allRelationships) {
        if (rel.approvalState !== 'approved') {
          unapprovedRelationshipCount += 1;
          continue;
        }
        if (
          includedIds.size > 0 &&
          (!includedIds.has(rel.sourceItemId) || !includedIds.has(rel.targetItemId))
        ) {
          continue;
        }
        const src = wardrobeById.get(rel.sourceItemId);
        const tgt = wardrobeById.get(rel.targetItemId);
        if (src && tgt) {
          approvedRelationships.push({
            sourceTitle: src.title,
            targetTitle: tgt.title,
            relationshipType: rel.relationshipType,
            rationale: rel.rationale,
          });
        }
      }

      resolved.push({
        reference: { ...ref, sourceVersion: edit.version || ref.sourceVersion || 1 },
        title: edit.title,
        aliasToken,
        userAuthoredFacts: aggregatedFacts,
        observedAttributes: aggregatedObservations,
        researchSignals: aggregatedResearch,
        userCommentary: ref.includeCommentary ? edit.editorialThesis : undefined,
        editThesis: edit.editorialThesis,
        approvedRelationships,
        unapprovedRelationshipCount,
        resolvedItems,
        routedInstruments,
        directiveSummary: `${intentMeta.directive} (Fidelity: ${ref.fidelity})`,
      });
    }
  }

  // Build scoped generation prompt block
  const promptLines: string[] = [];
  if (resolved.length > 0) {
    promptLines.push(
      '[MATERIAL REFERENCE RESOLVER // AUTHORIZED WARDROBE & EDIT CONTEXT]'
    );
    promptLines.push(
      'Use ONLY the explicitly bound items below. Never invent missing specifications or substitute unattached Wardrobe objects.'
    );
    for (const r of resolved) {
      const intentMeta = getIntentMeta(r.reference.intent);
      promptLines.push(
        `\n• ${r.reference.sourceType === 'edit' ? 'CURATORIAL EDIT' : 'WARDROBE SPECIMEN'}: ${r.title} (${r.aliasToken}) [id:${r.reference.sourceId} v${r.reference.sourceVersion}]`
      );
      promptLines.push(
        `  Intent: ${intentMeta.label.toUpperCase()} | Fidelity: ${r.reference.fidelity.toUpperCase()}`
      );
      promptLines.push(`  Directive: ${intentMeta.directive}`);
      promptLines.push(
        `  Routed Instruments: ${r.routedInstruments.map((i) => INSTRUMENT_LABELS[i]).join(', ')}`
      );
      if (r.editThesis) {
        promptLines.push(`  Curatorial Thesis: ${r.editThesis}`);
      }
      for (const item of r.resolvedItems) {
        promptLines.push(
          `  - Specimen: ${item.title}${item.role ? ` [Role: ${item.role}]` : ''}`
        );
        if (item.userFacts.length > 0) {
          promptLines.push(`    User-Authored Facts: ${item.userFacts.join(' · ')}`);
        }
        if (item.observedNotes.length > 0) {
          promptLines.push(`    Observed Attributes: ${item.observedNotes.join(' | ')}`);
        }
        if (item.researchRefs.length > 0) {
          promptLines.push(`    Research & Semiotic Signals: ${item.researchRefs.join(' | ')}`);
        }
        if (item.userCommentary) {
          promptLines.push(`    Creator Commentary: "${item.userCommentary}"`);
        }
        if (item.imageUrl) {
          promptLines.push(`    Visual Asset Authorized: YES`);
        }
      }
      if (r.approvedRelationships.length > 0) {
        promptLines.push('  Approved Curatorial Relationships:');
        for (const rel of r.approvedRelationships) {
          promptLines.push(
            `    · ${rel.sourceTitle} <-> ${rel.targetTitle} [${EDIT_RELATIONSHIP_TYPE_LABELS[rel.relationshipType]}]: ${rel.rationale}`
          );
        }
      }
    }
  }

  return {
    resolved,
    missingReferences,
    instrumentMap,
    promptBlock: promptLines.join('\n'),
    materialIndex,
    matchedAliasTokens,
  };
}

/**
 * Reconciles frozen MaterialIndexEntry[] against actual generated ZineContent prose/plates
 * to distinguish items merely included in the model request vs genuinely represented in output.
 */
export function reconcileMaterialIndexWithZineOutput(
  entries: MaterialIndexEntry[],
  content: Pick<
    ZineContent,
    'title' | 'oracular_mirror' | 'expanded_reflection' | 'pages' | 'conclusionPlate'
  >
): MaterialIndexEntry[] {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  const corpus = [
    content.title || '',
    content.oracular_mirror || '',
    content.expanded_reflection || '',
    content.conclusionPlate?.finalEditorialObservation || '',
    content.conclusionPlate?.centralQuestionRevisited || '',
    ...(content.pages || []).map(
      (p) => `${p.headline || ''} ${p.subhead || ''} ${p.bodyCopy || ''} ${p.imagePrompt || ''}`
    ),
  ]
    .join(' ')
    .toLowerCase();

  return entries.map((entry) => {
    const terms = [
      entry.title,
      entry.brandOrMaker,
      ...(entry.materialPassportSnapshot?.materials || []),
      ...(entry.materialPassportSnapshot?.colors || []),
    ]
      .filter((t): t is string => typeof t === 'string' && t.trim().length >= 3)
      .map((t) => t.toLowerCase());

    const isRepresented = terms.some((t) => corpus.includes(t));
    return {
      ...entry,
      attributionState: isRepresented
        ? 'represented_in_output'
        : entry.attributionState === 'selected'
        ? 'selected'
        : 'included_in_model_request',
    };
  });
}

/**
 * Reverse Object Lineage query: returns every saved Zine in which a canonical Wardrobe item
 * appeared, sorted chronologically (most recent first).
 */
export function getObjectLineageForWardrobeItem(
  wardrobeItemId: string,
  zines: ZineMetadata[]
): ObjectLineageAppearance[] {
  const appearances: ObjectLineageAppearance[] = [];
  for (const zine of zines) {
    const index = zine.content?.materialIndex;
    if (!Array.isArray(index)) continue;
    for (const entry of index) {
      if (entry.sourceType === 'wardrobe_item' && entry.sourceId === wardrobeItemId) {
        appearances.push({
          zineId: zine.id,
          zineTitle: zine.title,
          zineSlug: zine.slug,
          timestamp: zine.timestamp,
          catalogueCode: entry.catalogueCode,
          intent: entry.intent,
          fidelity: entry.fidelity,
          instrumentsInfluenced: [...entry.instrumentsInfluenced],
          derivedFromEditTitle: entry.derivedFromEditTitle,
          attributionState: entry.attributionState,
        });
      }
    }
  }
  return appearances.sort((a, b) => b.timestamp - a.timestamp);
}

/**
 * Public/Private Export Boundary Guard for Material References:
 * Strips non-publication-authorized items, private creator commentary, and private images.
 */
export function filterMaterialIndexForPublicExport(
  entries: MaterialIndexEntry[] | undefined
): {
  publicEntries: MaterialIndexEntry[];
  withheldCount: number;
  withheldReasons: Array<{ catalogueCode: string; title: string; reason: string }>;
} {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { publicEntries: [], withheldCount: 0, withheldReasons: [] };
  }

  const publicEntries: MaterialIndexEntry[] = [];
  const withheldReasons: Array<{ catalogueCode: string; title: string; reason: string }> = [];
  let withheldCount = 0;

  for (const entry of entries) {
    if (!entry.publicationPermission) {
      withheldCount += 1;
      withheldReasons.push({
        catalogueCode: entry.catalogueCode,
        title: entry.title,
        reason: 'Wardrobe/Edit reference not authorized for public publication',
      });
      continue;
    }

    // Clone and strip private commentary unconditionally on public export
    const { privateUserCommentary, ...rest } = entry;
    if (privateUserCommentary) {
      withheldCount += 1;
      withheldReasons.push({
        catalogueCode: entry.catalogueCode,
        title: entry.title,
        reason: 'Private creator commentary stripped from public Material Index',
      });
    }

    publicEntries.push({
      ...rest,
      instrumentsInfluenced: [...rest.instrumentsInfluenced],
      ...(rest.materialPassportSnapshot
        ? {
            materialPassportSnapshot: {
              ...rest.materialPassportSnapshot,
              materials: [...rest.materialPassportSnapshot.materials],
              colors: [...rest.materialPassportSnapshot.colors],
              textures: [...rest.materialPassportSnapshot.textures],
            },
          }
        : {}),
    });
  }

  return { publicEntries, withheldCount, withheldReasons };
}

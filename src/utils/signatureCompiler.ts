import type {
  AestheticDossierRecord,
  CompiledAestheticSignature,
  CompiledSignatureDimension,
  EditReport,
  LinguisticSignatureRecord,
  ResearchFinding,
  SignatureDimensionKey,
  SignatureSignalRecord,
  TreatmentRecipe,
  WardrobeItem,
  ZineMetadata,
} from '../types';

const DIMENSION_META: Record<
  SignatureDimensionKey,
  { title: string; subtitle: string; aliasToken: string }
> = {
  visual: {
    title: 'Visual Signature',
    subtitle: 'Recurring compositional, lighting, and Darkroom treatment preferences',
    aliasToken: '@SignatureVisual',
  },
  linguistic: {
    title: 'Linguistic Signature',
    subtitle: 'Approved Scribe writing samples and expressive syntactic cadence',
    aliasToken: '@SignatureLinguistic',
  },
  curatorial: {
    title: 'Curatorial Signature',
    subtitle: 'Approved object relationships and editorial theses established in The Edit',
    aliasToken: '@SignatureCuratorial',
  },
  material: {
    title: 'Material Signature',
    subtitle: 'Documented textiles, surfaces, colors, and construction methods from Wardrobe & Edits',
    aliasToken: '@SignatureMaterial',
  },
  research: {
    title: 'Research Signature',
    subtitle: 'Recurring inquiry domains, Scry findings, and approved archival lineages',
    aliasToken: '@SignatureResearch',
  },
  editorial: {
    title: 'Editorial Signature',
    subtitle: 'Recurring publication structures, tones, and Continuum cadence across Zines',
    aliasToken: '@SignatureEditorial',
  },
};

export interface SignatureSignalOverrideMap {
  [signalId: string]: 'approved' | 'excluded';
}

const OVERRIDES_KEY_PREFIX = 'mimi_signature_overrides_v1_';

export function loadSignatureSignalOverrides(uid = 'ghost_user'): SignatureSignalOverrideMap {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(`${OVERRIDES_KEY_PREFIX}${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function setSignatureSignalApproval(
  uid: string,
  signalId: string,
  state: 'approved' | 'excluded'
): SignatureSignalOverrideMap {
  const next = { ...loadSignatureSignalOverrides(uid), [signalId]: state };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${OVERRIDES_KEY_PREFIX}${uid}`, JSON.stringify(next));
    }
  } catch {}
  return next;
}

/**
 * Compiles the 6-Dimension Aesthetic Signature strictly from creator-approved and
 * evidence-backed records across chambers.
 *
 * Key invariant: Approving a relationship in The Edit updates ONLY the Curatorial
 * and Material dimensions without mutating Visual, Linguistic, Research, or Editorial.
 */
export function compileAestheticSignature(params: {
  wardrobeItems?: WardrobeItem[];
  edits?: EditReport[];
  treatments?: TreatmentRecipe[];
  linguisticSignature?: LinguisticSignatureRecord | null;
  scryFindings?: ResearchFinding[];
  zines?: ZineMetadata[];
  dossier?: AestheticDossierRecord | null;
  overrides?: SignatureSignalOverrideMap;
  version?: number;
}): CompiledAestheticSignature {
  const {
    wardrobeItems = [],
    edits = [],
    treatments = [],
    linguisticSignature = null,
    scryFindings = [],
    zines = [],
    dossier = null,
    overrides = {},
    version = 1,
  } = params;

  const now = new Date().toISOString();
  const buckets: Record<SignatureDimensionKey, SignatureSignalRecord[]> = {
    visual: [],
    linguistic: [],
    curatorial: [],
    material: [],
    research: [],
    editorial: [],
  };

  const applyOverride = (
    id: string,
    defaultState: SignatureSignalRecord['approvalState']
  ): SignatureSignalRecord['approvalState'] => overrides[id] || defaultState;

  // 1. VISUAL DIMENSION — Approved Darkroom Treatments + Formal Dossier palettes
  for (const tr of treatments) {
    const id = `sig_vis_tr_${tr.id}`;
    buckets.visual.push({
      id,
      dimension: 'visual',
      label: tr.name,
      statement: tr.description || tr.editInstructions || `Treatment ${tr.catalogueCode || tr.id} v${tr.version || 1}`,
      origin: 'creator_approved',
      approvalState: applyOverride(id, 'approved'),
      sourceChamber: 'Darkroom',
      sourceIds: [tr.id],
      revision: tr.version || 1,
      updatedAt: now,
    });
  }
  if (dossier?.dimensions?.formal?.composition?.rule) {
    const id = 'sig_vis_dossier_grammar';
    buckets.visual.push({
      id,
      dimension: 'visual',
      label: 'Formal Compositional Grammar',
      statement: `${dossier.dimensions.formal.composition.rule} · ${dossier.dimensions.formal.composition.typography}`,
      origin: 'user_stated',
      approvalState: applyOverride(id, 'approved'),
      sourceChamber: 'Aesthetic Dossier',
      sourceIds: ['dossier_formal'],
      revision: 1,
      updatedAt: now,
    });
  }

  // 2. LINGUISTIC DIMENSION — Approved Scribe samples & Linguistic Signature
  const corpusSamples = linguisticSignature?.corpus?.samples || [];
  if (corpusSamples.length > 0) {
    for (const sample of corpusSamples.slice(0, 6)) {
      const id = `sig_ling_sample_${sample.id}`;
      buckets.linguistic.push({
        id,
        dimension: 'linguistic',
        label: sample.title || 'Scribe Sample',
        statement: `${sample.wordCount || sample.text.split(/\s+/).length} words (${sample.modality}) — approved writing sample.`,
        origin: 'creator_approved',
        approvalState: applyOverride(id, 'approved'),
        sourceChamber: 'Scribe',
        sourceIds: [sample.id],
        revision: 1,
        updatedAt: now,
      });
    }
  }
  const primaryObservation = linguisticSignature?.observations?.[0];
  if (primaryObservation?.claim) {
    const id = 'sig_ling_profile';
    buckets.linguistic.push({
      id,
      dimension: 'linguistic',
      label: primaryObservation.category
        ? `${primaryObservation.category.charAt(0).toUpperCase()}${primaryObservation.category.slice(1)} Cadence`
        : 'Expressive Cadence',
      statement: primaryObservation.claim,
      origin: 'observed_selection',
      approvalState: applyOverride(id, 'approved'),
      sourceChamber: 'Signature',
      sourceIds: [primaryObservation.id || 'linguistic_profile'],
      revision: 1,
      updatedAt: now,
    });
  }

  // 3. CURATORIAL & 4. MATERIAL DIMENSIONS — Driven by Wardrobe & The Edit approved relationships
  for (const edit of edits) {
    const approvedRels = (edit.relationships || []).filter((r) => r.approvalState === 'approved');
    const proposedRels = (edit.relationships || []).filter((r) => r.approvalState === 'proposed');

    for (const rel of approvedRels) {
      const relType = String(rel.relationshipType || 'material_rhyme');
      const curId = `sig_cur_rel_${edit.id}_${rel.id}`;
      buckets.curatorial.push({
        id: curId,
        dimension: 'curatorial',
        label: `${relType.replace(/_/g, ' ')} (${edit.title})`,
        statement: rel.rationale,
        origin: 'creator_approved',
        approvalState: applyOverride(curId, 'approved'),
        sourceChamber: 'The Edit',
        sourceIds: [edit.id, rel.sourceItemId, rel.targetItemId].filter(Boolean),
        revision: edit.version || 1,
        updatedAt: edit.updatedAt || now,
      });

      // Material rhymes, chromatic rhymes, and contrasts between Wardrobe objects also inform Material dimension
      if (
        relType === 'material_rhyme' ||
        relType === 'chromatic_rhyme' ||
        relType === 'contrast'
      ) {
        const matRelId = `sig_mat_rel_${edit.id}_${rel.id}`;
        buckets.material.push({
          id: matRelId,
          dimension: 'material',
          label: `Approved Material Dialogue · ${edit.title}`,
          statement: rel.rationale,
          origin: 'creator_approved',
          approvalState: applyOverride(matRelId, 'approved'),
          sourceChamber: 'The Edit',
          sourceIds: [edit.id, rel.sourceItemId, rel.targetItemId].filter(Boolean),
          revision: edit.version || 1,
          updatedAt: edit.updatedAt || now,
        });
      }
    }

    // Proposed relationships stay strictly proposed (never auto-canonized)
    for (const rel of proposedRels) {
      const relType = String(rel.relationshipType || 'material_rhyme');
      const propId = `sig_cur_rel_${edit.id}_${rel.id}`;
      buckets.curatorial.push({
        id: propId,
        dimension: 'curatorial',
        label: `Proposed: ${relType.replace(/_/g, ' ')}`,
        statement: rel.rationale,
        origin: 'ai_proposed',
        approvalState: applyOverride(propId, 'proposed'),
        sourceChamber: 'The Edit',
        sourceIds: [edit.id, rel.sourceItemId, rel.targetItemId].filter(Boolean),
        revision: edit.version || 1,
        updatedAt: edit.updatedAt || now,
      });
    }
  }

  // Documented materials from owned/publication-authorized Wardrobe specimens
  const materialCounts = new Map<string, string[]>();
  for (const item of wardrobeItems) {
    if (item.status !== 'owned' && item.status !== 'archived') continue;
    const mat = (item.fiber || item.materials || '').trim();
    if (!mat) continue;
    const key = mat.toLowerCase();
    const list = materialCounts.get(key) || [];
    list.push(item.id);
    materialCounts.set(key, list);
  }
  for (const [matLower, ids] of Array.from(materialCounts.entries()).slice(0, 6)) {
    const id = `sig_mat_wardrobe_${matLower.replace(/[^a-z0-9]+/g, '_')}`;
    buckets.material.push({
      id,
      dimension: 'material',
      label: matLower.replace(/\b\w/g, (c) => c.toUpperCase()),
      statement: `Documented across ${ids.length} owned Wardrobe specimen${ids.length === 1 ? '' : 's'}.`,
      origin: 'observed_selection',
      approvalState: applyOverride(id, ids.length >= 2 ? 'approved' : 'proposed'),
      sourceChamber: 'Wardrobe',
      sourceIds: ids,
      revision: 1,
      updatedAt: now,
    });
  }

  // 5. RESEARCH DIMENSION — Scry findings + Dossier cultural lineages
  const scryCategories = new Map<string, string[]>();
  for (const f of scryFindings) {
    const cat = (f.category || 'Research').trim();
    const list = scryCategories.get(cat) || [];
    list.push(f.id);
    scryCategories.set(cat, list);
  }
  for (const [cat, ids] of Array.from(scryCategories.entries()).slice(0, 5)) {
    const id = `sig_res_scry_${cat.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    buckets.research.push({
      id,
      dimension: 'research',
      label: cat,
      statement: `Recurring research inquiry domain (${ids.length} saved Scry record${ids.length === 1 ? '' : 's'}).`,
      origin: 'observed_selection',
      approvalState: applyOverride(id, 'proposed'),
      sourceChamber: 'Scry',
      sourceIds: ids,
      revision: 1,
      updatedAt: now,
    });
  }
  if (dossier?.dimensions?.cultural?.lineages?.length) {
    for (const lin of dossier.dimensions.cultural.lineages.slice(0, 4)) {
      const id = `sig_res_lin_${lin.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
      buckets.research.push({
        id,
        dimension: 'research',
        label: lin.name,
        statement: lin.whyItMatters || lin.era || 'Approved cultural & historical lineage.',
        origin: 'creator_approved',
        approvalState: applyOverride(id, 'approved'),
        sourceChamber: 'Aesthetic Dossier',
        sourceIds: [lin.name],
        revision: 1,
        updatedAt: now,
      });
    }
  }

  // 6. EDITORIAL DIMENSION — Recurring tones & structures across published/saved Zines
  const toneCounts = new Map<string, string[]>();
  for (const z of zines) {
    const t = (z.tone || 'Editorial').trim();
    const list = toneCounts.get(t) || [];
    list.push(z.id);
    toneCounts.set(t, list);
  }
  for (const [tone, ids] of Array.from(toneCounts.entries()).slice(0, 4)) {
    const id = `sig_ed_tone_${tone.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    buckets.editorial.push({
      id,
      dimension: 'editorial',
      label: `${tone} Register`,
      statement: `Used across ${ids.length} saved Zine edition${ids.length === 1 ? '' : 's'}.`,
      origin: 'observed_selection',
      approvalState: applyOverride(id, ids.length >= 2 ? 'approved' : 'proposed'),
      sourceChamber: 'Continuum',
      sourceIds: ids,
      revision: 1,
      updatedAt: now,
    });
  }

  const dimensions = {} as Record<SignatureDimensionKey, CompiledSignatureDimension>;
  let totalApprovedSignals = 0;
  let totalProposedSignals = 0;

  (Object.keys(DIMENSION_META) as SignatureDimensionKey[]).forEach((key) => {
    const meta = DIMENSION_META[key];
    const signals = buckets[key];
    const approved = signals.filter((s) => s.approvalState === 'approved');
    const proposed = signals.filter((s) => s.approvalState === 'proposed');
    totalApprovedSignals += approved.length;
    totalProposedSignals += proposed.length;

    dimensions[key] = {
      key,
      title: meta.title,
      subtitle: meta.subtitle,
      aliasToken: meta.aliasToken,
      approvedCount: approved.length,
      proposedCount: proposed.length,
      signals,
      directiveSummary:
        approved.length > 0
          ? `${meta.title}: ${approved.slice(0, 3).map((s) => s.label).join(' · ')}`
          : `No creator-approved ${meta.title.toLowerCase()} signals active yet.`,
    };
  });

  return {
    compiledAt: now,
    version,
    dimensions,
    totalApprovedSignals,
    totalProposedSignals,
    epistemicBoundaryNote:
      'Compiled exclusively from documented chamber actions and creator-approved directives. Does not perform psychological profiling or personality scoring.',
  };
}

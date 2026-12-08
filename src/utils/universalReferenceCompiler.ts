import type {
  CompiledAestheticSignature,
  CompiledConcordanceContext,
  ConcordanceManifestEntry,
  ConcordanceMotif,
  ConcordanceSourceType,
  DollRecord,
  EditReport,
  LinguisticSignatureRecord,
  MaterialReferenceInstrument,
  MissingUniversalReference,
  PocketItem,
  ResearchFinding,
  ResolvedUniversalReference,
  SignatureDimensionKey,
  SpecimenRecord,
  TreatmentRecipe,
  UniversalReference,
  WardrobeItem,
  ZineContent,
  ZineMetadata,
} from '../types';
import {
  buildEditAlias,
  buildWardrobeAlias,
  deriveMaterialPassport,
  getIntentMeta,
  INSTRUMENT_LABELS,
  normalizeAliasHandle,
} from './materialReferenceResolver';

import type { DestinationRelationRecord } from './destinationRegistry';
import {
  formatCanonicalRef,
  parseCanonicalRef,
  type CanonicalEntityType,
} from './canonicalEntityRef';
import {
  querySemanticSpine,
  type CrossLedgerSemanticSpine,
  type SemanticSpineEdge,
  type SemanticSpineNode,
} from './tasteGraphSpine';
import type { SpineAuthorizationScope } from '../types';

export interface ConcordanceLibrarySnapshot {
  wardrobeItems?: WardrobeItem[];
  edits?: EditReport[];
  pocketItems?: PocketItem[];
  specimens?: SpecimenRecord[];
  treatments?: TreatmentRecipe[];
  scryFindings?: ResearchFinding[];
  linguisticSignature?: LinguisticSignatureRecord | null;
  aestheticSignature?: CompiledAestheticSignature | null;
  previousZines?: ZineMetadata[];
  motifs?: ConcordanceMotif[];
  dolls?: DollRecord[];
  destinationRecords?: DestinationRelationRecord[];
}

export const CONCORDANCE_CHAMBER_LABELS: Record<ConcordanceSourceType, string> = {
  wardrobe_item: 'Wardrobe',
  edit: 'The Edit',
  pocket_item: 'Pocket',
  specimen: 'Specimens',
  darkroom_treatment: 'Darkroom',
  scry_finding: 'Scry',
  scribe_sample: 'Scribe',
  signature_dimension: 'Signature',
  previous_zine: 'Previous Zine',
  motif: 'Continuum Motif',
  doll_subject: 'Doll Passport',
  doll_manifestation: 'Passport Manifestation',
};

const CODE_PREFIX_BY_TYPE: Record<ConcordanceSourceType, string> = {
  wardrobe_item: 'W',
  edit: 'E',
  pocket_item: 'P',
  specimen: 'SP',
  darkroom_treatment: 'TN',
  scry_finding: 'SC',
  scribe_sample: 'SB',
  signature_dimension: 'SG',
  previous_zine: 'ZN',
  motif: 'MF',
  doll_subject: 'DL',
  doll_manifestation: 'DM',
};

export function buildEntityAlias(
  sourceType: ConcordanceSourceType,
  titleOrLabel: string,
  explicitAlias?: string
): string {
  if (explicitAlias && explicitAlias.trim()) {
    return normalizeAliasHandle(explicitAlias);
  }
  const camel = String(titleOrLabel || sourceType)
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  return normalizeAliasHandle(camel || sourceType);
}

export function createUniversalReference(
  params: Omit<UniversalReference, 'referenceId' | 'authorizedFields'> & {
    referenceId?: string;
    authorizedFields?: UniversalReference['authorizedFields'];
  }
): UniversalReference {
  return {
    referenceId:
      params.referenceId ||
      `cref_${CODE_PREFIX_BY_TYPE[params.sourceType].toLowerCase()}_${params.sourceId}_${Date.now().toString(36)}`,
    sourceType: params.sourceType,
    sourceId: params.sourceId,
    sourceVersion: params.sourceVersion || 1,
    displayLabel: params.displayLabel,
    aliasToken: params.aliasToken,
    intent: params.intent,
    fidelity: params.fidelity,
    authorizedFields: params.authorizedFields || ['metadata', 'directives'],
    selectedItemIds: params.selectedItemIds,
    targetInstruments: params.targetInstruments,
    publicationPermission: params.publicationPermission,
    strength: params.strength,
    motifAction: params.motifAction,
    bindingRole: params.bindingRole,
    appliedRecipeUrn: params.appliedRecipeUrn,
  };
}

/**
 * Resolves `@Alias` mentions in Studio prompt text against ALL referenceable chambers
 * without duplicating explicitly selected references or pulling unselected chamber contents.
 */
export function matchPromptAliasesAcrossChambers(params: {
  promptText: string;
  library: ConcordanceLibrarySnapshot;
  existingReferences: UniversalReference[];
}): { autoReferences: UniversalReference[]; matchedAliasTokens: string[] } {
  const { promptText, library, existingReferences } = params;
  const tokens = Array.from(
    new Set((promptText.match(/@[a-zA-Z0-9_-]{2,64}/g) || []).map((t) => t.toLowerCase()))
  );
  if (tokens.length === 0) return { autoReferences: [], matchedAliasTokens: [] };

  const autoReferences: UniversalReference[] = [];
  const matchedAliasTokens: string[] = [];

  const isBound = (type: ConcordanceSourceType, id: string) =>
    existingReferences.some((r) => r.sourceType === type && r.sourceId === id) ||
    autoReferences.some((r) => r.sourceType === type && r.sourceId === id);

  for (const tokenLower of tokens) {
    // 1. Wardrobe
    const wMatch = (library.wardrobeItems || []).find((item) => {
      const cands = [
        buildWardrobeAlias(item),
        ...(item.aliases || []).map(normalizeAliasHandle),
        item.starTag ? normalizeAliasHandle(item.starTag) : '',
      ]
        .filter(Boolean)
        .map((c) => c.toLowerCase());
      return cands.includes(tokenLower);
    });
    if (wMatch) {
      const alias = buildWardrobeAlias(wMatch);
      matchedAliasTokens.push(alias);
      if (!isBound('wardrobe_item', wMatch.id)) {
        autoReferences.push(
          createUniversalReference({
            referenceId: `cref_at_w_${wMatch.id}`,
            sourceType: 'wardrobe_item',
            sourceId: wMatch.id,
            sourceVersion: wMatch.version || 1,
            displayLabel: wMatch.title,
            aliasToken: alias,
            intent: 'material',
            fidelity: 'interpretive',
            authorizedFields: ['metadata', 'directives'],
            publicationPermission: Boolean(wMatch.publicationAuthorized || wMatch.visibility === 'public'),
          })
        );
      }
      continue;
    }

    // 2. The Edit
    const eMatch = (library.edits || []).find((ed) => {
      const cands = [buildEditAlias(ed), ed.alias ? normalizeAliasHandle(ed.alias) : '']
        .filter(Boolean)
        .map((c) => c.toLowerCase());
      return cands.includes(tokenLower);
    });
    if (eMatch) {
      const alias = buildEditAlias(eMatch);
      matchedAliasTokens.push(alias);
      if (!isBound('edit', eMatch.id)) {
        autoReferences.push(
          createUniversalReference({
            referenceId: `cref_at_e_${eMatch.id}`,
            sourceType: 'edit',
            sourceId: eMatch.id,
            sourceVersion: eMatch.version || 1,
            displayLabel: eMatch.title,
            aliasToken: alias,
            intent: 'composition',
            fidelity: 'interpretive',
            authorizedFields: ['metadata', 'directives', 'commentary'],
            publicationPermission: eMatch.visibility === 'public',
          })
        );
      }
      continue;
    }

    // 3. Darkroom Treatments
    const tMatch = (library.treatments || []).find((tr) => {
      const cands = [
        buildEntityAlias('darkroom_treatment', tr.name),
        tr.catalogueCode ? normalizeAliasHandle(tr.catalogueCode) : '',
      ]
        .filter(Boolean)
        .map((c) => c.toLowerCase());
      return cands.includes(tokenLower);
    });
    if (tMatch) {
      const alias = buildEntityAlias('darkroom_treatment', tMatch.name);
      matchedAliasTokens.push(alias);
      if (!isBound('darkroom_treatment', tMatch.id)) {
        autoReferences.push(
          createUniversalReference({
            referenceId: `cref_at_tn_${tMatch.id}`,
            sourceType: 'darkroom_treatment',
            sourceId: tMatch.id,
            sourceVersion: tMatch.version || 1,
            displayLabel: tMatch.name,
            aliasToken: alias,
            intent: 'styling',
            fidelity: 'interpretive',
            authorizedFields: ['directives', 'metadata'],
            targetInstruments: ['cover_composer', 'darkroom', 'acts'],
            publicationPermission: true,
            strength: 75,
          })
        );
      }
      continue;
    }

    // 4. Continuum Motifs
    const mMatch = (library.motifs || []).find(
      (m) =>
        m.approvalState === 'approved' &&
        (m.aliasToken.toLowerCase() === tokenLower ||
          buildEntityAlias('motif', m.title).toLowerCase() === tokenLower)
    );
    if (mMatch) {
      matchedAliasTokens.push(mMatch.aliasToken);
      if (!isBound('motif', mMatch.id)) {
        autoReferences.push(
          createUniversalReference({
            referenceId: `cref_at_mf_${mMatch.id}`,
            sourceType: 'motif',
            sourceId: mMatch.id,
            sourceVersion: mMatch.appearances.length || 1,
            displayLabel: mMatch.title,
            aliasToken: mMatch.aliasToken,
            intent: 'narrative',
            fidelity: 'interpretive',
            authorizedFields: ['metadata', 'directives'],
            publicationPermission: true,
            motifAction: 'echo',
          })
        );
      }
      continue;
    }

    // 5. Signature Dimensions (@SignatureVisual, @SignatureLinguistic, etc.)
    if (library.aestheticSignature) {
      const dimEntry = Object.values(library.aestheticSignature.dimensions).find(
        (d) => d.aliasToken.toLowerCase() === tokenLower
      );
      if (dimEntry) {
        matchedAliasTokens.push(dimEntry.aliasToken);
        if (!isBound('signature_dimension', dimEntry.key)) {
          autoReferences.push(
            createUniversalReference({
              referenceId: `cref_at_sg_${dimEntry.key}`,
              sourceType: 'signature_dimension',
              sourceId: dimEntry.key,
              sourceVersion: library.aestheticSignature.version,
              displayLabel: dimEntry.title,
              aliasToken: dimEntry.aliasToken,
              intent: 'thesis',
              fidelity: 'interpretive',
              authorizedFields: ['directives'],
              publicationPermission: false,
            })
          );
        }
        continue;
      }
    }

    // 6. Previous Zines
    const zMatch = (library.previousZines || []).find((z) => {
      const cands = [
        buildEntityAlias('previous_zine', z.title),
        z.slug ? normalizeAliasHandle(z.slug) : '',
      ]
        .filter(Boolean)
        .map((c) => c.toLowerCase());
      return cands.includes(tokenLower);
    });
    if (zMatch) {
      const alias = buildEntityAlias('previous_zine', zMatch.title);
      matchedAliasTokens.push(alias);
      if (!isBound('previous_zine', zMatch.id)) {
        autoReferences.push(
          createUniversalReference({
            referenceId: `cref_at_zn_${zMatch.id}`,
            sourceType: 'previous_zine',
            sourceId: zMatch.id,
            sourceVersion: zMatch.revisionNumber || 1,
            displayLabel: zMatch.title,
            aliasToken: alias,
            intent: 'narrative',
            fidelity: 'interpretive',
            authorizedFields: ['metadata', 'research'],
            targetInstruments: ['threshold', 'acts', 'conclusion', 'continuum'],
          publicationPermission: Boolean(zMatch.isPublic),
          })
        );
      }
      continue;
    }

    // 7. Doll Passport Subjects (canonical visual conditioning only; never injects private photos or house lore)
    const dollMatch = (library.dolls || []).find((d) => {
      const cands = [
        buildEntityAlias('doll_subject', d.name),
        d.starTag ? normalizeAliasHandle(d.starTag) : '',
        ...(d.aliases || []).map(normalizeAliasHandle),
      ]
        .filter(Boolean)
        .map((c) => c.toLowerCase());
      return cands.includes(tokenLower);
    });
    if (dollMatch) {
      const alias = buildEntityAlias('doll_subject', dollMatch.name, dollMatch.starTag);
      matchedAliasTokens.push(alias);
      if (!isBound('doll_subject', dollMatch.id)) {
        autoReferences.push(
          createUniversalReference({
            referenceId: `cref_at_dl_${dollMatch.id}`,
            sourceType: 'doll_subject',
            sourceId: dollMatch.id,
            sourceVersion: dollMatch.version || 1,
            displayLabel: dollMatch.name,
            aliasToken: alias,
            intent: 'feature',
            fidelity: 'literal',
            authorizedFields: ['metadata', 'images', 'directives'],
            targetInstruments: ['cover_composer', 'acts'],
            publicationPermission: false,
            bindingRole: 'subject_anchor',
          })
        );
      }
    }
  }

  return { autoReferences, matchedAliasTokens };
}

/**
 * Universal Reference Compiler (The Concordance Core):
 * Resolves typed references from EVERY chamber into ONE strictly scoped,
 * identity-preserving creative context without ever injecting unselected records.
 */
export function compileUniversalReferences(params: {
  references: UniversalReference[];
  promptText?: string;
  library: ConcordanceLibrarySnapshot;
}): CompiledConcordanceContext {
  const { references, promptText = '', library } = params;

  const { autoReferences, matchedAliasTokens } = matchPromptAliasesAcrossChambers({
    promptText,
    library,
    existingReferences: references,
  });

  const combined = [...references, ...autoReferences];
  const resolved: ResolvedUniversalReference[] = [];
  const missingReferences: MissingUniversalReference[] = [];
  const manifest: ConcordanceManifestEntry[] = [];
  const chamberBreakdown: Partial<Record<ConcordanceSourceType, number>> = {};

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

  let seq = 1;

  for (const ref of combined) {
    const intentMeta = getIntentMeta(ref.intent);
    const routedInstruments: MaterialReferenceInstrument[] =
      ref.targetInstruments && ref.targetInstruments.length > 0
        ? [...ref.targetInstruments]
        : [...intentMeta.defaultInstruments];
    const hasField = (f: UniversalReference['authorizedFields'][number]) =>
      ref.authorizedFields.includes(f);
    const chamberLabel = CONCORDANCE_CHAMBER_LABELS[ref.sourceType];

    let title = '';
    let aliasToken = ref.aliasToken || '';
    let sourceVersion = ref.sourceVersion || 1;
    const authorizedFacts: string[] = [];
    const directives: string[] = [];
    const researchSignals: string[] = [];
    let privateCommentary: string | undefined;
    let snapshotSummary = '';
    let found = false;

    switch (ref.sourceType) {
      case 'wardrobe_item': {
        const item = (library.wardrobeItems || []).find((w) => w.id === ref.sourceId);
        if (item) {
          found = true;
          title = item.title;
          aliasToken = buildWardrobeAlias(item);
          sourceVersion = item.version || 1;
          const pp = deriveMaterialPassport(item);
          if (hasField('metadata')) {
            if (pp.brand) authorizedFacts.push(`Brand: ${pp.brand}`);
            if (pp.materials.length) authorizedFacts.push(`Materials: ${pp.materials.join(', ')}`);
            if (pp.colors.length) authorizedFacts.push(`Color: ${pp.colors.join(', ')}`);
            if (pp.silhouette) authorizedFacts.push(`Silhouette: ${pp.silhouette}`);
            if (pp.era) authorizedFacts.push(`Era: ${pp.era}`);
          }
          if (hasField('commentary') && (item.userCommentary || item.stylingNotes)) {
            privateCommentary = [item.userCommentary, item.stylingNotes].filter(Boolean).join(' · ');
          }
          if (hasField('research') && item.researchRefs?.length) {
            researchSignals.push(...item.researchRefs);
          }
          directives.push(intentMeta.directive);
          snapshotSummary = `${item.title} (${[pp.brand, pp.materials[0], pp.colors[0]].filter(Boolean).join(' · ')})`;
        }
        break;
      }

      case 'edit': {
        const edit = (library.edits || []).find((e) => e.id === ref.sourceId);
        if (edit) {
          found = true;
          title = edit.title;
          aliasToken = buildEditAlias(edit);
          sourceVersion = edit.version || 1;
          if (hasField('metadata')) {
            authorizedFacts.push(`Thesis: ${edit.editorialThesis}`);
            if (edit.aestheticTags?.length) {
              authorizedFacts.push(`Tags: ${edit.aestheticTags.join(', ')}`);
            }
          }
          const members = Array.isArray(edit.members) ? edit.members : [];
          const scopedMembers =
            ref.selectedItemIds && ref.selectedItemIds.length > 0
              ? members.filter((m) => ref.selectedItemIds!.includes(m.itemId))
              : members;
          for (const m of scopedMembers) {
            const w = (library.wardrobeItems || []).find((x) => x.id === m.itemId);
            if (w) {
              authorizedFacts.push(`Member [${m.role}]: ${w.title} (${w.materials})`);
            }
          }
          const approvedRels = (edit.relationships || []).filter(
            (r) => r.approvalState === 'approved'
          );
          for (const rel of approvedRels) {
            directives.push(`Approved relationship (${rel.relationshipType}): ${rel.rationale}`);
          }
          if (hasField('commentary')) {
            privateCommentary = edit.editorialThesis;
          }
          snapshotSummary = `Curatorial Edit "${edit.title}" (${scopedMembers.length} members, ${approvedRels.length} approved relationships)`;
        }
        break;
      }

      case 'pocket_item': {
        const item = (library.pocketItems || []).find((p) => p.id === ref.sourceId);
        if (item) {
          found = true;
          const itemTitle =
            item.content?.zineTitle ||
            item.content?.plateHeadline ||
            item.content?.prompt?.slice(0, 60) ||
            `Pocket ${item.type}`;
          title = itemTitle;
          aliasToken = buildEntityAlias('pocket_item', itemTitle);
          sourceVersion = 1;
          if (hasField('metadata')) {
            authorizedFacts.push(`Type: ${item.type}`);
            if (item.content?.prompt) authorizedFacts.push(`Context: ${item.content.prompt}`);
          }
          if (hasField('commentary') && item.content?.plateHeadline) {
            privateCommentary = item.content.plateHeadline;
          }
          directives.push(intentMeta.directive);
          snapshotSummary = `Pocket artifact "${itemTitle}" (${item.type})`;
        }
        break;
      }

      case 'specimen': {
        const sp = (library.specimens || []).find((s) => s.id === ref.sourceId);
        if (sp) {
          found = true;
          title = sp.title;
          aliasToken = buildEntityAlias('specimen', sp.title, sp.starTag);
          sourceVersion = 1;
          if (hasField('metadata')) {
            authorizedFacts.push(`Category: ${sp.category}`);
            if (sp.description) {
              authorizedFacts.push(`Canonical Identity: ${sp.description}`);
            }
          }
          if (hasField('directives') && sp.notes) {
            directives.push(`Preservation notes: ${sp.notes}`);
          }
          snapshotSummary = `Specimen "${sp.title}" (${sp.category})`;
        }
        break;
      }

      case 'darkroom_treatment': {
        const tr = (library.treatments || []).find((t) => t.id === ref.sourceId);
        if (tr) {
          found = true;
          title = tr.name;
          aliasToken = buildEntityAlias('darkroom_treatment', tr.name, tr.catalogueCode);
          sourceVersion = tr.version || 1;
          const strength = ref.strength ?? 75;
          if (hasField('metadata')) {
            authorizedFacts.push(
              `Catalogue: ${tr.catalogueCode || tr.id} v${sourceVersion} · Strength ${strength}%`
            );
            if (tr.description) authorizedFacts.push(`Atmosphere: ${tr.description}`);
          }
          if (hasField('directives')) {
            const spec = tr.machineEditSpec;
            if (spec?.positiveInstructions) {
              directives.push(`Visual Directive: ${spec.positiveInstructions}`);
            }
            if (spec?.negativeConstraints) {
              directives.push(`Visual Constraints: ${spec.negativeConstraints}`);
            }
            if (tr.editInstructions) {
              directives.push(`Art Direction: ${tr.editInstructions}`);
            }
            directives.push(
              'Apply visual lighting, tonal grade, texture, and atmosphere WITHOUT reproducing the original source composition.'
            );
          }
          snapshotSummary = `Darkroom Treatment "${tr.name}" (${tr.catalogueCode || 'TN'} v${sourceVersion}, ${strength}% strength)`;
        }
        break;
      }

      case 'scry_finding': {
        const finding = (library.scryFindings || []).find((f) => f.id === ref.sourceId);
        if (finding) {
          found = true;
          title = finding.title;
          aliasToken = buildEntityAlias('scry_finding', finding.title);
          sourceVersion = 1;
          if (hasField('metadata') || hasField('research')) {
            authorizedFacts.push(`Domain: ${finding.category}`);
            if (finding.retrievedEvidence) researchSignals.push(finding.retrievedEvidence);
            if (finding.whyItConnects) {
              researchSignals.push(`Relevance: ${finding.whyItConnects}`);
            }
            if (finding.source) {
              researchSignals.push(`Source: ${finding.source}`);
            }
          }
          directives.push(intentMeta.directive);
          snapshotSummary = `Scry Research "${finding.title}" (${finding.category})`;
        }
        break;
      }

      case 'scribe_sample': {
        const ling = library.linguisticSignature;
        const sample = ling?.corpus?.samples?.find((s) => s.id === ref.sourceId);
        if (sample) {
          found = true;
          title = sample.title || 'Scribe Writing Sample';
          aliasToken = buildEntityAlias('scribe_sample', title);
          sourceVersion = 1;
          const wc = sample.wordCount || sample.text.split(/\s+/).length;
          if (hasField('metadata')) {
            authorizedFacts.push(`Sample Modality: ${sample.modality} (${wc} words)`);
          }
          if (hasField('directives')) {
            directives.push(
              `Adopt approved cadence & tonal rhythm from sample excerpt without plagiarizing verbatim: "${sample.text.slice(0, 220)}"`
            );
          }
          if (hasField('commentary')) {
            privateCommentary = sample.text.slice(0, 240);
          }
          snapshotSummary = `Scribe Sample "${title}" (${wc} words)`;
        }
        break;
      }

      case 'signature_dimension': {
        const sig = library.aestheticSignature;
        const dim = sig?.dimensions?.[ref.sourceId as SignatureDimensionKey];
        if (sig && dim) {
          found = true;
          title = dim.title;
          aliasToken = dim.aliasToken;
          sourceVersion = sig.version;
          const approvedSignals = dim.signals.filter((s) => s.approvalState === 'approved');
          if (hasField('directives')) {
            directives.push(dim.directiveSummary);
            for (const s of approvedSignals.slice(0, 6)) {
              directives.push(`[${s.origin}] ${s.label}: ${s.statement}`);
            }
          }
          if (hasField('metadata')) {
            authorizedFacts.push(
              `${dim.title}: ${approvedSignals.length} creator-approved signal(s) scoped to this dimension only`
            );
          }
          snapshotSummary = `${dim.title} (${approvedSignals.length} approved signals, v${sig.version})`;
        }
        break;
      }

      case 'previous_zine': {
        const zine = (library.previousZines || []).find((z) => z.id === ref.sourceId);
        if (zine) {
          found = true;
          title = zine.title;
          aliasToken = buildEntityAlias('previous_zine', zine.title, zine.slug);
          sourceVersion = zine.revisionNumber || 1;
          if (hasField('metadata')) {
            authorizedFacts.push(`Prior Issue: "${zine.title}" (Tone: ${zine.tone}, Rev ${sourceVersion})`);
            if (zine.content?.oracular_mirror) {
              authorizedFacts.push(`Prior Thesis: ${zine.content.oracular_mirror}`);
            }
          }
          if (hasField('research') && zine.content?.conclusionPlate?.finalEditorialObservation) {
            researchSignals.push(
              `Prior Conclusion: ${zine.content.conclusionPlate.finalEditorialObservation}`
            );
          }
          directives.push(
            `Continue dialogue with prior edition "${zine.title}" while evolving the argument forward rather than repeating it.`
          );
          snapshotSummary = `Previous Zine "${zine.title}" (Rev ${sourceVersion})`;
        }
        break;
      }

      case 'motif': {
        const motif = (library.motifs || []).find((m) => m.id === ref.sourceId);
        if (motif) {
          found = true;
          title = motif.title;
          aliasToken = motif.aliasToken;
          sourceVersion = motif.appearances.length || 1;
          const action = ref.motifAction || 'echo';
          if (hasField('metadata')) {
            authorizedFacts.push(
              `${motif.motifCode} (${motif.kind}) · ${motif.appearances.length} prior appearance(s)`
            );
            authorizedFacts.push(`Approved Meaning: ${motif.approvedMeaning}`);
          }
          if (hasField('directives')) {
            directives.push(
              `Deliberate Motif Callback [${action.toUpperCase()}]: Reintroduce "${motif.title}" while preserving lineage to its origin (${motif.originalSource?.sourceTitle || motif.appearances[0]?.zineTitle || 'archive'}).`
            );
          }
          snapshotSummary = `${motif.motifCode} · ${motif.title} (${action})`;
        }
        break;
      }

      case 'doll_subject': {
        const doll = (library.dolls || []).find((d) => d.id === ref.sourceId);
        if (doll) {
          found = true;
          title = doll.name;
          aliasToken = buildEntityAlias('doll_subject', doll.name, doll.starTag);
          sourceVersion = doll.version || 1;
          if (hasField('metadata')) {
            authorizedFacts.push(`Binding Role: Visual Conditioning Reference (Canonical Doll Subject)`);
            if (doll.appearanceTraits?.length) {
              authorizedFacts.push(`Visual Traits: ${doll.appearanceTraits.join(', ')}`);
            }
          }
          if (hasField('directives')) {
            directives.push(
              `Preserve canonical subject continuity for "${doll.name}" as visual conditioning only. Do NOT run an unrequested Darkroom treatment or inject unrequested external house lore.`
            );
            if (doll.negativeConstraints?.length) {
              directives.push(`Avoid: ${doll.negativeConstraints.join(', ')}`);
            }
          }
          snapshotSummary = `Doll Subject "${doll.name}" (Visual Conditioning · v${sourceVersion})`;
        }
        break;
      }

      case 'doll_manifestation': {
        const [dollIdPart, manifIdPart] = ref.sourceId.includes('::')
          ? ref.sourceId.split('::')
          : [undefined, ref.sourceId];
        let matchedDoll: DollRecord | undefined;
        let matchedManif: NonNullable<DollRecord['manifestations']>[number] | undefined;
        for (const d of library.dolls || []) {
          if (dollIdPart && d.id !== dollIdPart) continue;
          const foundM = (d.manifestations || []).find(
            (m) => m.id === manifIdPart && m.approvalState === 'approved'
          );
          if (foundM) {
            matchedDoll = d;
            matchedManif = foundM;
            break;
          }
        }
        if (matchedDoll && matchedManif) {
          found = true;
          title = `${matchedDoll.name} · ${matchedManif.label}`;
          aliasToken = buildEntityAlias('doll_manifestation', title);
          sourceVersion = matchedDoll.version || 1;
          if (hasField('metadata')) {
            authorizedFacts.push(
              `Binding Role: Visual Conditioning Reference (Approved Manifestation — Already Treated)`
            );
            if (matchedManif.recipeName || matchedManif.recipeUrn) {
              authorizedFacts.push(
                `Origin Treatment: ${matchedManif.recipeName || matchedManif.recipeUrn}`
              );
            }
          }
          if (hasField('directives')) {
            directives.push(
              `Use approved manifestation "${matchedManif.label}" of "${matchedDoll.name}" strictly as visual conditioning. Do NOT assume an active Darkroom treatment pass unless one is separately attached.`
            );
          }
          snapshotSummary = `Manifestation "${matchedManif.label}" for "${matchedDoll.name}" (Visual Conditioning Only)`;
        }
        break;
      }
    }

    if (!found && Array.isArray(library.destinationRecords) && library.destinationRecords.length > 0) {
      const dest = library.destinationRecords.find(
        (d) =>
          d.canonicalObjectId === ref.sourceId ||
          `pocket_canon_${d.canonicalObjectId}` === ref.sourceId
      );
      if (dest) {
        found = true;
        title = dest.title;
        aliasToken = buildEntityAlias(ref.sourceType, dest.title, ref.aliasToken);
        sourceVersion = dest.sourceVersion || 1;
        if (hasField('metadata')) {
          authorizedFacts.push(
            `Origin Chamber: ${dest.sourceChamber} · Canonical ID: ${dest.canonicalObjectId}`
          );
          if (dest.editionTitle) {
            authorizedFacts.push(
              `Edition Association: "${dest.editionTitle}"${
                dest.plateNumber !== undefined ? ` · Plate ${dest.plateNumber}` : ''
              }`
            );
          }
          if (dest.subtitle) authorizedFacts.push(`Descriptor: ${dest.subtitle}`);
          if (dest.tags.length > 0) authorizedFacts.push(`Tags: ${dest.tags.join(', ')}`);
        }
        if (hasField('images') && dest.imageUrl) {
          authorizedFacts.push(`Visual Reference Linked (non-duplicated canonical asset)`);
        }
        if (hasField('commentary') && dest.excerpt) {
          privateCommentary = dest.excerpt;
        }
        directives.push(intentMeta.directive);
        snapshotSummary = `${dest.inOpenDesk ? 'Open Desk' : 'Pocket'} canonical reference "${dest.title}" (${dest.sourceChamber} v${sourceVersion})`;
      }
    }

    if (!found) {
      missingReferences.push({
        referenceId: ref.referenceId,
        sourceType: ref.sourceType,
        sourceId: ref.sourceId,
        reason: `${chamberLabel} reference "${ref.sourceId}" could not be found in the canonical archive.`,
      });
      continue;
    }

    const code = `${CODE_PREFIX_BY_TYPE[ref.sourceType]} / ${String(seq++).padStart(3, '0')}`;
    chamberBreakdown[ref.sourceType] = (chamberBreakdown[ref.sourceType] || 0) + 1;

    resolved.push({
      reference: { ...ref, sourceVersion, aliasToken, displayLabel: title },
      chamberLabel,
      title,
      aliasToken,
      sourceVersion,
      authorizedFacts,
      directives,
      researchSignals,
      privateCommentary,
      routedInstruments,
      snapshotSummary,
    });

    for (const inst of routedInstruments) {
      instrumentMap[inst].push(
        `${code} [${chamberLabel}] ${title} (${intentMeta.shortLabel} · ${ref.fidelity})`
      );
    }

    manifest.push({
      concordanceCode: code,
      referenceId: ref.referenceId,
      sourceType: ref.sourceType,
      sourceId: ref.sourceId,
      sourceVersion,
      chamberLabel,
      title,
      aliasToken,
      intent: ref.intent,
      fidelity: ref.fidelity,
      authorizedFields: [...ref.authorizedFields],
      instrumentsInfluenced: [...routedInstruments],
      attributionState: 'included_in_model_request',
      publicationPermission: Boolean(ref.publicationPermission),
      snapshotSummary,
      ...(ref.bindingRole
        ? { bindingRole: ref.bindingRole }
        : ref.sourceType === 'darkroom_treatment'
        ? { bindingRole: 'treatment_instruction' as const }
        : ref.sourceType === 'doll_subject'
        ? { bindingRole: 'subject_anchor' as const }
        : ref.sourceType === 'doll_manifestation'
        ? { bindingRole: 'manifestation_reference' as const }
        : {}),
      ...(ref.appliedRecipeUrn ? { appliedRecipeUrn: ref.appliedRecipeUrn } : {}),
      ...(privateCommentary ? { privateNotes: privateCommentary } : {}),
    });
  }

  // Build strict, identity-isolated prompt block
  const lines: string[] = [];
  if (resolved.length > 0) {
    lines.push('[UNIVERSAL REFERENCE COMPILER // THE CONCORDANCE — AUTHORIZED CONTEXT]');
    lines.push(
      'Strictly preserve each reference’s chamber identity, version, and authorized scope. Do NOT merge distinct references or invent unreferenced chamber items.'
    );
    for (let i = 0; i < resolved.length; i++) {
      const r = resolved[i];
      const entry = manifest[i];
      lines.push(
        `\n• [${entry.concordanceCode}] ${r.chamberLabel.toUpperCase()}: ${r.title} (${r.aliasToken}) [id:${r.reference.sourceId} v${r.sourceVersion}]`
      );
      lines.push(
        `  Intent: ${getIntentMeta(r.reference.intent).label.toUpperCase()} | Fidelity: ${r.reference.fidelity.toUpperCase()} | Authorized Fields: ${r.reference.authorizedFields.join(', ')}`
      );
      lines.push(
        `  Target Instruments: ${r.routedInstruments.map((inst) => INSTRUMENT_LABELS[inst]).join(', ')}`
      );
      if (r.authorizedFacts.length > 0) {
        lines.push(`  Authorized Facts: ${r.authorizedFacts.join(' · ')}`);
      }
      if (r.directives.length > 0) {
        lines.push(`  Directives: ${r.directives.join(' | ')}`);
      }
      if (r.researchSignals.length > 0) {
        lines.push(`  Research Lineage: ${r.researchSignals.join(' | ')}`);
      }
      if (r.privateCommentary) {
        lines.push(`  Creator Commentary (Authorized): "${r.privateCommentary}"`);
      }
    }
  }

  return {
    resolved,
    missingReferences,
    instrumentMap,
    promptBlock: lines.join('\n'),
    manifest,
    matchedAliasTokens,
    chamberBreakdown,
  };
}

/**
 * Reconciles Concordance manifest attribution against generated Zine prose.
 */
export function reconcileConcordanceManifestWithOutput(
  manifest: ConcordanceManifestEntry[],
  content: Pick<ZineContent, 'title' | 'oracular_mirror' | 'expanded_reflection' | 'pages' | 'conclusionPlate'>
): ConcordanceManifestEntry[] {
  if (!Array.isArray(manifest) || manifest.length === 0) return [];
  const corpus = [
    content.title || '',
    content.oracular_mirror || '',
    content.expanded_reflection || '',
    content.conclusionPlate?.finalEditorialObservation || '',
    ...(content.pages || []).map((p) => `${p.headline || ''} ${p.bodyCopy || ''} ${p.imagePrompt || ''}`),
  ]
    .join(' ')
    .toLowerCase();

  return manifest.map((entry) => {
    const tokens = entry.title
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    const represented =
      corpus.includes(entry.title.toLowerCase()) ||
      (tokens.length > 0 && tokens.filter((t) => corpus.includes(t)).length >= Math.min(2, tokens.length));
    return {
      ...entry,
      attributionState: represented ? 'represented_in_output' : 'included_in_model_request',
    };
  });
}

/**
 * Public export filter for Universal Concordance Manifest entries.
 */
export function filterConcordanceManifestForPublicExport(
  manifest: ConcordanceManifestEntry[] | undefined
): {
  publicEntries: ConcordanceManifestEntry[];
  withheldCount: number;
} {
  if (!Array.isArray(manifest) || manifest.length === 0) {
    return { publicEntries: [], withheldCount: 0 };
  }
  const publicEntries: ConcordanceManifestEntry[] = [];
  let withheldCount = 0;

  for (const entry of manifest) {
    if (!entry.publicationPermission) {
      withheldCount += 1;
      continue;
    }
    const { privateNotes, sourceAssetRef, ...clean } = entry;
    if (privateNotes || sourceAssetRef) withheldCount += 1;
    publicEntries.push({
      ...clean,
      authorizedFields: [...clean.authorizedFields],
      instrumentsInfluenced: [...clean.instrumentsInfluenced],
    });
  }
  return { publicEntries, withheldCount };
}

export interface ManifestationTreatmentConflict {
  title: string;
  summary: string;
  manifestationReferenceId: string;
  appliedRecipeUrn: string;
  activeTreatmentId: string;
}

/**
 * Surfaces an explicit warning whenever a Studio composition combines an already-treated
 * Doll Passport manifestation (`visual_conditioning`) with an active Darkroom treatment
 * (`active_treatment`) so the creator never unintentionally double-treats an image.
 */
export function detectManifestationTreatmentConflicts(params: {
  references: UniversalReference[];
  activeTreatment?: TreatmentRecipe | null;
  dolls?: DollRecord[];
}): ManifestationTreatmentConflict[] {
  const conflicts: ManifestationTreatmentConflict[] = [];
  const activeTreatments: Array<{ id: string; name: string }> = [];

  if (params.activeTreatment?.id) {
    activeTreatments.push({
      id: params.activeTreatment.id,
      name: params.activeTreatment.name,
    });
  }
  for (const ref of params.references) {
    if (
      ref.sourceType === 'darkroom_treatment' &&
      !activeTreatments.some((t) => t.id === ref.sourceId)
    ) {
      activeTreatments.push({ id: ref.sourceId, name: ref.displayLabel || ref.sourceId });
    }
  }
  if (activeTreatments.length === 0) return conflicts;

  for (const ref of params.references) {
    if (ref.sourceType !== 'doll_manifestation') continue;
    let appliedUrn = ref.appliedRecipeUrn;
    if (!appliedUrn && Array.isArray(params.dolls)) {
      const manifId = ref.sourceId.includes('::') ? ref.sourceId.split('::')[1] : ref.sourceId;
      for (const doll of params.dolls) {
        const m = (doll.manifestations || []).find((item) => item.id === manifId);
        if (m?.recipeUrn) {
          appliedUrn = m.recipeUrn;
          break;
        }
      }
    }
    if (!appliedUrn) continue;

    for (const active of activeTreatments) {
      conflicts.push({
        title: 'Already-Treated Manifestation + Active Treatment',
        summary: `"${ref.displayLabel}" is already treated (${appliedUrn}) and is bound as visual conditioning alongside active Darkroom treatment "${active.name}". Confirm you want a second treatment pass, or switch to the canonical Doll portrait.`,
        manifestationReferenceId: ref.referenceId,
        appliedRecipeUrn: appliedUrn,
        activeTreatmentId: active.id,
      });
    }
  }

  return conflicts;
}

const CONCORDANCE_TO_CANONICAL_ENTITY: Record<ConcordanceSourceType, CanonicalEntityType> = {
  wardrobe_item: 'garment',
  edit: 'edit_report',
  pocket_item: 'pocket_item',
  specimen: 'specimen',
  darkroom_treatment: 'treatment_recipe',
  scry_finding: 'inquiry',
  scribe_sample: 'idiolect_term',
  signature_dimension: 'dossier',
  previous_zine: 'zine',
  motif: 'continuum_thread',
  doll_subject: 'doll_subject',
  doll_manifestation: 'doll_manifestation',
};

export interface PreFlightContextReceiptEntry {
  canonicalRef: string;
  version?: string;
  label: string;
  chamber: string;
  sourceKind: 'explicit_reference' | 'ratified_directive' | 'semantic_relationship' | 'editorial_lineage';
  epistemicOrigin: string;
  claimKind: string;
  epistemicTier: string;
  removableByUser: boolean;
}

export interface PreFlightContextReceipt {
  receiptId: string;
  compiledAtIso: string;
  callerUid: string;
  allowedScopes: SpineAuthorizationScope[];
  includedEntries: PreFlightContextReceiptEntry[];
  excludedByUserRefs: string[];
  withheldByAuthorizationCount: number;
}

export interface AuthorizedCrossChamberCompilation {
  concordance: CompiledConcordanceContext;
  canonicalRefs: string[];
  ratifiedDirectives: SemanticSpineNode[];
  editorialLineage: SemanticSpineEdge[];
  semanticRelationships: SemanticSpineEdge[];
  preFlightReceipt: PreFlightContextReceipt;
  combinedPromptBlock: string;
}

/**
 * Authorized Cross-Chamber Retrieval (Phase II — P1)
 *
 * Extends the Universal Reference Compiler so authorized cross-chamber retrieval resolves:
 *  - Canonical entity references (`urn:mimi:...`) and version-specific refs (`@vN`)
 *  - Semantic relationships from the Taste Graph spine
 *  - Ratified aesthetic directives (Tailor, Dossier, Idiolect)
 *  - Explicitly selected Concordance context
 *  - Prior editorial lineage (Continuum / previous issues)
 *
 * Guarantees:
 *  - Preserves pre-flight Context Receipt & user-level reference removal (`excludedRefs`)
 *  - Semantic relevance NEVER overrides authorization (fail-closed)
 */
export function compileAuthorizedCrossChamberContext(params: {
  callerUid: string;
  allowedScopes?: SpineAuthorizationScope[];
  references: UniversalReference[];
  promptText?: string;
  library: ConcordanceLibrarySnapshot;
  spine: CrossLedgerSemanticSpine;
  targetCanonicalRefs?: string[];
  excludedRefs?: string[];
  includeRatifiedDirectives?: boolean;
  includeEditorialLineage?: boolean;
}): AuthorizedCrossChamberCompilation {
  const allowedScopes: SpineAuthorizationScope[] =
    params.allowedScopes && params.allowedScopes.length > 0
      ? params.allowedScopes
      : ['studio_context', 'concordance_granted', 'public_aperture'];

  const excludedNormalized = new Set(
    (params.excludedRefs || []).map((ref) => parseCanonicalRef(ref)?.baseRef || ref.trim())
  );

  // Filter explicit user references by user-level removal controls (`excludedRefs`)
  const activeReferences = params.references.filter((ref) => {
    const entityType = CONCORDANCE_TO_CANONICAL_ENTITY[ref.sourceType];
    const baseRef = formatCanonicalRef({ entityType, id: ref.sourceId });
    return !excludedNormalized.has(baseRef) && !excludedNormalized.has(ref.referenceId);
  });

  const concordance = compileUniversalReferences({
    references: activeReferences,
    promptText: params.promptText,
    library: params.library,
  });

  const explicitCanonicalRefs = concordance.resolved.map((r) =>
    formatCanonicalRef({
      entityType: CONCORDANCE_TO_CANONICAL_ENTITY[r.reference.sourceType],
      id: r.reference.sourceId,
      version: r.sourceVersion,
    })
  );

  // Query authorized ratified aesthetic directives (Dossier / Tailor / Idiolect)
  const directiveResult =
    params.includeRatifiedDirectives === false
      ? { nodes: [], edges: [], excludedByAuthorizationCount: 0 }
      : querySemanticSpine(params.spine, {
          callerUid: params.callerUid,
          allowedScopes,
          chambers: ['dossier', 'tailor', 'idiolect'],
          onlyRatified: true,
          excludedRefs: params.excludedRefs,
        });

  // Query authorized prior editorial lineage (Studio / Continuum)
  const lineageResult =
    params.includeEditorialLineage === false
      ? { nodes: [], edges: [], excludedByAuthorizationCount: 0 }
      : querySemanticSpine(params.spine, {
          callerUid: params.callerUid,
          allowedScopes,
          ledger: 'edition',
          relations: ['continues_from', 'anchors', 'informed_by'],
          excludedRefs: params.excludedRefs,
        });

  // Resolve target canonical / version-specific refs + adjacent semantic relationships
  const targetEdgeMap = new Map<string, SemanticSpineEdge>();
  let targetWithheld = 0;
  for (const targetRef of [...(params.targetCanonicalRefs || []), ...explicitCanonicalRefs]) {
    const q = querySemanticSpine(params.spine, {
      callerUid: params.callerUid,
      allowedScopes,
      canonicalRef: targetRef,
      excludedRefs: params.excludedRefs,
    });
    targetWithheld += q.excludedByAuthorizationCount;
    for (const edge of q.edges) {
      targetEdgeMap.set(edge.id, edge);
    }
  }

  const semanticRelationships = Array.from(targetEdgeMap.values());
  const ratifiedDirectives = directiveResult.nodes;
  const editorialLineage = lineageResult.edges;

  const receiptEntries: PreFlightContextReceiptEntry[] = [];
  const seenReceiptKeys = new Set<string>();

  for (let i = 0; i < concordance.resolved.length; i++) {
    const r = concordance.resolved[i];
    const cRef = explicitCanonicalRefs[i];
    seenReceiptKeys.add(cRef);
    receiptEntries.push({
      canonicalRef: cRef,
      version: String(r.sourceVersion),
      label: r.title,
      chamber: r.chamberLabel,
      sourceKind: 'explicit_reference',
      epistemicOrigin: 'user_declared',
      claimKind: 'aesthetic_preference',
      epistemicTier: 'user_ratified',
      removableByUser: true,
    });
  }

  for (const node of ratifiedDirectives) {
    if (seenReceiptKeys.has(node.canonicalRef)) continue;
    seenReceiptKeys.add(node.canonicalRef);
    receiptEntries.push({
      canonicalRef: node.canonicalRef,
      version: node.version,
      label: node.label,
      chamber: node.chamber,
      sourceKind: 'ratified_directive',
      epistemicOrigin: node.epistemicOrigin,
      claimKind: node.claimKind,
      epistemicTier: node.epistemicTier,
      removableByUser: true,
    });
  }

  for (const edge of editorialLineage) {
    const key = `${edge.sourceRef}->${edge.targetRef}`;
    if (seenReceiptKeys.has(key)) continue;
    seenReceiptKeys.add(key);
    receiptEntries.push({
      canonicalRef: edge.sourceRef,
      version: edge.sourceVersion,
      label: `${edge.relation} -> ${edge.targetRef}`,
      chamber: 'continuum',
      sourceKind: 'editorial_lineage',
      epistemicOrigin: edge.provenance.epistemicOrigin,
      claimKind: edge.provenance.claimKind,
      epistemicTier: edge.provenance.epistemicTier,
      removableByUser: true,
    });
  }

  const canonicalRefs = Array.from(
    new Set([
      ...explicitCanonicalRefs,
      ...ratifiedDirectives.map((n) => n.canonicalRef),
      ...editorialLineage.map((e) => e.sourceRef),
    ])
  );

  const preFlightReceipt: PreFlightContextReceipt = {
    receiptId: `ctxrcpt_${Date.now().toString(36)}_${canonicalRefs.length}`,
    compiledAtIso: new Date().toISOString(),
    callerUid: params.callerUid,
    allowedScopes: [...allowedScopes],
    includedEntries: receiptEntries,
    excludedByUserRefs: Array.from(excludedNormalized),
    withheldByAuthorizationCount:
      directiveResult.excludedByAuthorizationCount +
      lineageResult.excludedByAuthorizationCount +
      targetWithheld,
  };

  const extraLines: string[] = [];
  if (concordance.promptBlock) extraLines.push(concordance.promptBlock);
  if (ratifiedDirectives.length > 0) {
    extraLines.push('\n[RATIFIED AESTHETIC DIRECTIVES — AUTHORIZED SPINE]');
    for (const d of ratifiedDirectives) {
      extraLines.push(`• ${d.canonicalRef} (${d.chamber} · ${d.epistemicOrigin} / ${d.epistemicTier}): ${d.label}`);
    }
  }
  if (editorialLineage.length > 0) {
    extraLines.push('\n[PRIOR EDITORIAL LINEAGE — CONTINUUM]');
    for (const e of editorialLineage) {
      extraLines.push(`• ${e.sourceRef} --${e.relation}--> ${e.targetRef}`);
    }
  }

  return {
    concordance,
    canonicalRefs,
    ratifiedDirectives,
    editorialLineage,
    semanticRelationships,
    preFlightReceipt,
    combinedPromptBlock: extraLines.join('\n').trim(),
  };
}


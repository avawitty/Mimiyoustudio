import type { MimiLedgerKind } from '../types';

/**
 * Canonical Mimi Entity Identifier Convention (Phase II Reconciliation)
 *
 * Reconciles legacy `mimi:...` shorthands and `urn:mimi:...` identifiers into a single
 * deterministic, version-aware URN grammar shared across both the Knowledge Ledger
 * and Edition Ledger:
 *
 *   urn:mimi:{ledger}:{entityType}:{id}
 *   urn:mimi:{ledger}:{entityType}:{id}@v{version}
 *
 * Examples:
 *   - urn:mimi:knowledge:dossier:dos_01@v3
 *   - urn:mimi:knowledge:inquiry:inq_limestone_02
 *   - urn:mimi:knowledge:tailor_directive:td_no_neon
 *   - urn:mimi:edition:zine:zine_42@v2
 *   - urn:mimi:edition:publication:limestone-silence
 */

export type MimiChamberName =
  | 'dossier'
  | 'tailor'
  | 'idiolect'
  | 'scry'
  | 'pocket'
  | 'wardrobe'
  | 'darkroom'
  | 'profile'
  | 'studio'
  | 'continuum'
  | 'concordance'
  | 'proscenium'
  | 'the_loom';

export type CanonicalEntityType =
  // Knowledge Ledger entities
  | 'dossier'
  | 'tailor_directive'
  | 'chromatic_theme'
  | 'brand_doctrine'
  | 'idiolect_term'
  | 'inquiry'
  | 'scry_receipt'
  | 'pocket_item'
  | 'specimen'
  | 'garment'
  | 'edit_report'
  | 'treatment_recipe'
  | 'treatment_pack'
  | 'doll_subject'
  | 'doll_manifestation'
  | 'taste_event'
  | 'taste_node'
  | 'taste_edge'
  | 'concordance_entry'
  // Edition Ledger entities
  | 'zine'
  | 'revision'
  | 'plate'
  | 'continuum_thread'
  | 'publication'
  | 'context_receipt'
  | 'campaign';

export interface ParsedCanonicalRef {
  raw: string;
  canonical: string;
  baseRef: string;
  ledger: MimiLedgerKind;
  entityType: CanonicalEntityType;
  id: string;
  version?: string;
  chamber: MimiChamberName;
}

const ENTITY_TO_LEDGER_AND_CHAMBER: Record<
  CanonicalEntityType,
  { ledger: MimiLedgerKind; chamber: MimiChamberName }
> = {
  dossier: { ledger: 'knowledge', chamber: 'dossier' },
  tailor_directive: { ledger: 'knowledge', chamber: 'tailor' },
  chromatic_theme: { ledger: 'knowledge', chamber: 'tailor' },
  brand_doctrine: { ledger: 'knowledge', chamber: 'the_loom' },
  idiolect_term: { ledger: 'knowledge', chamber: 'idiolect' },
  inquiry: { ledger: 'knowledge', chamber: 'scry' },
  scry_receipt: { ledger: 'knowledge', chamber: 'scry' },
  pocket_item: { ledger: 'knowledge', chamber: 'pocket' },
  specimen: { ledger: 'knowledge', chamber: 'pocket' },
  garment: { ledger: 'knowledge', chamber: 'wardrobe' },
  edit_report: { ledger: 'knowledge', chamber: 'wardrobe' },
  treatment_recipe: { ledger: 'knowledge', chamber: 'darkroom' },
  treatment_pack: { ledger: 'knowledge', chamber: 'darkroom' },
  doll_subject: { ledger: 'knowledge', chamber: 'profile' },
  doll_manifestation: { ledger: 'knowledge', chamber: 'profile' },
  taste_event: { ledger: 'knowledge', chamber: 'dossier' },
  taste_node: { ledger: 'knowledge', chamber: 'dossier' },
  taste_edge: { ledger: 'knowledge', chamber: 'dossier' },
  concordance_entry: { ledger: 'knowledge', chamber: 'concordance' },
  zine: { ledger: 'edition', chamber: 'studio' },
  revision: { ledger: 'edition', chamber: 'studio' },
  plate: { ledger: 'edition', chamber: 'studio' },
  continuum_thread: { ledger: 'edition', chamber: 'continuum' },
  publication: { ledger: 'edition', chamber: 'proscenium' },
  context_receipt: { ledger: 'edition', chamber: 'studio' },
  campaign: { ledger: 'edition', chamber: 'the_loom' },
};

const LEGACY_TYPE_ALIASES: Record<string, CanonicalEntityType> = {
  dossier: 'dossier',
  dossiers: 'dossier',
  tailor: 'tailor_directive',
  tailor_directive: 'tailor_directive',
  directive: 'tailor_directive',
  chromatic_theme: 'chromatic_theme',
  theme: 'chromatic_theme',
  brand: 'brand_doctrine',
  brand_doctrine: 'brand_doctrine',
  doctrine: 'brand_doctrine',
  idiolect: 'idiolect_term',
  idiolect_term: 'idiolect_term',
  lexicon: 'idiolect_term',
  inquiry: 'inquiry',
  inquiries: 'inquiry',
  scry: 'scry_receipt',
  scry_receipt: 'scry_receipt',
  pocket: 'pocket_item',
  pocket_item: 'pocket_item',
  specimen: 'specimen',
  specimens: 'specimen',
  garment: 'garment',
  wardrobe: 'garment',
  edit: 'edit_report',
  edit_report: 'edit_report',
  editreports: 'edit_report',
  treatment: 'treatment_recipe',
  treatment_recipe: 'treatment_recipe',
  darkroom_treatment: 'treatment_recipe',
  treatment_pack: 'treatment_pack',
  pack: 'treatment_pack',
  doll: 'doll_subject',
  doll_subject: 'doll_subject',
  doll_manifestation: 'doll_manifestation',
  manifestation: 'doll_manifestation',
  taste_event: 'taste_event',
  taste_node: 'taste_node',
  taste_edge: 'taste_edge',
  concordance: 'concordance_entry',
  concordance_entry: 'concordance_entry',
  zine: 'zine',
  issue: 'zine',
  issues: 'zine',
  edition: 'publication',
  publication: 'publication',
  revision: 'revision',
  plate: 'plate',
  continuum: 'continuum_thread',
  continuum_thread: 'continuum_thread',
  receipt: 'context_receipt',
  context_receipt: 'context_receipt',
  campaign: 'campaign',
  campaigns: 'campaign',
  loom: 'campaign',
};

const VALID_ID_RE = /^[a-zA-Z0-9._\-]{1,128}$/;
const VALID_VERSION_RE = /^[a-zA-Z0-9._\-]{1,32}$/;

function sanitizeIdSegment(rawId: string): string {
  const trimmed = String(rawId || '').trim();
  if (!trimmed || !VALID_ID_RE.test(trimmed)) {
    throw new Error(`Invalid canonical entity identifier segment: "${rawId}"`);
  }
  return trimmed;
}

function normalizeVersionTag(version?: string | number | null): string | undefined {
  if (version === undefined || version === null || version === '') return undefined;
  const cleaned = String(version).trim().replace(/^@?v/i, '');
  if (!cleaned || !VALID_VERSION_RE.test(cleaned)) {
    throw new Error(`Invalid canonical version tag: "${version}"`);
  }
  return cleaned;
}

export function getLedgerForEntityType(entityType: CanonicalEntityType): MimiLedgerKind {
  return ENTITY_TO_LEDGER_AND_CHAMBER[entityType].ledger;
}

export function getChamberForEntityType(entityType: CanonicalEntityType): MimiChamberName {
  return ENTITY_TO_LEDGER_AND_CHAMBER[entityType].chamber;
}

export function formatCanonicalRef(params: {
  entityType: CanonicalEntityType;
  id: string;
  version?: string | number | null;
  ledger?: MimiLedgerKind;
}): string {
  const expectedLedger = getLedgerForEntityType(params.entityType);
  const ledger = params.ledger || expectedLedger;
  if (ledger !== expectedLedger) {
    throw new Error(
      `Entity type "${params.entityType}" belongs to the "${expectedLedger}" ledger, not "${ledger}".`
    );
  }
  const id = sanitizeIdSegment(params.id);
  const version = normalizeVersionTag(params.version);
  return version
    ? `urn:mimi:${ledger}:${params.entityType}:${id}@v${version}`
    : `urn:mimi:${ledger}:${params.entityType}:${id}`;
}

export function buildCanonicalUrn(params: {
  entityType: CanonicalEntityType;
  entityId: string;
  version?: string | number;
}): string {
  return formatCanonicalRef({
    entityType: params.entityType,
    id: params.entityId,
    version: params.version,
  });
}

export function parseCanonicalRef(input: string): ParsedCanonicalRef | null {
  const trimmed = String(input || '').trim();
  if (!trimmed) return null;

  let working = trimmed;
  let version: string | undefined;

  const atIndex = working.lastIndexOf('@v');
  if (atIndex > 0) {
    const candidateVersion = working.slice(atIndex + 2);
    if (!VALID_VERSION_RE.test(candidateVersion)) return null;
    version = candidateVersion;
    working = working.slice(0, atIndex);
  }

  // Canonical form: urn:mimi:{ledger}:{entityType}:{id}
  if (working.startsWith('urn:mimi:')) {
    const parts = working.split(':');
    if (parts.length === 5) {
      const [, , ledgerRaw, typeRaw, idRaw] = parts;
      const entityType = LEGACY_TYPE_ALIASES[typeRaw.toLowerCase()];
      if (!entityType) return null;
      const meta = ENTITY_TO_LEDGER_AND_CHAMBER[entityType];
      if (ledgerRaw !== meta.ledger) return null;
      if (!VALID_ID_RE.test(idRaw)) return null;
      const baseRef = `urn:mimi:${meta.ledger}:${entityType}:${idRaw}`;
      return {
        raw: trimmed,
        canonical: version ? `${baseRef}@v${version}` : baseRef,
        baseRef,
        ledger: meta.ledger,
        entityType,
        id: idRaw,
        version,
        chamber: meta.chamber,
      };
    }
    // Legacy 4-part urn:mimi:{type}:{id} (missing explicit ledger segment)
    if (parts.length === 4) {
      const [, , typeRaw, idRaw] = parts;
      const entityType = LEGACY_TYPE_ALIASES[typeRaw.toLowerCase()];
      if (!entityType || !VALID_ID_RE.test(idRaw)) return null;
      const meta = ENTITY_TO_LEDGER_AND_CHAMBER[entityType];
      const baseRef = `urn:mimi:${meta.ledger}:${entityType}:${idRaw}`;
      return {
        raw: trimmed,
        canonical: version ? `${baseRef}@v${version}` : baseRef,
        baseRef,
        ledger: meta.ledger,
        entityType,
        id: idRaw,
        version,
        chamber: meta.chamber,
      };
    }
    return null;
  }

  // Legacy shorthand form: mimi:{type}:{id} or mimi:{ledger}:{type}:{id}
  if (working.startsWith('mimi:')) {
    const parts = working.split(':');
    if (parts.length === 3) {
      const [, typeRaw, idRaw] = parts;
      const entityType = LEGACY_TYPE_ALIASES[typeRaw.toLowerCase()];
      if (!entityType || !VALID_ID_RE.test(idRaw)) return null;
      const meta = ENTITY_TO_LEDGER_AND_CHAMBER[entityType];
      const baseRef = `urn:mimi:${meta.ledger}:${entityType}:${idRaw}`;
      return {
        raw: trimmed,
        canonical: version ? `${baseRef}@v${version}` : baseRef,
        baseRef,
        ledger: meta.ledger,
        entityType,
        id: idRaw,
        version,
        chamber: meta.chamber,
      };
    }
    if (parts.length === 4) {
      const [, ledgerRaw, typeRaw, idRaw] = parts;
      const entityType = LEGACY_TYPE_ALIASES[typeRaw.toLowerCase()];
      if (!entityType || !VALID_ID_RE.test(idRaw)) return null;
      const meta = ENTITY_TO_LEDGER_AND_CHAMBER[entityType];
      if (ledgerRaw !== meta.ledger) return null;
      const baseRef = `urn:mimi:${meta.ledger}:${entityType}:${idRaw}`;
      return {
        raw: trimmed,
        canonical: version ? `${baseRef}@v${version}` : baseRef,
        baseRef,
        ledger: meta.ledger,
        entityType,
        id: idRaw,
        version,
        chamber: meta.chamber,
      };
    }
  }

  return null;
}

export function normalizeCanonicalRef(input: string): string {
  const parsed = parseCanonicalRef(input);
  if (!parsed) {
    throw new Error(`Unrecognized or malformed Mimi canonical reference: "${input}"`);
  }
  return parsed.canonical;
}

export function isCanonicalRef(input: string): boolean {
  const parsed = parseCanonicalRef(input);
  return Boolean(parsed && parsed.canonical === input.trim());
}

export function stripVersionFromRef(input: string): string {
  const parsed = parseCanonicalRef(input);
  if (!parsed) {
    throw new Error(`Cannot strip version from invalid reference: "${input}"`);
  }
  return parsed.baseRef;
}

export function withVersionRef(input: string, version: string | number): string {
  const parsed = parseCanonicalRef(input);
  if (!parsed) {
    throw new Error(`Cannot attach version to invalid reference: "${input}"`);
  }
  return formatCanonicalRef({
    entityType: parsed.entityType,
    id: parsed.id,
    ledger: parsed.ledger,
    version,
  });
}

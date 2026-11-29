/**
 * Mimi Query Intelligence v1 — Shared Query Contract & Addressable Swatch Schema
 *
 * Connects Studio, Pocket, Open Desk, Tailor, Wardrobe, The Edit, Scry, and Taste Graph
 * through one normalized, Concordance-authorized query object.
 */

import type { ConcordanceSourceType } from '../types';
import type { HexColor } from '../design-system/theme/types';

export type MimiQueryType = 'retrieval' | 'discovery' | 'interpretation' | 'action';

export type MimiQueryIntent =
  | 'retrieval'
  | 'discovery'
  | 'interpretation'
  | 'action'
  | 'swatch_lookup'
  | 'palette_retrieval'
  | 'aesthetic_analysis';

export type MimiQuerySource =
  | 'pocket'
  | 'open_desk'
  | 'tailor'
  | 'wardrobe'
  | 'edit'
  | 'scry'
  | 'taste_graph'
  | 'studio';

export type MimiQueryDestination = 'studio' | 'tailor' | 'pocket' | 'scry' | null;

export type SwatchColorFamily =
  | 'red'
  | 'mineral'
  | 'stone'
  | 'botanical'
  | 'ink'
  | 'ochre'
  | 'violet'
  | 'sky'
  | 'neutral';

export interface MimiQueryFilters {
  material?: string;
  colorFamily?: SwatchColorFamily;
  hex?: string;
  status?: 'saved' | 'active' | 'approved' | 'all';
  tags?: string[];
  chamber?: MimiQuerySource;
}

/**
 * Authoritative Concordance permission guard.
 * Raw query text or JSON payloads can NEVER escalate allowedSources, includePrivate, or allowMutation.
 */
export interface MimiQueryPermissions {
  ownerId: string;
  allowedSources: MimiQuerySource[];
  includePrivate: boolean;
  allowMutation: boolean;
}

export type MimiQueryActionType =
  | 'apply_to_theme'
  | 'send_to_studio'
  | 'save_to_pocket'
  | 'open_chamber';

export interface MimiQueryAction {
  type: MimiQueryActionType;
  target?: 'accent';
  swatchId?: string;
  referenceIds?: string[];
  chamber?: MimiQuerySource;
  requiresConfirmation: true;
  summary: string;
}

/**
 * Proposed Mimi Query Object — v1
 */
export interface MimiQuery {
  query: string;
  intent: MimiQueryIntent;
  queryType: MimiQueryType;
  sources: MimiQuerySource[];
  filters: MimiQueryFilters;
  destination: MimiQueryDestination;
  reference_ids: string[];
  permissions: MimiQueryPermissions;
  action: MimiQueryAction | null;
}

/**
 * Addressable Tailor / Brand / Palette Swatch object.
 */
export interface QueryableSwatch {
  id: string;
  name: string;
  hex: HexColor;
  family: SwatchColorFamily;
  source: 'tailor' | 'brand' | 'palette';
  paletteId?: string;
  paletteName?: string;
  roleLabel?: string;
  query: {
    color: string;
    intent: 'swatch_lookup';
  };
}

export interface MimiQueryResultItem {
  id: string;
  canonicalId: string;
  kind: 'swatch' | 'reference' | 'signal' | 'motif';
  sourceChamber: MimiQuerySource;
  concordanceSourceType?: ConcordanceSourceType;
  title: string;
  subtitle?: string;
  excerpt?: string;
  imageUrl?: string;
  hex?: HexColor;
  swatch?: QueryableSwatch;
  tags: string[];
  visibility: 'private' | 'unlisted' | 'public';
  publicationAuthorized: boolean;
  provenanceLabel: string;
  relevanceScore: number;
  relevanceReason: string;
  /** Optional chamber-specific edition/plate provenance */
  editionId?: string;
  editionTitle?: string;
  plateNumber?: number;
  sourceVersion?: number;
}

export interface SemanticQueryEnrichment {
  expandedTerms: string[];
  materials: string[];
  colorFamilies: SwatchColorFamily[];
  recommendedSources: MimiQuerySource[];
  interpretationSummary: string;
}

export interface MimiQueryResult {
  compiledQuery: MimiQuery;
  items: MimiQueryResultItem[];
  swatches: QueryableSwatch[];
  blockedSources: MimiQuerySource[];
  countsBySource: Partial<Record<MimiQuerySource, number>>;
  interpretationSummary?: string;
  proposedAction: MimiQueryAction | null;
  usedSemanticEnrichment: boolean;
}

export const ALL_MIMI_QUERY_SOURCES: MimiQuerySource[] = [
  'pocket',
  'open_desk',
  'tailor',
  'wardrobe',
  'edit',
  'scry',
  'taste_graph',
];

export const MIMI_QUERY_SOURCE_LABELS: Record<MimiQuerySource, string> = {
  pocket: 'Pocket',
  open_desk: 'Open Desk',
  tailor: 'Tailor',
  wardrobe: 'Wardrobe',
  edit: 'The Edit',
  scry: 'Scry',
  taste_graph: 'Taste Graph',
  studio: 'Studio',
};

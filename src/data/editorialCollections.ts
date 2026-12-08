import type {
  CuratedCollectionManifest,
  TreatmentPackDefinition,
  TreatmentRecipe,
  ZineMetadata,
} from '../types';
import type { EditObject } from '../utils/editIntelligenceDesk';
import {
  OMNI_LOOP_COLLECTION_MANIFEST,
  OMNI_LOOP_DRAFT_EDITIONS,
  OMNI_LOOP_EDIT_OBJECTS,
  OMNI_LOOP_TREATMENT_PACK,
  OMNI_LOOP_TREATMENT_RECIPES,
} from './omniLoopHouseContent';

/**
 * Generalized Curated Editorial Collections Registry.
 *
 * Future editorial franchises, guest curators, or house series plug in here via
 * configuration while Proscenium, Darkroom, The Edit, and PublishedZineReader
 * remain completely generic.
 */

const REGISTERED_COLLECTIONS: CuratedCollectionManifest[] = [
  OMNI_LOOP_COLLECTION_MANIFEST,
];

const REGISTERED_EDITIONS: ZineMetadata[] = [
  ...OMNI_LOOP_DRAFT_EDITIONS,
];

const REGISTERED_TREATMENT_RECIPES: TreatmentRecipe[] = [
  ...OMNI_LOOP_TREATMENT_RECIPES,
];

const REGISTERED_TREATMENT_PACKS: TreatmentPackDefinition[] = [
  OMNI_LOOP_TREATMENT_PACK,
];

const REGISTERED_EDIT_OBJECTS: EditObject[] = [
  ...OMNI_LOOP_EDIT_OBJECTS,
];

export function getCuratedCollections(options?: {
  includeDrafts?: boolean;
}): CuratedCollectionManifest[] {
  if (options?.includeDrafts) {
    return REGISTERED_COLLECTIONS;
  }
  return REGISTERED_COLLECTIONS.filter((c) => c.publicationState === 'published');
}

export function getCuratedCollectionById(id: string): CuratedCollectionManifest | undefined {
  return REGISTERED_COLLECTIONS.find((c) => c.id === id);
}

export function getCuratedCollectionEditions(
  collectionId: string,
  options?: { includeDrafts?: boolean }
): ZineMetadata[] {
  const manifest = getCuratedCollectionById(collectionId);
  if (!manifest) return [];
  const editions = manifest.editionIds
    .map((id) => REGISTERED_EDITIONS.find((e) => e.id === id))
    .filter((e): e is ZineMetadata => Boolean(e));
  if (options?.includeDrafts) return editions;
  return editions.filter((e) => e.isPublic && e.visibility === 'public');
}

export function getCuratedEditionBySlug(
  slug: string,
  options?: { includeDrafts?: boolean }
): ZineMetadata | undefined {
  const normalized = slug.trim().toLowerCase();
  const found = REGISTERED_EDITIONS.find(
    (e) => (e.slug || '').toLowerCase() === normalized || e.id.toLowerCase() === normalized
  );
  if (!found) return undefined;
  if (!options?.includeDrafts && (!found.isPublic || found.visibility !== 'public')) {
    return undefined;
  }
  return found;
}

export function getCuratedTreatmentRecipes(): TreatmentRecipe[] {
  return REGISTERED_TREATMENT_RECIPES;
}

export function getCuratedTreatmentRecipeById(id: string): TreatmentRecipe | undefined {
  return REGISTERED_TREATMENT_RECIPES.find((r) => r.id === id);
}

export function getCuratedTreatmentPackById(id: string): TreatmentPackDefinition | undefined {
  return REGISTERED_TREATMENT_PACKS.find((p) => p.id === id);
}

export function getCuratedTreatmentRecipesForPack(packId: string): TreatmentRecipe[] {
  const pack = getCuratedTreatmentPackById(packId);
  if (!pack) return [];
  return pack.memberRecipeIds
    .map((id) => getCuratedTreatmentRecipeById(id))
    .filter((r): r is TreatmentRecipe => Boolean(r));
}

export function getCuratedCollectibleEditObjects(): EditObject[] {
  return REGISTERED_EDIT_OBJECTS;
}

import type {
  ConcordanceSourceType,
  MaterialReferenceFidelity,
  MaterialReferenceIntent,
  PocketItem,
  ReferenceBinding,
  ReferenceRole,
  UniversalReference,
} from '../types';
import { getLocalPocket, savePocketItemLocally } from '../services/localArchive';
import { workspaceRecords } from '../services/workspaceRecords';

/**
 * Strict text-presentation Unicode glyphs (U+FE0E prevents OS emoji substitution).
 * - Pocket unsaved:    ♡ U+2661
 * - Pocket saved:      ♥ U+2665
 * - Open Desk unsaved: ♧ U+2667
 * - Open Desk saved:   ♣ U+2663
 */
export const DESTINATION_GLYPHS = {
  pocketInactive: '\u2661\uFE0E',
  pocketActive: '\u2665\uFE0E',
  openDeskInactive: '\u2667\uFE0E',
  openDeskActive: '\u2663\uFE0E',
} as const;

export const DESTINATION_REGISTRY_RECORD_ID = 'mimi_destination_registry_v1';
export const DESTINATION_REGISTRY_EVENT = 'mimi:destinations-changed';

export type DestinationKind = 'pocket' | 'open_desk';

export type DestinationChamber =
  | 'studio'
  | 'wardrobe'
  | 'the_edit'
  | 'darkroom'
  | 'scry'
  | 'signature'
  | 'proscenium'
  | 'pocket'
  | 'the_loom';

export interface CanonicalDestinationInput {
  canonicalObjectId: string;
  sourceType: ConcordanceSourceType;
  sourceChamber: DestinationChamber;
  title: string;
  subtitle?: string;
  excerpt?: string;
  imageUrl?: string;
  editionId?: string;
  editionTitle?: string;
  plateNumber?: number;
  plateHeadline?: string;
  sourceVersion?: number;
  tags?: string[];
  visibility?: 'private' | 'unlisted' | 'public';
  publicationAuthorized?: boolean;
  pocketItemType?: PocketItem['type'];
  metadata?: Record<string, string | number | boolean | undefined>;
}

export interface DestinationRelationRecord {
  /** Deterministic relationship key — never duplicates the canonical source object. */
  id: string;
  ownerId: string;
  canonicalObjectId: string;
  sourceType: ConcordanceSourceType;
  sourceChamber: DestinationChamber;
  title: string;
  subtitle?: string;
  excerpt?: string;
  imageUrl?: string;
  editionId?: string;
  editionTitle?: string;
  plateNumber?: number;
  plateHeadline?: string;
  sourceVersion: number;
  tags: string[];
  visibility: 'private' | 'unlisted' | 'public';
  publicationAuthorized: boolean;
  inPocket: boolean;
  inOpenDesk: boolean;
  pocketSavedAt?: number;
  openDeskActivatedAt?: number;
  updatedAt: number;
  metadata?: Record<string, string | number | boolean | undefined>;
}

export interface DestinationState {
  inPocket: boolean;
  inOpenDesk: boolean;
  record: DestinationRelationRecord | null;
}

const STORAGE_PREFIX = 'mimi_destinations_v1_';

function storageKeyFor(uid: string): string {
  return `${STORAGE_PREFIX}${encodeURIComponent(uid || 'ghost_user')}`;
}

function sanitizeKeyPart(value: string): string {
  return String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9_.:-]/g, '_')
    .slice(0, 140);
}

export function buildDestinationRelationId(
  sourceChamber: DestinationChamber,
  canonicalObjectId: string
): string {
  return `dest_${sanitizeKeyPart(sourceChamber)}_${sanitizeKeyPart(canonicalObjectId)}`;
}

export function buildCanonicalPocketPointerId(canonicalObjectId: string): string {
  return `pocket_canon_${sanitizeKeyPart(canonicalObjectId)}`;
}

export function getDestinationGlyph(kind: DestinationKind, active: boolean): string {
  if (kind === 'pocket') {
    return active ? DESTINATION_GLYPHS.pocketActive : DESTINATION_GLYPHS.pocketInactive;
  }
  return active ? DESTINATION_GLYPHS.openDeskActive : DESTINATION_GLYPHS.openDeskInactive;
}

function readLocalRegistry(uid: string): DestinationRelationRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(storageKeyFor(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is DestinationRelationRecord =>
        Boolean(r && typeof r.canonicalObjectId === 'string' && r.ownerId === uid)
    );
  } catch {
    return [];
  }
}

function writeLocalRegistry(uid: string, records: DestinationRelationRecord[]): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(storageKeyFor(uid), JSON.stringify(records));
    } catch {
      // Ignore storage quota issues; cloud/memory fallback still preserves state.
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(DESTINATION_REGISTRY_EVENT, {
        detail: { uid, count: records.length },
      })
    );
  }
}

function persistRegistryAsync(uid: string, records: DestinationRelationRecord[]): void {
  if (!uid) return;
  // Persists through the existing durable worktable family (owner-scoped local + Firestore sync)
  void workspaceRecords
    .save(uid, 'worktable', {
      id: DESTINATION_REGISTRY_RECORD_ID,
      ownerId: uid,
      title: 'Canonical Destination Relationships (Pocket & Open Desk)',
      kind: 'destination_registry',
      records,
      updatedAt: Date.now(),
    })
    .catch(() => {
      // LocalStorage already committed synchronously above.
    });
}

export async function hydrateDestinationRegistryFromCloud(
  uid: string
): Promise<DestinationRelationRecord[]> {
  if (!uid) return [];
  const local = readLocalRegistry(uid);
  try {
    const worktableItems = await workspaceRecords.list<any>(uid, 'worktable', []);
    const cloudEntry = worktableItems.find((w) => w?.id === DESTINATION_REGISTRY_RECORD_ID);
    const cloudRecords: DestinationRelationRecord[] = Array.isArray(cloudEntry?.records)
      ? cloudEntry.records.filter(
          (r: any): r is DestinationRelationRecord =>
            Boolean(r && typeof r.canonicalObjectId === 'string' && r.ownerId === uid)
        )
      : [];
    if (cloudRecords.length === 0) return local;

    const merged = new Map<string, DestinationRelationRecord>();
    for (const r of cloudRecords) merged.set(r.id, r);
    for (const r of local) {
      const existing = merged.get(r.id);
      if (!existing || r.updatedAt >= existing.updatedAt) {
        merged.set(r.id, r);
      }
    }
    const next = Array.from(merged.values()).sort((a, b) => b.updatedAt - a.updatedAt);
    writeLocalRegistry(uid, next);
    return next;
  } catch {
    return local;
  }
}

export function getDestinationRecords(uid: string): DestinationRelationRecord[] {
  return readLocalRegistry(uid).filter((r) => r.inPocket || r.inOpenDesk);
}

export function getPocketDestinationRecords(uid: string): DestinationRelationRecord[] {
  return readLocalRegistry(uid)
    .filter((r) => r.inPocket)
    .sort((a, b) => (b.pocketSavedAt || b.updatedAt) - (a.pocketSavedAt || a.updatedAt));
}

export function getOpenDeskDestinationRecords(uid: string): DestinationRelationRecord[] {
  return readLocalRegistry(uid)
    .filter((r) => r.inOpenDesk)
    .sort((a, b) => (b.openDeskActivatedAt || b.updatedAt) - (a.openDeskActivatedAt || a.updatedAt));
}

export function findDestinationRecord(
  uid: string,
  canonicalObjectId: string,
  sourceChamber?: DestinationChamber
): DestinationRelationRecord | null {
  const records = readLocalRegistry(uid);
  if (sourceChamber) {
    const exactId = buildDestinationRelationId(sourceChamber, canonicalObjectId);
    const exact = records.find((r) => r.id === exactId);
    if (exact) return exact;
  }
  return records.find((r) => r.canonicalObjectId === canonicalObjectId) || null;
}

export function getDestinationState(
  uid: string,
  canonicalObjectId: string,
  sourceChamber?: DestinationChamber
): DestinationState {
  const record = findDestinationRecord(uid, canonicalObjectId, sourceChamber);
  if (record) {
    return {
      inPocket: Boolean(record.inPocket),
      inOpenDesk: Boolean(record.inOpenDesk),
      record,
    };
  }
  // If an item already lives natively in Pocket, reflect ♥ honestly
  const localPocket = getLocalPocket(uid);
  const pointerId = buildCanonicalPocketPointerId(canonicalObjectId);
  const alreadyInPocket =
    sourceChamber === 'pocket' ||
    localPocket.some(
      (p) =>
        p.id === canonicalObjectId ||
        p.id === pointerId ||
        p.content?.zineId === canonicalObjectId
    );
  return {
    inPocket: alreadyInPocket,
    inOpenDesk: false,
    record: null,
  };
}

function mapSourceTypeToPocketType(input: CanonicalDestinationInput): PocketItem['type'] {
  if (input.pocketItemType) return input.pocketItemType;
  if (input.plateNumber !== undefined) return 'saved_plate';
  if (input.sourceType === 'previous_zine') return 'zine_card';
  if (input.imageUrl) return 'image';
  if (input.sourceType === 'scry_finding') return 'refraction_report';
  if (input.sourceType === 'scribe_sample') return 'script';
  return 'saved_plate';
}

function syncCanonicalPocketPointer(
  uid: string,
  record: DestinationRelationRecord,
  input: CanonicalDestinationInput
): void {
  // Items whose canonical home is ALREADY Pocket do not need a secondary pointer.
  if (record.sourceChamber === 'pocket') return;
  const pointerId = buildCanonicalPocketPointerId(record.canonicalObjectId);
  const existingLocal = getLocalPocket(uid);

  if (record.inPocket) {
    const alreadyExists = existingLocal.some(
      (p) => p.id === pointerId || p.id === record.canonicalObjectId
    );
    if (!alreadyExists) {
      const pointerItem: PocketItem = {
        id: pointerId,
        userId: uid,
        type: mapSourceTypeToPocketType(input),
        savedAt: record.pocketSavedAt || Date.now(),
        content: {
          imageUrl: record.imageUrl,
          prompt: record.excerpt || record.subtitle || record.title,
          zineId: record.editionId || (record.sourceType === 'previous_zine' ? record.canonicalObjectId : undefined),
          zineTitle: record.editionTitle || record.title,
          plateNumber: record.plateNumber,
          plateHeadline: record.plateHeadline || record.title,
          canonicalObjectId: record.canonicalObjectId,
          canonicalSourceType: record.sourceType,
          sourceChamber: record.sourceChamber,
          editionId: record.editionId,
          editionTitle: record.editionTitle,
          sourceVersion: record.sourceVersion,
          tags: record.tags.length > 0 ? record.tags : [record.sourceChamber],
        },
      };
      savePocketItemLocally(pointerItem, uid);
      void workspaceRecords.save(uid, 'pocket', pointerItem).catch(() => {});
    }
  } else {
    // Non-destructive removal: remove only the canonical Pocket pointer, never the source record!
    if (existingLocal.some((p) => p.id === pointerId)) {
      if (typeof localStorage !== 'undefined') {
        try {
          const next = existingLocal.filter((p) => p.id !== pointerId);
          localStorage.setItem(`mimi_pocket_v2_${uid}`, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      void workspaceRecords.remove(uid, 'pocket', pointerId).catch(() => {});
    }
  }
}

/**
 * Toggles a canonical object in Pocket (♡/♥) or Open Desk (♧/♣).
 * - Preserves canonical identity (never creates duplicate source objects).
 * - Both destinations are independent and may be active simultaneously.
 * - Non-destructive: toggling off removes only the destination relationship.
 */
export function toggleDestinationRecord(
  uid: string,
  input: CanonicalDestinationInput,
  destination: DestinationKind
): DestinationRelationRecord {
  const safeUid = uid || 'ghost_user';
  const now = Date.now();
  const id = buildDestinationRelationId(input.sourceChamber, input.canonicalObjectId);
  const existing = readLocalRegistry(safeUid);
  const prev = existing.find((r) => r.id === id);

  const nextInPocket =
    destination === 'pocket' ? !(prev?.inPocket ?? false) : Boolean(prev?.inPocket ?? (input.sourceChamber === 'pocket'));
  const nextInOpenDesk =
    destination === 'open_desk' ? !(prev?.inOpenDesk ?? false) : Boolean(prev?.inOpenDesk ?? false);

  const normalizedTags = Array.from(
    new Set(
      [...(prev?.tags || []), ...(input.tags || [])]
        .map((t) => String(t || '').trim())
        .filter(Boolean)
    )
  ).slice(0, 12);

  const updated: DestinationRelationRecord = {
    id,
    ownerId: safeUid,
    canonicalObjectId: input.canonicalObjectId,
    sourceType: input.sourceType,
    sourceChamber: input.sourceChamber,
    title: input.title?.trim() || prev?.title || 'Untitled Reference',
    subtitle: input.subtitle ?? prev?.subtitle,
    excerpt: input.excerpt ?? prev?.excerpt,
    imageUrl: input.imageUrl ?? prev?.imageUrl,
    editionId: input.editionId ?? prev?.editionId,
    editionTitle: input.editionTitle ?? prev?.editionTitle,
    plateNumber: input.plateNumber ?? prev?.plateNumber,
    plateHeadline: input.plateHeadline ?? prev?.plateHeadline,
    sourceVersion: input.sourceVersion ?? prev?.sourceVersion ?? 1,
    tags: normalizedTags,
    visibility: input.visibility ?? prev?.visibility ?? 'private',
    publicationAuthorized:
      input.publicationAuthorized ??
      prev?.publicationAuthorized ??
      (input.visibility === 'public'),
    inPocket: nextInPocket,
    inOpenDesk: nextInOpenDesk,
    pocketSavedAt: nextInPocket ? prev?.pocketSavedAt || now : undefined,
    openDeskActivatedAt: nextInOpenDesk ? prev?.openDeskActivatedAt || now : undefined,
    updatedAt: now,
    metadata: { ...(prev?.metadata || {}), ...(input.metadata || {}) },
  };

  // Preserve non-empty relationships; if both false, prune cleanly without touching canonical source
  const nextList = existing.filter((r) => r.id !== id);
  if (updated.inPocket || updated.inOpenDesk) {
    nextList.unshift(updated);
  }

  writeLocalRegistry(safeUid, nextList);
  persistRegistryAsync(safeUid, nextList);

  if (destination === 'pocket') {
    syncCanonicalPocketPointer(safeUid, updated, input);
  }

  return updated;
}

export function setDestinationMembership(
  uid: string,
  input: CanonicalDestinationInput,
  destination: DestinationKind,
  active: boolean
): DestinationRelationRecord {
  const current = getDestinationState(uid, input.canonicalObjectId, input.sourceChamber);
  const isCurrentlyActive = destination === 'pocket' ? current.inPocket : current.inOpenDesk;
  if (isCurrentlyActive === active && current.record) {
    return current.record;
  }
  return toggleDestinationRecord(uid, input, destination);
}

export function removeFromDestination(
  uid: string,
  canonicalObjectId: string,
  destination: DestinationKind,
  sourceChamber?: DestinationChamber
): void {
  const existing = findDestinationRecord(uid, canonicalObjectId, sourceChamber);
  if (!existing) return;
  const currentlyActive = destination === 'pocket' ? existing.inPocket : existing.inOpenDesk;
  if (!currentlyActive) return;
  toggleDestinationRecord(
    uid,
    {
      canonicalObjectId: existing.canonicalObjectId,
      sourceType: existing.sourceType,
      sourceChamber: existing.sourceChamber,
      title: existing.title,
      subtitle: existing.subtitle,
      excerpt: existing.excerpt,
      imageUrl: existing.imageUrl,
      editionId: existing.editionId,
      editionTitle: existing.editionTitle,
      plateNumber: existing.plateNumber,
      plateHeadline: existing.plateHeadline,
      sourceVersion: existing.sourceVersion,
      tags: existing.tags,
      visibility: existing.visibility,
      publicationAuthorized: existing.publicationAuthorized,
      metadata: existing.metadata,
    },
    destination
  );
}

export const CHAMBER_DISPLAY_LABELS: Record<DestinationChamber, string> = {
  studio: 'Studio',
  wardrobe: 'Wardrobe',
  the_edit: 'The Edit',
  darkroom: 'Darkroom',
  scry: 'Scry',
  signature: 'Signature',
  proscenium: 'Proscenium',
  pocket: 'Pocket',
  the_loom: 'The Loom',
};

/**
 * Converts a Pocket or Open Desk relationship into a UniversalReference
 * eligible for Studio's Universal Reference Compiler and Context Receipt.
 * Enforces privacy: private/unauthorized objects always receive publicationPermission: false.
 */
export function destinationRecordToUniversalReference(
  record: DestinationRelationRecord,
  options?: {
    intent?: MaterialReferenceIntent;
    fidelity?: MaterialReferenceFidelity;
  }
): UniversalReference {
  const defaultIntent: MaterialReferenceIntent =
    record.sourceType === 'wardrobe_item'
      ? 'material'
      : record.sourceType === 'darkroom_treatment'
      ? 'styling'
      : record.sourceType === 'scry_finding'
      ? 'research'
      : record.sourceType === 'signature_dimension'
      ? 'thesis'
      : record.sourceType === 'edit'
      ? 'composition'
      : record.imageUrl
      ? 'styling'
      : 'narrative';

  const cleanAlias =
    '@' +
    record.title
      .split(/[^a-zA-Z0-9]+/)
      .filter(Boolean)
      .slice(0, 3)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join('') || '@Reference';

  return {
    referenceId: `cref_dest_${sanitizeKeyPart(record.canonicalObjectId)}`,
    sourceType: record.sourceType,
    sourceId: record.canonicalObjectId,
    sourceVersion: record.sourceVersion || 1,
    displayLabel: record.title,
    aliasToken: cleanAlias,
    intent: options?.intent || defaultIntent,
    fidelity: options?.fidelity || 'interpretive',
    authorizedFields: record.imageUrl
      ? ['metadata', 'images', 'directives']
      : ['metadata', 'directives'],
    publicationPermission:
      record.visibility === 'public' && Boolean(record.publicationAuthorized),
  };
}

/**
 * Converts a Pocket or Open Desk relationship into a Studio ReferenceBinding
 * preserving canonical ID, preview image, and non-duplicative provenance.
 */
export function destinationRecordToReferenceBinding(
  record: DestinationRelationRecord,
  options?: {
    roles?: ReferenceRole[];
    influenceStrength?: number;
    userInstruction?: string;
  }
): ReferenceBinding {
  const mappedSourceType: ReferenceBinding['sourceType'] =
    record.sourceType === 'darkroom_treatment' ? 'treatment' : 'specimen';

  return {
    id: `ref_dest_${sanitizeKeyPart(record.canonicalObjectId)}`,
    sourceObjectId: record.canonicalObjectId,
    sourceType: mappedSourceType,
    objectName: record.title,
    previewUrl: record.imageUrl,
    roles:
      options?.roles ||
      (record.imageUrl ? ['aesthetic', 'citation'] : ['narrative', 'citation']),
    scope: 'zine',
    influenceStrength: options?.influenceStrength ?? 80,
    userInstruction:
      options?.userInstruction ||
      (record.editionTitle
        ? `Canonical ${CHAMBER_DISPLAY_LABELS[record.sourceChamber]} reference from "${record.editionTitle}"${
            record.plateNumber !== undefined ? ` (Plate ${record.plateNumber})` : ''
          }.`
        : `Canonical ${CHAMBER_DISPLAY_LABELS[record.sourceChamber]} reference (${record.canonicalObjectId} v${record.sourceVersion}).`),
  };
}

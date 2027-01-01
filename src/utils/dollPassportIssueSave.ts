import type {
  DollRecord,
  ProcessedAssetProvenance,
  ZineMetadata,
  ZinePage,
} from '../types';
import { createForkedZineDraft } from './continuumBridge';
import { fetchCompleteIssues, saveCompleteIssue } from '../services/workspaceRecords';

export type DollPassportPlateKind = 'cover' | 'screenwrite' | 'carousel' | 'plate';

export interface DollPassportPlateDescriptor {
  plateKey: string;
  plateKind?: DollPassportPlateKind;
  plateIndex?: number;
  plateCode?: string;
  headline: string;
  baseImageUrl: string;
}

const FORK_MAP_STORAGE_PREFIX = 'mimi_passport_fork_map_v1_';
export const PENDING_OPEN_ZINE_ID_KEY = 'mimi_pending_open_zine_id';
export const OPEN_ZINE_EDITOR_EVENT = 'mimi:open-zine-editor';

function readForkMap(uid: string): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${FORK_MAP_STORAGE_PREFIX}${uid || 'guest'}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function getPassportForkIssueId(uid: string, sourceZineId: string): string | null {
  const map = readForkMap(uid);
  const id = map[sourceZineId];
  return typeof id === 'string' && id.trim() ? id.trim() : null;
}

export function setPassportForkIssueId(
  uid: string,
  sourceZineId: string,
  forkedIssueId: string
): void {
  if (typeof window === 'undefined' || !sourceZineId || !forkedIssueId) return;
  try {
    const map = readForkMap(uid);
    map[sourceZineId] = forkedIssueId;
    window.localStorage.setItem(
      `${FORK_MAP_STORAGE_PREFIX}${uid || 'guest'}`,
      JSON.stringify(map)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function resolvePassportPlateKind(
  target: Pick<DollPassportPlateDescriptor, 'plateKind' | 'plateCode' | 'plateKey'>
): DollPassportPlateKind {
  if (target.plateKind) return target.plateKind;
  const code = String(target.plateCode || '').toUpperCase();
  const key = String(target.plateKey || '').toLowerCase();
  if (code === 'COVER' || key.endsWith('-cover')) return 'cover';
  if (code === 'SCREENWRITE' || key.endsWith('-screenwrite')) return 'screenwrite';
  if (code.startsWith('CAROUSEL') || key.includes('-carousel-')) return 'carousel';
  return 'plate';
}

export function resolvePassportPlateIndex(
  target: Pick<DollPassportPlateDescriptor, 'plateIndex' | 'plateKey' | 'plateCode'>
): number | null {
  if (typeof target.plateIndex === 'number' && Number.isInteger(target.plateIndex) && target.plateIndex >= 0) {
    return target.plateIndex;
  }
  const match = String(target.plateKey || '').match(/-(?:plate|carousel)-(\d+)$/i);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isInteger(parsed) && parsed >= 0) return parsed;
  }
  return null;
}

function buildPassportProvenanceRecord(params: {
  originalAssetRef: string;
  outputAssetRef: string;
  headline: string;
  doll?: DollRecord | null;
}): ProcessedAssetProvenance {
  const now = Date.now();
  const dollLabel = params.doll?.name?.trim() || 'Doll Passport';
  return {
    id: `prov_passport_${now}_${Math.random().toString(36).slice(2, 7)}`,
    originalAssetRef: params.originalAssetRef || 'omni-loop-plate',
    outputAssetRef: params.outputAssetRef,
    treatmentId: 'doll_passport_redepiction',
    treatmentTitle: `Doll Passport · ${dollLabel} (${params.headline})`.slice(0, 120),
    treatmentVersion: 1,
    resolvedSpec: `Redepicted under user likeness via Doll Passport (${dollLabel}).`,
    model: 'gemini-image',
    executionMode: 'art_direction',
    status: 'completed',
    approvalState: 'approved',
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Purely applies a Doll Passport redepicted image into the matching slot of a ZineMetadata copy
 * (cover, screenwrite, carousel, or act/spread plate) and records provenance.
 */
export function applyDollPassportPlateToZine(
  zine: ZineMetadata,
  target: DollPassportPlateDescriptor,
  imageUrl: string,
  options?: { doll?: DollRecord | null }
): ZineMetadata {
  const cleanUrl = String(imageUrl || '').trim();
  if (!cleanUrl) return zine;

  const kind = resolvePassportPlateKind(target);
  const idx = resolvePassportPlateIndex(target);
  const provRecord = buildPassportProvenanceRecord({
    originalAssetRef: target.baseImageUrl,
    outputAssetRef: cleanUrl,
    headline: target.headline,
    doll: options?.doll,
  });
  const nextProvenance = [provRecord, ...(zine.content?.assetProvenance || [])].slice(0, 40);

  if (kind === 'cover') {
    return {
      ...zine,
      coverImageUrl: cleanUrl,
      content: {
        ...zine.content,
        coverMediaUrl: cleanUrl,
        assetProvenance: nextProvenance,
        ...(zine.content.editorialDocument
          ? {
              editorialDocument: {
                ...zine.content.editorialDocument,
                cover: {
                  ...zine.content.editorialDocument.cover,
                  sourceAssetUrl: cleanUrl,
                  isUserSelectedFacade: true,
                },
              },
            }
          : {}),
      },
    };
  }

  if (kind === 'screenwrite') {
    const existingSw = zine.content?.screenwritePlate;
    return {
      ...zine,
      content: {
        ...zine.content,
        assetProvenance: nextProvenance,
        screenwritePlate: existingSw
          ? { ...existingSw, imageUrl: cleanUrl }
          : {
              id: `sw_${Date.now()}`,
              sceneHeading: target.headline || 'INT. OMNI LOOP',
              setting: '',
              action: '',
              sensoryAtmosphere: '',
              dialogue: [],
              visualPrompt: '',
              imageUrl: cleanUrl,
            },
      },
    };
  }

  if (kind === 'carousel' && idx !== null) {
    const docPlates = zine.content?.editorialDocument?.plates;
    if (Array.isArray(docPlates) && idx < docPlates.length) {
      const nextDocPlates = docPlates.map((pl, i) =>
        i === idx ? ({ ...pl, imageUrl: cleanUrl, mediaUrl: cleanUrl } as typeof pl) : pl
      );
      return {
        ...zine,
        content: {
          ...zine.content,
          assetProvenance: nextProvenance,
          editorialDocument: {
            ...zine.content.editorialDocument!,
            plates: nextDocPlates,
          },
        },
      };
    }

    const nextPages = [...(zine.content?.pages || [])];
    if (nextPages[idx]) {
      nextPages[idx] = {
        ...nextPages[idx],
        originalMediaUrl: cleanUrl,
        imageUrl: cleanUrl,
      } as ZinePage;
    }
    return {
      ...zine,
      content: {
        ...zine.content,
        pages: nextPages,
        assetProvenance: nextProvenance,
      },
    };
  }

  // Standard act / spread / scroll / lightbox plate
  if (idx !== null) {
    const nextPages = [...(zine.content?.pages || [])];
    if (nextPages[idx]) {
      nextPages[idx] = {
        ...nextPages[idx],
        originalMediaUrl: cleanUrl,
        imageUrl: cleanUrl,
      } as ZinePage;
    }
    const nextEditorialPlates = Array.isArray(zine.content?.editorialDocument?.plates)
      ? zine.content.editorialDocument!.plates.map((pl, i) =>
          i === idx ? ({ ...pl, imageUrl: cleanUrl, mediaUrl: cleanUrl } as typeof pl) : pl
        )
      : undefined;
    return {
      ...zine,
      content: {
        ...zine.content,
        pages: nextPages,
        assetProvenance: nextProvenance,
        ...(zine.content.editorialDocument && nextEditorialPlates
          ? {
              editorialDocument: {
                ...zine.content.editorialDocument,
                plates: nextEditorialPlates,
              },
            }
          : {}),
      },
    };
  }

  return zine;
}

/**
 * Applies any existing private Doll Passport overrides for the same Omni Loop edition
 * onto a newly forked personal issue so none of the user's prior casts are left behind.
 */
export function applyAllPassportOverridesToZine(
  zine: ZineMetadata,
  overrides: Record<string, string> | undefined,
  sourcePrefix: string
): ZineMetadata {
  if (!overrides || !sourcePrefix) return zine;
  let updated = zine;
  for (const [key, url] of Object.entries(overrides)) {
    if (!url || typeof url !== 'string' || !key.startsWith(`${sourcePrefix}-`)) continue;
    const suffix = key.slice(sourcePrefix.length + 1);
    if (suffix === 'cover') {
      updated = applyDollPassportPlateToZine(updated, {
        plateKey: key,
        plateKind: 'cover',
        headline: `${zine.title} · Cover Plate`,
        baseImageUrl: zine.coverImageUrl || '',
      }, url);
    } else if (suffix === 'screenwrite') {
      updated = applyDollPassportPlateToZine(updated, {
        plateKey: key,
        plateKind: 'screenwrite',
        headline: `Screenwrite · ${zine.content?.screenwritePlate?.sceneHeading || zine.title}`,
        baseImageUrl: zine.content?.screenwritePlate?.imageUrl || '',
      }, url);
    } else if (/^carousel-\d+$/.test(suffix)) {
      const idx = Number(suffix.slice('carousel-'.length));
      if (Number.isInteger(idx) && idx >= 0) {
        updated = applyDollPassportPlateToZine(updated, {
          plateKey: key,
          plateKind: 'carousel',
          plateIndex: idx,
          headline: `Carousel ${idx + 1}`,
          baseImageUrl: '',
        }, url);
      }
    } else if (/^plate-\d+$/.test(suffix)) {
      const idx = Number(suffix.slice('plate-'.length));
      if (Number.isInteger(idx) && idx >= 0) {
        const page = updated.content?.pages?.[idx];
        updated = applyDollPassportPlateToZine(updated, {
          plateKey: key,
          plateKind: 'plate',
          plateIndex: idx,
          headline: page?.headline || `Plate ${idx + 1}`,
          baseImageUrl: page?.originalMediaUrl || '',
        }, url);
      }
    }
  }
  return updated;
}

export interface SaveDollPassportPlateResult {
  issue: ZineMetadata;
  createdFork: boolean;
  message: string;
}

/**
 * Persists a redone Doll Passport plate directly into the user's owned issue—or, when viewing
 * a house/other author's Omni Loop zine, creates (or updates) the user's personal attributed
 * forked issue so every redone plate can be edited and republished under their own likeness.
 */
export async function saveDollPassportPlateToPersonalIssue(params: {
  uid: string;
  userHandle?: string;
  sourceZine: ZineMetadata;
  target: DollPassportPlateDescriptor;
  imageUrl: string;
  doll?: DollRecord | null;
  allOverrides?: Record<string, string>;
}): Promise<SaveDollPassportPlateResult> {
  const { uid, userHandle, sourceZine, target, imageUrl, doll, allOverrides } = params;
  const effectiveUid = uid || 'ghost_user';
  const cleanHandle = (userHandle || 'curator').replace(/^@+/, '').trim() || 'curator';

  // Case 1: User already owns this issue — save plate directly in place.
  if (sourceZine.userId === effectiveUid) {
    const updated = applyDollPassportPlateToZine(sourceZine, target, imageUrl, { doll });
    const saved = await saveCompleteIssue(updated);
    return {
      issue: saved,
      createdFork: false,
      message: 'Saved plate to this issue. You can keep editing or republish it anytime.',
    };
  }

  // Case 2: Source is an Omni Loop house edition or another author's zine — reuse existing personal fork or create one.
  const mappedForkId = getPassportForkIssueId(effectiveUid, sourceZine.id);
  let existingFork: ZineMetadata | undefined;
  try {
    const userIssues = await fetchCompleteIssues(effectiveUid);
    if (mappedForkId) {
      existingFork = userIssues.find((z) => z.id === mappedForkId && z.userId === effectiveUid);
    }
    if (!existingFork) {
      existingFork = userIssues.find(
        (z) =>
          z.userId === effectiveUid &&
          (z.parentZineId === sourceZine.id ||
            z.continuumBridge?.parentZineId === sourceZine.id) &&
          typeof z.branchLabel === 'string' &&
          /doll passport/i.test(z.branchLabel)
      );
    }
  } catch {
    existingFork = undefined;
  }

  if (existingFork) {
    const updatedFork = applyDollPassportPlateToZine(existingFork, target, imageUrl, { doll });
    const saved = await saveCompleteIssue(updatedFork);
    setPassportForkIssueId(effectiveUid, sourceZine.id, saved.id);
    return {
      issue: saved,
      createdFork: false,
      message: `Saved plate to your personal issue "${saved.title}".`,
    };
  }

  const dollName = doll?.name?.trim();
  const baseTitle = (sourceZine.title || 'Omni Loop Edition').trim();
  const forkTitle = dollName
    ? `${baseTitle} (${dollName} Edition)`
    : `${baseTitle} (My Likeness)`;

  let forkDraft = createForkedZineDraft(sourceZine, {
    uid: effectiveUid,
    userHandle: cleanHandle,
    title: forkTitle,
    bridgeNote: dollName
      ? `Redepicted with ${dollName} Doll Passport under @${cleanHandle}.`
      : `Redepicted with personal Doll Passport under @${cleanHandle}.`,
  });
  forkDraft = {
    ...forkDraft,
    branchLabel: `Doll Passport Edition · ${baseTitle}`,
  };

  // Bake in any other Doll Passport casts already made for this source edition.
  const sourcePrefix = sourceZine.slug || sourceZine.id || 'omni';
  forkDraft = applyAllPassportOverridesToZine(forkDraft, allOverrides, sourcePrefix);
  // Ensure the active target plate uses the exact image passed in plus full provenance metadata.
  forkDraft = applyDollPassportPlateToZine(forkDraft, target, imageUrl, { doll });

  const saved = await saveCompleteIssue(forkDraft);
  setPassportForkIssueId(effectiveUid, sourceZine.id, saved.id);

  return {
    issue: saved,
    createdFork: true,
    message: `Created your editable issue "${saved.title}" with this plate under your likeness.`,
  };
}

/**
 * Stages a saved or forked issue to open immediately inside Studio for editing & republishing.
 */
export function stageOpenIssueInStudio(issue: ZineMetadata): void {
  if (typeof window === 'undefined' || !issue?.id) return;
  try {
    window.sessionStorage.setItem(PENDING_OPEN_ZINE_ID_KEY, issue.id);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(
    new CustomEvent(OPEN_ZINE_EDITOR_EVENT, {
      detail: { zine: issue },
    })
  );
}

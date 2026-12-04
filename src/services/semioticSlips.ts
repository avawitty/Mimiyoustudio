import type {
  SavedSemioticSlip,
  SavedSemioticSlipColor,
  SemioticTouchpointsPlate,
} from '../types';
import { saveWorkspaceRecord, workspaceRecords } from './workspaceRecords';

const LOCAL_SLIPS_KEY = 'mimi_saved_semiotic_slips_v1';

const scopedKey = (uid: string) => `${LOCAL_SLIPS_KEY}_${uid || 'ghost_user'}`;

const emitSlipsChanged = (uid: string, slips: SavedSemioticSlip[]) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mimi:semiotic-slips-changed', {
        detail: { uid, slips },
      })
    );
  }
};

export const normalizeSlipKey = (
  color: SavedSemioticSlipColor,
  title: string,
  zineId?: string
): string => {
  const cleanTitle = String(title || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return `${color}::${cleanTitle}::${(zineId || '').trim().toLowerCase()}`;
};

export function getLocalSemioticSlips(uid: string = 'ghost_user'): SavedSemioticSlip[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(scopedKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s): s is SavedSemioticSlip => Boolean(s && typeof s.id === 'string' && s.title))
      .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  } catch {
    return [];
  }
}

export function saveLocalSemioticSlips(
  slips: SavedSemioticSlip[],
  uid: string = 'ghost_user'
): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(scopedKey(uid), JSON.stringify(slips));
    }
  } catch {
    // Fallback: trim inline data URIs if storage is tight
    try {
      if (typeof localStorage !== 'undefined') {
        const compacted = slips.map((s) => ({
          ...s,
          imageUrl:
            s.imageUrl && s.imageUrl.startsWith('data:') && s.imageUrl.length > 48_000
              ? undefined
              : s.imageUrl,
        }));
        localStorage.setItem(scopedKey(uid), JSON.stringify(compacted));
      }
    } catch {
      // Non-fatal
    }
  }
  emitSlipsChanged(uid, slips);
}

export async function fetchCompleteSemioticSlips(
  uid: string = 'ghost_user'
): Promise<SavedSemioticSlip[]> {
  const local = getLocalSemioticSlips(uid);
  let records: SavedSemioticSlip[];
  try {
    records = await workspaceRecords.list<SavedSemioticSlip>(uid, 'semioticSlips', local);
  } catch {
    records = local;
  }
  const byId = new Map<string, SavedSemioticSlip>();
  for (const item of local) {
    if (item?.id) byId.set(item.id, item);
  }
  for (const item of records) {
    if (!item?.id) continue;
    const prev = byId.get(item.id);
    if (!prev || (item.updatedAt || item.savedAt || 0) >= (prev.updatedAt || prev.savedAt || 0)) {
      byId.set(item.id, item);
    }
  }
  const merged = Array.from(byId.values()).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  saveLocalSemioticSlips(merged, uid);
  return merged;
}

export function buildSlipFromTouchpointPlate(
  plate: SemioticTouchpointsPlate,
  slipColor: SavedSemioticSlipColor,
  context: {
    uid: string;
    zineId?: string;
    zineTitle?: string;
    personalNote?: string;
  }
): SavedSemioticSlip {
  const now = Date.now();
  const id = `slip_${slipColor}_${now}_${Math.random().toString(36).slice(2, 7)}`;

  if (slipColor === 'yellow') {
    const obj = plate.object;
    const url =
      (obj as any).shoppableUrl || (obj as any).sourceUrl || obj.sourceUri || undefined;
    return {
      id,
      userId: context.uid,
      slipColor: 'yellow',
      status: 'saved',
      title: (obj.title || 'Untitled Material Object').trim(),
      subtitle: 'Object of Interest · The Edit / Wardrobe',
      body: (obj.description || obj.provenanceOrPrice || obj.title || '').trim(),
      provenanceOrContext: obj.provenanceOrPrice?.trim() || undefined,
      sourceUrl: url,
      sourceLabel: obj.sourceLabel || undefined,
      imageUrl: obj.imageUrl || undefined,
      zineId: context.zineId || plate.zineId,
      zineTitle: context.zineTitle || plate.subtitle,
      personalNote: context.personalNote?.trim() || undefined,
      tags: ['yellow-slip', 'object'],
      savedAt: now,
      updatedAt: now,
    };
  }

  if (slipColor === 'pink') {
    const lex = plate.lexicon;
    return {
      id,
      userId: context.uid,
      slipColor: 'pink',
      status: 'saved',
      title: (lex.term || 'Untitled Lexicon Term').trim(),
      subtitle: [lex.partOfSpeech, lex.etymologyOrCadence].filter(Boolean).join(' · ') || 'Lexicon Addition',
      body: (lex.definition || lex.contextualUsage || '').trim(),
      provenanceOrContext: lex.contextualUsage?.trim() || undefined,
      sourceUrl: lex.sourceUri || undefined,
      sourceLabel: lex.sourceLabel || undefined,
      zineId: context.zineId || plate.zineId,
      zineTitle: context.zineTitle || plate.subtitle,
      personalNote: context.personalNote?.trim() || undefined,
      tags: ['pink-slip', 'lexicon'],
      savedAt: now,
      updatedAt: now,
    };
  }

  // White slip — Relative Inquiry / Concept to Learn
  const inq = plate.inquiry;
  return {
    id,
    userId: context.uid,
    slipColor: 'white',
    status: 'saved',
    title: (inq.fieldOrTopic || 'Relative Inquiry').trim(),
    subtitle: 'Concept to Learn · Scry & Sources',
    body: (inq.guidingQuestion || inq.suggestedScryQuery || '').trim(),
    provenanceOrContext: inq.suggestedScryQuery?.trim() || undefined,
    sourceUrl: inq.sourceUri || undefined,
    sourceLabel: inq.sourceLabel || undefined,
    suggestedScryQuery: inq.suggestedScryQuery || undefined,
    zineId: context.zineId || plate.zineId,
    zineTitle: context.zineTitle || plate.subtitle,
    personalNote: context.personalNote?.trim() || undefined,
    tags: ['white-slip', 'inquiry'],
    savedAt: now,
    updatedAt: now,
  };
}

export function upsertSlipInList(
  existing: SavedSemioticSlip[],
  candidate: SavedSemioticSlip
): { slip: SavedSemioticSlip; list: SavedSemioticSlip[]; alreadyExisted: boolean } {
  const key = normalizeSlipKey(candidate.slipColor, candidate.title, candidate.zineId);
  const match = existing.find(
    (s) =>
      s.id === candidate.id ||
      normalizeSlipKey(s.slipColor, s.title, s.zineId) === key
  );
  if (match) {
    const merged: SavedSemioticSlip = {
      ...match,
      ...candidate,
      id: match.id,
      savedAt: match.savedAt || candidate.savedAt,
      updatedAt: Date.now(),
      status: match.status === 'archived' ? 'saved' : match.status,
      personalNote: candidate.personalNote ?? match.personalNote,
    };
    const nextList = [merged, ...existing.filter((s) => s.id !== merged.id)];
    return { slip: merged, list: nextList, alreadyExisted: true };
  }
  const nextList = [candidate, ...existing];
  return { slip: candidate, list: nextList, alreadyExisted: false };
}

export async function saveSemioticSlip(
  uid: string,
  candidate: SavedSemioticSlip
): Promise<{ slip: SavedSemioticSlip; list: SavedSemioticSlip[]; alreadyExisted: boolean }> {
  const existing = getLocalSemioticSlips(uid);
  const { slip, list, alreadyExisted } = upsertSlipInList(existing, {
    ...candidate,
    userId: uid,
  });
  saveLocalSemioticSlips(list, uid);
  try {
    const persisted = await saveWorkspaceRecord(uid, 'semioticSlips', slip);
    const updatedList = [persisted, ...list.filter((s) => s.id !== persisted.id)];
    saveLocalSemioticSlips(updatedList, uid);
    return { slip: persisted, list: updatedList, alreadyExisted };
  } catch {
    return { slip, list, alreadyExisted };
  }
}

export async function updateSemioticSlip(
  uid: string,
  slipId: string,
  patch: Partial<SavedSemioticSlip>
): Promise<SavedSemioticSlip[]> {
  const existing = getLocalSemioticSlips(uid);
  const target = existing.find((s) => s.id === slipId);
  if (!target) return existing;
  const updatedSlip: SavedSemioticSlip = {
    ...target,
    ...patch,
    id: target.id,
    userId: uid,
    updatedAt: Date.now(),
  };
  const nextList = existing.map((s) => (s.id === slipId ? updatedSlip : s));
  saveLocalSemioticSlips(nextList, uid);
  try {
    await saveWorkspaceRecord(uid, 'semioticSlips', updatedSlip);
  } catch {
    // Retained locally and queued for retry
  }
  return nextList;
}

export async function deleteSemioticSlip(
  uid: string,
  slipId: string
): Promise<SavedSemioticSlip[]> {
  const existing = getLocalSemioticSlips(uid);
  const nextList = existing.filter((s) => s.id !== slipId);
  saveLocalSemioticSlips(nextList, uid);
  try {
    await workspaceRecords.remove(uid, 'semioticSlips', slipId);
  } catch {
    // Removed locally
  }
  return nextList;
}

export function findSavedSlipForTouchpoint(
  slips: SavedSemioticSlip[],
  slipColor: SavedSemioticSlipColor,
  title: string,
  zineId?: string
): SavedSemioticSlip | undefined {
  const key = normalizeSlipKey(slipColor, title, zineId);
  const exact = slips.find(
    (s) =>
      s.status !== 'archived' &&
      normalizeSlipKey(s.slipColor, s.title, s.zineId) === key
  );
  if (exact) return exact;
  // Also match by color + normalized title if saved without zineId
  const loose = normalizeSlipKey(slipColor, title, '');
  return slips.find(
    (s) =>
      s.status !== 'archived' &&
      normalizeSlipKey(s.slipColor, s.title, '') === loose
  );
}

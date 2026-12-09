import { PlatePromptVersion } from '../types';

const STORAGE_PREFIX = 'mimi_plate_prompt_history_v1::';
export const MAX_PLATE_PROMPT_VERSIONS = 20;

export interface PlatePromptSnapshotInput {
  prompt: string;
  headline?: string;
  subhead?: string;
  bodyCopy?: string;
  label?: string;
  source?: PlatePromptVersion['source'];
  now?: number;
}

const normalizeText = (value?: string): string => (value || '').trim();

const snapshotsMatch = (
  a: Pick<PlatePromptVersion, 'prompt' | 'headline' | 'subhead' | 'bodyCopy'>,
  b: Pick<PlatePromptVersion, 'prompt' | 'headline' | 'subhead' | 'bodyCopy'>
): boolean => {
  return (
    normalizeText(a.prompt) === normalizeText(b.prompt) &&
    normalizeText(a.headline) === normalizeText(b.headline) &&
    normalizeText(a.subhead) === normalizeText(b.subhead) &&
    normalizeText(a.bodyCopy) === normalizeText(b.bodyCopy)
  );
};

export const buildPlatePromptStorageKey = (
  zineId: string | undefined,
  plateKey: string | number | undefined
): string => {
  const safeZine = (zineId || 'active_zine').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safePlate = String(plateKey ?? 'cover').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${STORAGE_PREFIX}${safeZine}::${safePlate}`;
};

export const seedInitialPromptHistory = (
  existing: PlatePromptVersion[] | undefined,
  initial: PlatePromptSnapshotInput
): PlatePromptVersion[] => {
  const cleanExisting = Array.isArray(existing)
    ? existing.filter((v) => v && typeof v.prompt === 'string' && v.prompt.trim().length > 0)
    : [];

  if (cleanExisting.length > 0) {
    return cleanExisting.slice(0, MAX_PLATE_PROMPT_VERSIONS);
  }

  const trimmedPrompt = normalizeText(initial.prompt);
  if (!trimmedPrompt) return [];

  const now = initial.now ?? Date.now();
  return [
    {
      id: `pv_init_${now}`,
      prompt: trimmedPrompt,
      headline: normalizeText(initial.headline) || undefined,
      subhead: normalizeText(initial.subhead) || undefined,
      bodyCopy: normalizeText(initial.bodyCopy) || undefined,
      label: initial.label || 'Initial prompt',
      source: initial.source || 'initial',
      createdAt: now,
    },
  ];
};

export const recordPromptVersion = (
  history: PlatePromptVersion[],
  entry: PlatePromptSnapshotInput
): PlatePromptVersion[] => {
  const trimmedPrompt = normalizeText(entry.prompt);
  if (!trimmedPrompt) return history;

  const normalizedEntry = {
    prompt: trimmedPrompt,
    headline: normalizeText(entry.headline) || undefined,
    subhead: normalizeText(entry.subhead) || undefined,
    bodyCopy: normalizeText(entry.bodyCopy) || undefined,
  };

  if (history.length > 0 && snapshotsMatch(history[0], normalizedEntry)) {
    return history;
  }

  const now = entry.now ?? Date.now();
  const nextVersion: PlatePromptVersion = {
    id: `pv_${now}_${Math.random().toString(36).slice(2, 6)}`,
    ...normalizedEntry,
    label: entry.label,
    source: entry.source || 'tailor_popover',
    createdAt: now,
  };

  return [nextVersion, ...history].slice(0, MAX_PLATE_PROMPT_VERSIONS);
};

export const mergePromptHistories = (
  primary: PlatePromptVersion[] | undefined,
  secondary: PlatePromptVersion[] | undefined
): PlatePromptVersion[] => {
  const combined = [...(primary || []), ...(secondary || [])].filter(
    (v) => v && typeof v.prompt === 'string' && v.prompt.trim().length > 0
  );

  // Sort newest first
  combined.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const deduped: PlatePromptVersion[] = [];
  const seenIds = new Set<string>();
  for (const item of combined) {
    if (seenIds.has(item.id)) continue;
    if (deduped.length > 0 && snapshotsMatch(deduped[deduped.length - 1], item)) {
      continue;
    }
    seenIds.add(item.id);
    deduped.push(item);
    if (deduped.length >= MAX_PLATE_PROMPT_VERSIONS) break;
  }
  return deduped;
};

export const loadPlatePromptHistory = (
  storageKey: string,
  documentHistory?: PlatePromptVersion[],
  fallbackInitial?: PlatePromptSnapshotInput
): PlatePromptVersion[] => {
  let localHistory: PlatePromptVersion[] = [];
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          localHistory = parsed;
        }
      }
    } catch {
      localHistory = [];
    }
  }

  const merged = mergePromptHistories(documentHistory, localHistory);
  if (merged.length > 0) return merged;
  if (fallbackInitial) {
    return seedInitialPromptHistory([], fallbackInitial);
  }
  return [];
};

export const savePlatePromptHistory = (
  storageKey: string,
  versions: PlatePromptVersion[]
): void => {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify(versions.slice(0, MAX_PLATE_PROMPT_VERSIONS))
    );
  } catch {
    // Ignore quota errors gracefully
  }
};

export const formatPromptVersionSource = (source: PlatePromptVersion['source']): string => {
  switch (source) {
    case 'initial':
      return 'Initial';
    case 'render':
      return 'Rendered';
    case 'plate_studio':
      return 'Plate Studio';
    case 'rollback':
      return 'Rolled back';
    case 'tailor_popover':
    default:
      return 'Tailor Draft';
  }
};

export const formatPromptVersionTime = (timestamp: number, now = Date.now()): string => {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  try {
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Earlier';
  }
};

import {
  EDITORIAL_LAYOUT_PRESETS,
  EditorialPresentation,
  ZINE_EDITORIAL_FONT_FACE_BY_ID,
  ZineEditorialFontFaceId,
  ZineFontPairingId,
  normalizeEditorialFontFaceId,
  normalizeEditorialPresentation,
  normalizeFontPairing,
  resolveEditorialPresentationTokens,
} from './editorialPresentation';

export interface CustomEditorialPreset {
  id: string;
  name: string;
  displayFaceId: ZineEditorialFontFaceId;
  bodyFaceId: ZineEditorialFontFaceId;
  metaFaceId: ZineEditorialFontFaceId;
  basePairingId?: ZineFontPairingId;
  presentation: EditorialPresentation;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export const CUSTOM_EDITORIAL_PRESETS_STORAGE_KEY = 'mimi_custom_editorial_presets_v1';
export const MIMI_CUSTOM_EDITORIAL_PRESETS_UPDATED_EVENT =
  'mimi:custom-editorial-presets-updated';
export const MAX_CUSTOM_EDITORIAL_PRESETS = 24;

function getStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore storage access errors
  }
  return null;
}

function dispatchPresetsUpdated(presets: CustomEditorialPreset[]): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent(MIMI_CUSTOM_EDITORIAL_PRESETS_UPDATED_EVENT, {
          detail: { presets },
        })
      );
    }
  } catch {
    // ignore browser event dispatch errors in headless tests
  }
}

export function sortCustomEditorialPresets(
  presets: CustomEditorialPreset[]
): CustomEditorialPreset[] {
  return [...presets].sort((a, b) => {
    if (a.isFavorite !== b.isFavorite) {
      return a.isFavorite ? -1 : 1;
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function normalizeCustomEditorialPreset(
  raw: unknown
): CustomEditorialPreset | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
  const name =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim().slice(0, 64)
      : '';
  if (!id || !name) return null;

  const normalizedPresentation = normalizeEditorialPresentation(
    obj.presentation as Partial<EditorialPresentation> | undefined
  );
  const tokens = resolveEditorialPresentationTokens(normalizedPresentation);
  const displayFaceId =
    normalizeEditorialFontFaceId(obj.displayFaceId) || tokens.fonts.displayFaceId;
  const bodyFaceId =
    normalizeEditorialFontFaceId(obj.bodyFaceId) || tokens.fonts.bodyFaceId;
  const metaFaceId =
    normalizeEditorialFontFaceId(obj.metaFaceId) || tokens.fonts.metaFaceId;
  const basePairingId = normalizeFontPairing(
    obj.basePairingId ?? normalizedPresentation.fontPairing
  );

  const nowIso = new Date().toISOString();
  const createdAt =
    typeof obj.createdAt === 'string' && obj.createdAt ? obj.createdAt : nowIso;
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt ? obj.updatedAt : createdAt;

  const hydratedPresentation = normalizeEditorialPresentation({
    ...normalizedPresentation,
    customFontPairing: {
      displayFaceId,
      bodyFaceId,
      metaFaceId,
      presetId: id,
      presetName: name,
    },
  });

  return {
    id,
    name,
    displayFaceId,
    bodyFaceId,
    metaFaceId,
    ...(basePairingId ? { basePairingId } : {}),
    presentation: hydratedPresentation,
    isFavorite: Boolean(obj.isFavorite),
    createdAt,
    updatedAt,
  };
}

export function loadCustomEditorialPresets(
  storage?: Storage | null
): CustomEditorialPreset[] {
  const store = getStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(CUSTOM_EDITORIAL_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const normalized: CustomEditorialPreset[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      const valid = normalizeCustomEditorialPreset(item);
      if (valid && !seen.has(valid.id)) {
        seen.add(valid.id);
        normalized.push(valid);
      }
    }
    return sortCustomEditorialPresets(normalized).slice(0, MAX_CUSTOM_EDITORIAL_PRESETS);
  } catch {
    return [];
  }
}

function writeCustomEditorialPresets(
  presets: CustomEditorialPreset[],
  storage?: Storage | null
): CustomEditorialPreset[] {
  const sorted = sortCustomEditorialPresets(presets).slice(
    0,
    MAX_CUSTOM_EDITORIAL_PRESETS
  );
  const store = getStorage(storage);
  if (store) {
    try {
      store.setItem(CUSTOM_EDITORIAL_PRESETS_STORAGE_KEY, JSON.stringify(sorted));
    } catch {
      // ignore storage quota errors
    }
  }
  dispatchPresetsUpdated(sorted);
  return sorted;
}

export function suggestCustomPresetName(
  presentation?: Partial<EditorialPresentation> | null
): string {
  const tokens = resolveEditorialPresentationTokens(presentation);
  const displayFace = ZINE_EDITORIAL_FONT_FACE_BY_ID[tokens.fonts.displayFaceId];
  const bodyFace = ZINE_EDITORIAL_FONT_FACE_BY_ID[tokens.fonts.bodyFaceId];
  const layoutName = EDITORIAL_LAYOUT_PRESETS[tokens.presentation.preset].name.split(' ')[0];
  if (displayFace.id === bodyFace.id) {
    return `${displayFace.shortName} · ${layoutName}`;
  }
  return `${displayFace.shortName} + ${bodyFace.shortName}`;
}

export function saveCustomEditorialPreset(
  input: {
    name: string;
    presentation: EditorialPresentation;
    id?: string;
    isFavorite?: boolean;
  },
  storage?: Storage | null
): { preset: CustomEditorialPreset; presets: CustomEditorialPreset[] } {
  const trimmedName =
    input.name.trim().slice(0, 64) || suggestCustomPresetName(input.presentation);
  const existing = loadCustomEditorialPresets(storage);
  const nowIso = new Date().toISOString();
  const normalizedPresentation = normalizeEditorialPresentation(input.presentation);
  const tokens = resolveEditorialPresentationTokens(normalizedPresentation);

  const existingById = input.id
    ? existing.find((item) => item.id === input.id)
    : existing.find(
        (item) => item.name.toLowerCase() === trimmedName.toLowerCase()
      );

  const id =
    existingById?.id ||
    input.id ||
    `preset_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const preset: CustomEditorialPreset = {
    id,
    name: trimmedName,
    displayFaceId: tokens.fonts.displayFaceId,
    bodyFaceId: tokens.fonts.bodyFaceId,
    metaFaceId: tokens.fonts.metaFaceId,
    ...(normalizedPresentation.fontPairing
      ? { basePairingId: normalizedPresentation.fontPairing }
      : {}),
    presentation: normalizeEditorialPresentation({
      ...normalizedPresentation,
      customFontPairing: {
        displayFaceId: tokens.fonts.displayFaceId,
        bodyFaceId: tokens.fonts.bodyFaceId,
        metaFaceId: tokens.fonts.metaFaceId,
        presetId: id,
        presetName: trimmedName,
      },
      updatedAt: nowIso,
    }),
    isFavorite:
      typeof input.isFavorite === 'boolean'
        ? input.isFavorite
        : existingById?.isFavorite ?? true,
    createdAt: existingById?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  const next = [preset, ...existing.filter((item) => item.id !== id)];
  const persisted = writeCustomEditorialPresets(next, storage);
  return { preset, presets: persisted };
}

export function toggleFavoriteCustomEditorialPreset(
  presetId: string,
  storage?: Storage | null
): CustomEditorialPreset[] {
  const existing = loadCustomEditorialPresets(storage);
  const nowIso = new Date().toISOString();
  const next = existing.map((item) =>
    item.id === presetId
      ? { ...item, isFavorite: !item.isFavorite, updatedAt: nowIso }
      : item
  );
  return writeCustomEditorialPresets(next, storage);
}

export function renameCustomEditorialPreset(
  presetId: string,
  nextName: string,
  storage?: Storage | null
): CustomEditorialPreset[] {
  const trimmed = nextName.trim().slice(0, 64);
  if (!trimmed) return loadCustomEditorialPresets(storage);
  const existing = loadCustomEditorialPresets(storage);
  const nowIso = new Date().toISOString();
  const next = existing.map((item) =>
    item.id === presetId
      ? {
          ...item,
          name: trimmed,
          presentation: normalizeEditorialPresentation({
            ...item.presentation,
            customFontPairing: {
              displayFaceId: item.displayFaceId,
              bodyFaceId: item.bodyFaceId,
              metaFaceId: item.metaFaceId,
              presetId: item.id,
              presetName: trimmed,
            },
          }),
          updatedAt: nowIso,
        }
      : item
  );
  return writeCustomEditorialPresets(next, storage);
}

export function deleteCustomEditorialPreset(
  presetId: string,
  storage?: Storage | null
): CustomEditorialPreset[] {
  const existing = loadCustomEditorialPresets(storage);
  const next = existing.filter((item) => item.id !== presetId);
  return writeCustomEditorialPresets(next, storage);
}

export function applyCustomEditorialPreset(
  current: EditorialPresentation,
  preset: CustomEditorialPreset,
  options?: {
    source?: EditorialPresentation['source'];
    preserveReadingMode?: boolean;
  }
): EditorialPresentation {
  const displayFace = ZINE_EDITORIAL_FONT_FACE_BY_ID[preset.displayFaceId];
  return normalizeEditorialPresentation({
    ...preset.presentation,
    typography: displayFace.typography,
    ...(preset.basePairingId ? { fontPairing: preset.basePairingId } : {}),
    customFontPairing: {
      displayFaceId: preset.displayFaceId,
      bodyFaceId: preset.bodyFaceId,
      metaFaceId: preset.metaFaceId,
      presetId: preset.id,
      presetName: preset.name,
    },
    readingMode: options?.preserveReadingMode
      ? current.readingMode
      : preset.presentation.readingMode,
    hapticsEnabled: current.hapticsEnabled ?? preset.presentation.hapticsEnabled ?? true,
    source: options?.source || current.source || 'studio-override',
    updatedAt: new Date().toISOString(),
  });
}

export function detectActiveCustomEditorialPreset(
  presentation: EditorialPresentation,
  presets: CustomEditorialPreset[]
): CustomEditorialPreset | null {
  const presetId = presentation.customFontPairing?.presetId;
  if (presetId) {
    const exact = presets.find((p) => p.id === presetId);
    if (exact) return exact;
  }
  return null;
}

export function getCustomPresetFaceSummary(preset: CustomEditorialPreset): {
  displayFace: (typeof ZINE_EDITORIAL_FONT_FACE_BY_ID)[ZineEditorialFontFaceId];
  bodyFace: (typeof ZINE_EDITORIAL_FONT_FACE_BY_ID)[ZineEditorialFontFaceId];
  metaFace: (typeof ZINE_EDITORIAL_FONT_FACE_BY_ID)[ZineEditorialFontFaceId];
  pairSummary: string;
} {
  const displayFace = ZINE_EDITORIAL_FONT_FACE_BY_ID[preset.displayFaceId];
  const bodyFace = ZINE_EDITORIAL_FONT_FACE_BY_ID[preset.bodyFaceId];
  const metaFace = ZINE_EDITORIAL_FONT_FACE_BY_ID[preset.metaFaceId];
  return {
    displayFace,
    bodyFace,
    metaFace,
    pairSummary: `${displayFace.name} + ${bodyFace.name}`,
  };
}

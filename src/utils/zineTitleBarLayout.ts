export type ZineTitleBarLayoutMode = 'compact' | 'stacked' | 'expanded';

export interface ZineTitleBarLayoutOption {
  id: ZineTitleBarLayoutMode;
  label: string;
  description: string;
}

export const ZINE_TITLE_BAR_LAYOUT_OPTIONS: ReadonlyArray<ZineTitleBarLayoutOption> = [
  {
    id: 'compact',
    label: 'Compact',
    description: 'Slim single-row bar with essential quick controls',
  },
  {
    id: 'stacked',
    label: 'Stacked',
    description: 'Two-tier layout separating actions and typography controls',
  },
  {
    id: 'expanded',
    label: 'Expanded',
    description: 'Full studio spread with spacious grouped typography controls',
  },
];

export const DEFAULT_ZINE_TITLE_BAR_LAYOUT: ZineTitleBarLayoutMode = 'stacked';

const TITLE_BAR_LAYOUT_STORAGE_KEY = 'mimi_zine_title_bar_layout_v1';

export function normalizeZineTitleBarLayout(value?: unknown): ZineTitleBarLayoutMode {
  const raw = String(value || '')
    .trim()
    .toLowerCase();
  if (raw === 'compact') return 'compact';
  if (raw === 'stacked') return 'stacked';
  if (raw === 'expanded') return 'expanded';
  return DEFAULT_ZINE_TITLE_BAR_LAYOUT;
}

export function loadZineTitleBarLayout(): ZineTitleBarLayoutMode {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(TITLE_BAR_LAYOUT_STORAGE_KEY);
      if (saved) return normalizeZineTitleBarLayout(saved);
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_ZINE_TITLE_BAR_LAYOUT;
}

export function saveZineTitleBarLayout(mode: ZineTitleBarLayoutMode): ZineTitleBarLayoutMode {
  const normalized = normalizeZineTitleBarLayout(mode);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TITLE_BAR_LAYOUT_STORAGE_KEY, normalized);
    }
  } catch {
    // ignore storage errors
  }
  return normalized;
}

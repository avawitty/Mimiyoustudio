/**
 * Persistent UI preference for Mimi's progressive disclosure workspace mode:
 * - 'quiet' (default): Calm single-column Studio composer & 5 essential chambers
 * - 'atelier': Full multi-column Studio desk, continuity rails & all 15 chambers
 */

export type StudioWorkspaceDensity = 'quiet' | 'atelier';

const STORAGE_KEY = 'mimi_studio_workspace_density_v1';
export const STUDIO_DENSITY_CHANGED_EVENT = 'mimi:studio-workspace-density-changed';

export function loadStudioWorkspaceDensity(): StudioWorkspaceDensity {
  if (typeof window === 'undefined') return 'quiet';
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'atelier' || stored === 'quiet') {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'quiet';
}

export function saveStudioWorkspaceDensity(mode: StudioWorkspaceDensity): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
    window.dispatchEvent(
      new CustomEvent<StudioWorkspaceDensity>(STUDIO_DENSITY_CHANGED_EVENT, {
        detail: mode,
      })
    );
  } catch {
    // Ignore storage access errors
  }
}

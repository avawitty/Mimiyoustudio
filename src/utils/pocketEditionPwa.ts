export type PocketInstallPlatform =
  | 'chromium_prompt'
  | 'ios_safari'
  | 'android_menu'
  | 'desktop_browser';

export const POCKET_EDITION_HEADLINE =
  'Give Mimi a place on your home screen. Your studio, one touch away.';

export const POCKET_EDITION_TRUTH_DISCLOSURE =
  'Home-screen installation creates a fast shortcut into your Studio and Library. Live AI generation still requires an internet connection, publishing remains manual, and installation alone does not create or claim an account.';

export const POCKET_DISMISS_STORAGE_KEY = 'mimi_pocket_edition_dismissed_v1';
export const POCKET_INTERACTION_STORAGE_KEY = 'mimi_pocket_meaningful_interaction_v1';

export function detectStandaloneMode(win?: {
  matchMedia?: (query: string) => { matches: boolean };
  navigator?: { standalone?: boolean };
}): boolean {
  if (!win) return false;
  try {
    if (win.matchMedia && win.matchMedia('(display-mode: standalone)').matches) {
      return true;
    }
    if (win.navigator && win.navigator.standalone === true) {
      return true;
    }
  } catch {
    // Ignore restricted matchMedia environments
  }
  return false;
}

export function resolvePocketInstallPlatform(
  userAgent: string,
  hasBeforeInstallPrompt: boolean
): PocketInstallPlatform {
  if (hasBeforeInstallPrompt) {
    return 'chromium_prompt';
  }
  const ua = String(userAgent || '').toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) {
    return 'ios_safari';
  }
  if (/android/.test(ua)) {
    return 'android_menu';
  }
  return 'desktop_browser';
}

export function shouldShowPocketEditionPrompt(params: {
  isStandalone: boolean;
  isDismissed: boolean;
  hasMeaningfulInteraction: boolean;
}): boolean {
  if (params.isStandalone) return false;
  if (params.isDismissed) return false;
  // Never show an arrival popup before a meaningful creator interaction
  return Boolean(params.hasMeaningfulInteraction);
}

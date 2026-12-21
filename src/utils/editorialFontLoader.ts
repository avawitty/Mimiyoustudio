import { isConstrainedMobileBrowser } from './mobileRuntime';

const EDITORIAL_FONTS_LINK_ID = 'mimi-editorial-display-fonts';

/**
 * Secondary editorial typefaces used by Zine reading presets, Tailor typography previews,
 * Foundry plates, and Print/PDF exports.
 * Kept out of the initial critical HTML <head> so mobile Safari doesn't download & reflow
 * 6 extra variable font families on Studio first boot — loaded seamlessly on demand with
 * zero typographic dilution.
 */
const EDITORIAL_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..600;1,9..40,400..600&family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..700&family=Newsreader:ital,opsz,wght@0,6..72,400..600;1,6..72,400..600&family=Playfair+Display:ital,wght@0,400..700;1,400..700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,500;0,8..60,600;1,8..60,400&family=Syne:wght@500;600;700&display=swap';

let fontsRequested = false;

export function ensureEditorialFontsLoaded(): void {
  if (fontsRequested || typeof document === 'undefined') return;
  if (document.getElementById(EDITORIAL_FONTS_LINK_ID)) {
    fontsRequested = true;
    return;
  }
  fontsRequested = true;
  try {
    const link = document.createElement('link');
    link.id = EDITORIAL_FONTS_LINK_ID;
    link.rel = 'stylesheet';
    link.href = EDITORIAL_FONTS_HREF;
    document.head.appendChild(link);
  } catch {
    // Non-fatal: system fallbacks remain intact
  }
}

/**
 * Quietly warms the full editorial typeface suite during idle time on desktop browsers.
 * On constrained mobile browsers, we wait until a zine or typographic chamber actually opens.
 */
export function scheduleIdleEditorialFontsOnDesktop(): void {
  if (typeof window === 'undefined' || isConstrainedMobileBrowser()) return;
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
    .requestIdleCallback;
  if (typeof ric === 'function') {
    ric(() => ensureEditorialFontsLoaded(), { timeout: 3000 });
  } else {
    window.setTimeout(() => ensureEditorialFontsLoaded(), 2000);
  }
}

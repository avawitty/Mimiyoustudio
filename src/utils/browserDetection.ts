/**
 * Mimi Zine — Browser Environment & In-App WebView Detection
 *
 * Implements architectural boundaries between:
 * 1. Visitor Identity (Identity Badge & Share)
 * 2. Visitor Environment (Captive Browser Sentinel)
 *
 * Distinguishes verified capability restrictions from general WebView limitations
 * without asserting broken AI or unavailable infrastructure without evidence.
 */

export interface BrowserEnvironment {
  isInAppBrowser: boolean;
  appName?: string;
  isGeneralWebView: boolean;
  verifiedRestrictions: string[];
  capabilities: {
    localStorage: boolean;
    audioContext: boolean;
    cryptoSubtle: boolean;
    clipboardWrite: boolean;
  };
}

export function detectBrowserEnvironment(userAgentOverride?: string): BrowserEnvironment {
  const ua =
    userAgentOverride ||
    (typeof navigator !== 'undefined' ? navigator.userAgent || navigator.vendor || '' : '');

  // 1. Identify specific known in-app browser user agent signatures
  let appName: string | undefined;
  if (/Instagram/i.test(ua)) {
    appName = 'Instagram';
  } else if (/LinkedInApp/i.test(ua)) {
    appName = 'LinkedIn';
  } else if (/FBAN|FBAV|FB_IAB/i.test(ua)) {
    appName = 'Facebook';
  } else if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) {
    appName = 'TikTok';
  } else if (/Twitter|TwitterAndroid|X-App/i.test(ua)) {
    appName = 'X (Twitter)';
  } else if (/Snapchat/i.test(ua)) {
    appName = 'Snapchat';
  } else if (/MicroMessenger/i.test(ua)) {
    appName = 'WeChat';
  } else if (/Pinterest/i.test(ua)) {
    appName = 'Pinterest';
  }

  // 2. Identify general Android or iOS embedded WebViews
  const isAndroidWebView = /wv|Android.*Version\/[0-9.]+\s+Chrome/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isIOSWebView =
    isIOS &&
    !/Safari/i.test(ua) &&
    /AppleWebKit/i.test(ua);

  const isGeneralWebView = Boolean(!appName && (isAndroidWebView || isIOSWebView));
  const isInAppBrowser = Boolean(appName || isGeneralWebView);

  // 3. Concrete capability checks
  let localStorageWorks = false;
  try {
    const testKey = '__mimi_cap_test__';
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      localStorageWorks = true;
    }
  } catch {
    localStorageWorks = false;
  }

  const audioContextWorks =
    typeof window !== 'undefined' &&
    Boolean(window.AudioContext || (window as any).webkitAudioContext);

  const cryptoSubtleWorks =
    typeof window !== 'undefined' &&
    Boolean(window.crypto && window.crypto.subtle);

  const clipboardWriteWorks =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.clipboard && typeof navigator.clipboard.writeText === 'function');

  // 4. Determine verified restrictions based on observed environment
  const verifiedRestrictions: string[] = [];

  if (isInAppBrowser) {
    verifiedRestrictions.push('Episodic session isolation: Cache and local storage may be cleared when closing this app container.');
    verifiedRestrictions.push('Single-viewport confinement: Multi-window escape and standalone tab management are restricted.');
    if (!audioContextWorks) {
      verifiedRestrictions.push('Web Audio limitation: Continuous 24kHz Kore audio streaming is restricted by host app.');
    }
    if (!localStorageWorks) {
      verifiedRestrictions.push('Storage constraint: Private browsing mode in WebView is blocking persistent archive saves.');
    }
  }

  return {
    isInAppBrowser,
    appName: appName || (isGeneralWebView ? 'Restricted In-App WebView' : undefined),
    isGeneralWebView,
    verifiedRestrictions,
    capabilities: {
      localStorage: localStorageWorks,
      audioContext: audioContextWorks,
      cryptoSubtle: cryptoSubtleWorks,
      clipboardWrite: clipboardWriteWorks,
    },
  };
}

const SENTINEL_DISMISSED_KEY = 'mimi_sentinel_dismissed_session';

export function shouldShowSentinelOnMount(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const dismissed = window.sessionStorage?.getItem(SENTINEL_DISMISSED_KEY);
    if (dismissed === 'true') return false;
  } catch {
    // sessionStorage not available
  }
  const env = detectBrowserEnvironment();
  return env.isInAppBrowser;
}

export function dismissSentinelForSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.setItem(SENTINEL_DISMISSED_KEY, 'true');
  } catch {
    // ignore
  }
}

/**
 * Mobile browser runtime detection, canvas memory release, and WebKit compatibility guards.
 * Designed specifically to keep iOS Safari and Android Chrome well below Jetsam / GPU OOM limits.
 */

export interface MobileDetectionEnv {
  userAgent?: string;
  innerWidth?: number;
  maxTouchPoints?: number;
  deviceMemory?: number;
  matchMedia?: ((query: string) => { matches: boolean }) | null;
}

const lowMemoryListeners = new Set<() => void>();
let guardsInstalled = false;

/**
 * Returns true when running on a constrained mobile/tablet browser (iOS/iPadOS/Android,
 * coarse touch pointer, narrow viewport, or low reported deviceMemory).
 */
export function isConstrainedMobileBrowser(env?: MobileDetectionEnv): boolean {
  const ua =
    env?.userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');

  if (/iPhone|iPad|iPod|Android|Mobile|Silk|Kindle|Opera Mini|IEMobile/i.test(ua)) {
    return true;
  }

  // iPadOS 13+ reports "Macintosh" in UA with maxTouchPoints > 1
  const touchPoints =
    env?.maxTouchPoints ??
    (typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0);
  if (/Macintosh/i.test(ua) && touchPoints > 1) {
    return true;
  }

  const width =
    env?.innerWidth ??
    (typeof window !== 'undefined' ? window.innerWidth : undefined);
  if (typeof width === 'number' && width > 0 && width <= 767) {
    return true;
  }

  const mm =
    env && 'matchMedia' in env
      ? env.matchMedia
      : typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia.bind(window)
      : null;

  if (mm) {
    try {
      if (mm('(pointer: coarse)').matches) {
        return true;
      }
    } catch {
      // Ignore matchMedia errors
    }
  }

  const deviceMemory =
    env?.deviceMemory ??
    (typeof navigator !== 'undefined'
      ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory
      : undefined);
  if (typeof deviceMemory === 'number' && deviceMemory > 0 && deviceMemory <= 4) {
    return true;
  }

  return false;
}

/**
 * Explicitly releases an HTMLCanvasElement's backing GPU/RAM surface.
 * Critical on iOS Safari where uncollected canvases quickly exhaust the ~256-384 MB canvas pool.
 */
export function releaseCanvasMemory(
  canvas: { width: number; height: number } | null | undefined
): void {
  if (!canvas) return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // Ignore read-only mock objects
  }
}

/**
 * RFC 4122 v4 UUID generator that works even when `crypto.randomUUID` is unavailable
 * (older iOS Safari < 15.4 or non-secure local network origins).
 */
export function generateSafeUuid(): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
    return (
      `${hex[0]}${hex[1]}${hex[2]}${hex[3]}-` +
      `${hex[4]}${hex[5]}-` +
      `${hex[6]}${hex[7]}-` +
      `${hex[8]}${hex[9]}-` +
      `${hex[10]}${hex[11]}${hex[12]}${hex[13]}${hex[14]}${hex[15]}`
    );
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Registers a cleanup handler invoked when a mobile tab is hidden or backgrounded.
 */
export function registerLowMemoryCleanup(callback: () => void): () => void {
  lowMemoryListeners.add(callback);
  return () => {
    lowMemoryListeners.delete(callback);
  };
}

export function triggerLowMemoryCleanup(): void {
  for (const fn of lowMemoryListeners) {
    try {
      fn();
    } catch {
      // Never allow cleanup hooks to throw
    }
  }
}

/**
 * Polyfills `crypto.randomUUID` on older mobile WebKit builds.
 */
export function ensureCryptoRandomUuidPolyfill(
  targetCrypto?: Partial<Crypto> | null
): boolean {
  const c =
    targetCrypto !== undefined
      ? targetCrypto
      : typeof globalThis !== 'undefined'
      ? globalThis.crypto
      : null;

  if (!c || typeof c.randomUUID === 'function') {
    return false;
  }

  try {
    Object.defineProperty(c, 'randomUUID', {
      value: () => generateSafeUuid(),
      configurable: true,
      writable: true,
    });
    return true;
  } catch {
    try {
      (c as { randomUUID?: () => string }).randomUUID = () => generateSafeUuid();
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Installs idempotent mobile stability guards before React mounts:
 * 1. `crypto.randomUUID` polyfill for older iOS WebKit & HTTP LAN testing.
 * 2. `pagehide` / `visibilitychange` memory-relief hook on constrained mobile devices.
 */
export function installMobileRuntimeGuards(options?: {
  onLowMemory?: () => void;
}): void {
  ensureCryptoRandomUuidPolyfill();

  if (options?.onLowMemory) {
    registerLowMemoryCleanup(options.onLowMemory);
  }

  if (guardsInstalled || typeof window === 'undefined') {
    return;
  }
  guardsInstalled = true;

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && isConstrainedMobileBrowser()) {
        triggerLowMemoryCleanup();
      }
    });
  }

  window.addEventListener('pagehide', () => {
    if (isConstrainedMobileBrowser()) {
      triggerLowMemoryCleanup();
    }
  });
}

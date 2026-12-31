import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { LaunchSplashScreen } from './components/LaunchSplashScreen';
import {
  installMobileRuntimeGuards,
  isConstrainedMobileBrowser,
  isSafeBootMode,
  resetBootWatchdog,
} from './utils/mobileRuntime';
import {
  revokeAllCachedBlobUrls,
  runBootStorageHygiene,
} from './services/mediaBlobVault';
import './index.css';

const DEFAULT_APP_ICON_URL = '/assets/aistudio/mimi-app-icon-light_5e4e9555.png';

function ensureDefaultAppIcons() {
  if (typeof document === 'undefined' || !document.head) return;
  const specs: Array<{ rel: string; href: string; type?: string; sizes?: string }> = [
    { rel: 'icon', href: '/favicon.ico', type: 'image/x-icon' },
    { rel: 'shortcut icon', href: DEFAULT_APP_ICON_URL, type: 'image/png' },
    { rel: 'icon', href: DEFAULT_APP_ICON_URL, type: 'image/png', sizes: '720x720' },
    { rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' },
  ];
  for (const spec of specs) {
    const selector = spec.sizes
      ? `link[rel="${spec.rel}"][sizes="${spec.sizes}"]`
      : spec.type
      ? `link[rel="${spec.rel}"][type="${spec.type}"]`
      : `link[rel="${spec.rel}"]`;
    let link = document.head.querySelector(selector) as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = spec.rel;
      if (spec.type) link.type = spec.type;
      if (spec.sizes) link.sizes = spec.sizes;
      document.head.appendChild(link);
    }
    if (!link.getAttribute('href')) {
      link.href = spec.href;
    }
  }
}

ensureDefaultAppIcons();

installMobileRuntimeGuards({
  onLowMemory: () => {
    void import('./services/controlledOverflow')
      .then((m) => m.clearVerifiedOverflowMemoryCache())
      .catch(() => {});
    void import('./services/localArchive')
      .then((m) => m.clearLocalReadMemoCache())
      .catch(() => {});
    void import('./services/collectionPersistence')
      .then((m) => m.clearCollectionCacheMemo())
      .catch(() => {});
    try {
      revokeAllCachedBlobUrls();
    } catch {
      // Ignore cleanup errors under memory pressure
    }
  },
});

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD && !isSafeBootMode()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {
      // Service worker registration is progressive enhancement only
    });
  });
}

// Gently hydrate local media blob vault and sweep stale regenerable caches/history after boot
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const lastReload = Number(window.sessionStorage.getItem('mimi_chunk_reload_ts') || '0');
      const reloadCount = Number(window.sessionStorage.getItem('mimi_chunk_reload_count') || '0');
      const now = Date.now();
      if (reloadCount < 2 && now - lastReload > 120_000) {
        event.preventDefault();
        window.sessionStorage.setItem('mimi_chunk_reload_ts', String(now));
        window.sessionStorage.setItem('mimi_chunk_reload_count', String(reloadCount + 1));
        resetBootWatchdog();
        window.location.reload();
      }
    } catch {
      // Ignore storage errors in restricted private browsing contexts
    }
  });

  if (!isSafeBootMode()) {
    const hygieneDelayMs = isConstrainedMobileBrowser() ? 8000 : 5000;
    window.setTimeout(() => {
      void runBootStorageHygiene().catch(() => {});
    }, hygieneDelayMs);
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary scopeLabel="mimi.you Studio">
    <LaunchSplashScreen />
    <App />
    <Analytics />
  </AppErrorBoundary>
);

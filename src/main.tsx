import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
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
    <App />
    <Analytics />
  </AppErrorBoundary>
);

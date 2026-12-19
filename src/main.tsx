import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { clearVerifiedOverflowMemoryCache } from './services/controlledOverflow';
import {
  revokeAllCachedBlobUrls,
  runBootStorageHygiene,
} from './services/mediaBlobVault';
import {
  installMobileRuntimeGuards,
  isConstrainedMobileBrowser,
} from './utils/mobileRuntime';
import './index.css';

installMobileRuntimeGuards({
  onLowMemory: () => {
    clearVerifiedOverflowMemoryCache();
    revokeAllCachedBlobUrls();
  },
});

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Service worker registration is progressive enhancement only
    });
  });
}

// Gently hydrate local media blob vault and sweep stale regenerable caches/history after boot
if (typeof window !== 'undefined') {
  const hygieneDelayMs = isConstrainedMobileBrowser() ? 6000 : 4500;
  window.setTimeout(() => {
    void runBootStorageHygiene().catch(() => {});
  }, hygieneDelayMs);
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary scopeLabel="mimi.you Studio">
    <App />
    <Analytics />
  </AppErrorBoundary>
);

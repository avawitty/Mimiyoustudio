import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { pruneLocalRecordHistory } from './services/recordLocalStore';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Service worker registration is progressive enhancement only
    });
  });
}

// Gently sweep unbounded local record history snapshots once after boot so IndexedDB stays lean
if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    void pruneLocalRecordHistory(2).catch(() => {});
  }, 4500);
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary scopeLabel="Mimi Zine Studio">
    <App />
    <Analytics />
  </AppErrorBoundary>
);

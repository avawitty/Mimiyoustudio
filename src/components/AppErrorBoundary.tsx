import React from 'react';
import { RefreshCw, Trash2, AlertTriangle } from 'lucide-react';
import { pruneLocalRecordHistory } from '../services/recordLocalStore';
import { clearVerifiedOverflowMemoryCache } from '../services/controlledOverflow';
import { clearLocalReadMemoCache } from '../services/localArchive';
import { clearCollectionCacheMemo } from '../services/collectionPersistence';
import {
  evictEphemeralLocalStorageCaches,
  revokeAllCachedBlobUrls,
} from '../services/mediaBlobVault';
import { clearBrowserCachesAndServiceWorkers, resetBootWatchdog } from '../utils/mobileRuntime';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  scopeLabel?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isRecovering: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isRecovering: false,
    };
  }

  static getDerivedStateFromError(error: unknown): Partial<AppErrorBoundaryState> {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
        ? error
        : 'An unexpected rendering error occurred.';
    return {
      hasError: true,
      errorMessage: message,
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    const message = error instanceof Error ? error.message : String(error || '');
    const isStaleReactDispatcherError =
      /Invalid hook call|Cannot read properties of null \(reading 'use(?:State|Effect|Memo|Ref|Context|Callback|Reducer|LayoutEffect|Id|Transition|DeferredValue)?'\)/i.test(
        message
      );
    const isModuleFetchError =
      /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk [\w-]+ failed/i.test(
        message
      );
    if ((isStaleReactDispatcherError || isModuleFetchError) && typeof window !== 'undefined') {
      try {
        const key = isModuleFetchError
          ? 'mimi_module_recovery_reload_ts'
          : 'mimi_react_dedupe_reload_ts';
        const lastReload = Number(window.sessionStorage.getItem(key) || '0');
        const now = Date.now();
        if (now - lastReload > 10_000) {
          window.sessionStorage.setItem(key, String(now));
          resetBootWatchdog();
          window.location.reload();
          return;
        }
      } catch {
        // Ignore storage errors in restricted browsing contexts
      }
    }
    console.error('[AppErrorBoundary] Caught error:', error, info?.componentStack);
  }

  private handleSoftRetry = () => {
    const isModuleFetchError =
      /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk [\w-]+ failed/i.test(
        this.state.errorMessage || ''
      );
    if (isModuleFetchError && typeof window !== 'undefined') {
      resetBootWatchdog();
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, errorMessage: '', isRecovering: false });
  };

  private handleClearCacheAndReload = async () => {
    this.setState({ isRecovering: true });
    try {
      clearVerifiedOverflowMemoryCache();
      clearLocalReadMemoCache();
      clearCollectionCacheMemo();
      revokeAllCachedBlobUrls();
      evictEphemeralLocalStorageCaches();
    } catch {
      // Best-effort memory and ephemeral cache release
    }
    try {
      await clearBrowserCachesAndServiceWorkers();
    } catch {
      // Best-effort SW/Cache Storage reset
    }
    try {
      await pruneLocalRecordHistory(0);
    } catch {
      // Best-effort cleanup
    }
    try {
      // Remove oversized volatile localStorage caches & non-authoritative mirrors while preserving saved cloud identity & core archive
      const keysToCheck: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) keysToCheck.push(k);
      }
      for (const k of keysToCheck) {
        if (k.includes(':history:') || k.startsWith('mimi_collection_v1_')) {
          localStorage.removeItem(k);
        }
      }
      resetBootWatchdog();
    } catch {
      // Ignore storage access errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-[60vh] w-full flex items-center justify-center p-6 bg-[#FAF8F5] dark:bg-[#121214] text-[#171413] dark:text-[#F5F5F7]">
        <div className="max-w-md w-full rounded-2xl border border-[#D8D3CA] dark:border-white/15 bg-white dark:bg-[#1A1A1D] p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <AlertTriangle size={20} />
            </div>
            <div className="space-y-1 min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#78716C]">
                {this.props.scopeLabel || 'Workspace Recovery'}
              </p>
              <h2 className="font-serif italic text-xl leading-snug">
                This chamber paused to protect your work
              </h2>
            </div>
          </div>

          <p className="font-sans text-sm text-[#57534E] dark:text-stone-300 leading-relaxed">
            Your saved zines and cloud archive remain intact. Try restoring the view, or clear
            stale temporary history cache if memory ran low.
          </p>

          {this.state.errorMessage && (
            <details className="rounded-xl border border-[#E7E2D8] dark:border-white/10 bg-[#FAF8F5] dark:bg-black/25 px-3 py-2">
              <summary className="font-mono text-[10px] uppercase tracking-wider text-[#78716C] cursor-pointer select-none">
                Technical note
              </summary>
              <p className="mt-2 font-mono text-[11px] text-[#57534E] dark:text-stone-400 break-words">
                {this.state.errorMessage}
              </p>
            </details>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleSoftRetry}
              disabled={this.state.isRecovering}
              className="px-4 py-2 rounded-xl bg-[#171413] dark:bg-white text-white dark:text-[#171413] font-mono text-[10px] uppercase tracking-wider font-semibold flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={12} />
              <span>Restore View</span>
            </button>
            <button
              type="button"
              onClick={this.handleClearCacheAndReload}
              disabled={this.state.isRecovering}
              className="px-4 py-2 rounded-xl border border-[#D8D3CA] dark:border-white/15 bg-transparent hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider text-[#171413] dark:text-[#F5F5F7] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={12} />
              <span>{this.state.isRecovering ? 'Cleaning…' : 'Clear Temp Cache & Reload'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

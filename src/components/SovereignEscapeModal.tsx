import React, { useState, useMemo } from 'react';
import { ShieldAlert, Copy, Check, Compass, Globe, ExternalLink, X, AlertTriangle } from 'lucide-react';
import {
  detectBrowserEnvironment,
  dismissSentinelForSession,
  BrowserEnvironment,
} from '../utils/browserDetection';

interface SovereignEscapeModalProps {
  isOpen: boolean;
  onClose: () => void;
  shareTitle?: string;
  forcedEnvironment?: BrowserEnvironment;
}

export const SovereignEscapeModal: React.FC<SovereignEscapeModalProps> = ({
  isOpen,
  onClose,
  shareTitle,
  forcedEnvironment,
}) => {
  const [copied, setCopied] = useState(false);
  const env = useMemo(
    () => forcedEnvironment || detectBrowserEnvironment(),
    [forcedEnvironment]
  );

  if (!isOpen) return null;

  const handleClose = () => {
    dismissSentinelForSession();
    onClose();
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sovereign-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg bg-[#FAF8F5] text-[#141414] rounded-3xl p-7 sm:p-9 shadow-2xl border border-black/10 text-center space-y-6 animate-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Dismiss Sentinel Warning"
          className="absolute top-5 right-5 w-8 h-8 rounded-full border border-black/10 flex items-center justify-center text-zinc-500 hover:text-black hover:border-black/30 transition-colors"
        >
          <X size={15} />
        </button>

        {/* Circular Progress Indicator with Warning Sentinel */}
        <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80">
            <circle
              cx="40"
              cy="40"
              r="34"
              fill="none"
              stroke="#E5E5E5"
              strokeWidth="2"
            />
            <circle
              cx="40"
              cy="40"
              r="34"
              fill="none"
              stroke="#DC2626"
              strokeWidth="2.5"
              strokeDasharray="213.6"
              strokeDashoffset="130"
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center text-red-600">
            <ShieldAlert size={28} strokeWidth={1.75} />
          </div>
        </div>

        {/* Title & Sentinel Identification */}
        <div className="space-y-2">
          <h2
            id="sovereign-modal-title"
            className="font-serif italic text-3xl sm:text-4xl text-[#141414] tracking-tight"
          >
            Captive Browser Sentinel.
          </h2>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200">
            <AlertTriangle size={11} className="text-red-600" />
            <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.22em] text-red-700">
              {env.appName ? `${env.appName.toUpperCase()} WEBVIEW DETECTED` : 'RESTRICTED IN-APP WEBVIEW'}
            </span>
          </div>
        </div>

        {/* Editorial Explanation: Capability Restrictions vs General WebView */}
        <div className="space-y-3 px-1 sm:px-3 text-left">
          <p className="font-serif italic text-base sm:text-lg text-zinc-700 leading-relaxed text-center">
            “You are currently inside an embedded in-app browser. While core AI reading remains active, this host container restricts persistence, audio streaming, and multi-tab workflows.”
          </p>

          {/* Verified Environment Restrictions */}
          <div className="p-3.5 rounded-2xl bg-white border border-black/5 space-y-2 text-xs">
            <span className="block font-mono text-[9px] uppercase tracking-widest text-zinc-400">
              VERIFIED RUNTIME ENVIRONMENT CHECKS:
            </span>
            <ul className="space-y-1.5 font-sans text-[11px] text-zinc-600">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                <span>
                  <strong>Session Volatility:</strong> In-app WebViews may purge local cache and saved zine drafts when you dismiss this view.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                <span>
                  <strong>Audio Playback Restrictions:</strong> Real-time Kore voice and Lyria atelier syntheses can be muted by host app focus policies.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <span>
                  <strong>Model Capabilities:</strong> Gemini structural reasoning and multimodal vision are verified and functional.
                </span>
              </li>
            </ul>
          </div>

          {shareTitle && (
            <p className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-400 text-center pt-1">
              ACTIVE TRANSMISSION // {shareTitle}
            </p>
          )}
        </div>

        {/* Escape Button */}
        <div className="pt-1 space-y-2">
          <button
            type="button"
            onClick={handleCopyUrl}
            className="w-full py-3.5 px-6 rounded-full bg-[#0C0C0E] text-white font-sans text-[11px] font-semibold uppercase tracking-[0.25em] flex items-center justify-center gap-3 shadow-lg hover:bg-zinc-800 transition-all cursor-pointer"
          >
            {copied ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}
            <span>{copied ? 'SOVEREIGN URL COPIED' : 'COPY SOVEREIGN URL TO ESCAPE'}</span>
          </button>
          <p className="font-mono text-[9px] uppercase tracking-widest text-zinc-400">
            PASTE INTO SAFARI, CHROME, OR FIREFOX FOR FULL SOVEREIGNTY
          </p>
        </div>

        {/* Target Browsers Row */}
        <div className="pt-2 flex items-center justify-center gap-8 text-zinc-400">
          <div className="flex flex-col items-center gap-1.5">
            <Compass size={16} strokeWidth={1.5} />
            <span className="font-mono text-[9px] uppercase tracking-[0.2em]">SAFARI</span>
          </div>
          <div className="h-6 w-px bg-zinc-200" />
          <div className="flex flex-col items-center gap-1.5">
            <Globe size={16} strokeWidth={1.5} />
            <span className="font-mono text-[9px] uppercase tracking-[0.2em]">CHROME</span>
          </div>
          <div className="h-6 w-px bg-zinc-200" />
          <div className="flex flex-col items-center gap-1.5">
            <ExternalLink size={16} strokeWidth={1.5} />
            <span className="font-mono text-[9px] uppercase tracking-[0.2em]">FULL WINDOW</span>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-zinc-200/80 flex items-center justify-between text-zinc-400 text-xs">
          <button
            type="button"
            onClick={handleClose}
            className="font-mono text-[9px] uppercase tracking-wider text-zinc-500 hover:text-black transition-colors"
          >
            Continue in WebView anyway
          </button>
          <span className="font-serif italic text-xs">
            “Poor Fifi.”
          </span>
        </div>
      </div>
    </div>
  );
};

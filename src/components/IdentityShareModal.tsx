import React, { useState } from 'react';
import { User, Copy, Check, QrCode, Sparkles, ExternalLink, X, ShieldCheck } from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';

interface IdentityShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  userHandle?: string;
  isSwan?: boolean;
  onOpenVault?: () => void;
}

export const IdentityShareModal: React.FC<IdentityShareModalProps> = ({
  isOpen,
  onClose,
  userHandle = 'subject_01',
  isSwan = true,
  onOpenVault,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedProposed, setCopiedProposed] = useState(false);
  const [showQrExpanded, setShowQrExpanded] = useState(false);

  if (!isOpen) return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.href : 'https://www.mimi.you';
  const proposedCanonicalUrl = 'https://www.mimi.you';

  const handleCopyCurrent = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleCopyProposed = async () => {
    try {
      await navigator.clipboard.writeText(proposedCanonicalUrl);
      setCopiedProposed(true);
      setTimeout(() => setCopiedProposed(false), 2200);
    } catch {
      setCopiedProposed(true);
      setTimeout(() => setCopiedProposed(false), 2200);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="identity-badge-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg bg-neutral-950 text-white rounded-3xl p-7 sm:p-9 shadow-2xl border border-neutral-800 space-y-6 animate-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Identity and Share Modal"
          className="absolute top-5 right-5 w-8 h-8 rounded-full border border-neutral-800 flex items-center justify-center text-neutral-400 hover:text-white hover:border-neutral-600 transition-colors"
        >
          <X size={15} />
        </button>

        {/* Header: Visitor Identity Representation */}
        <div className="flex items-center gap-4 border-b border-neutral-800 pb-5">
          <div className="w-14 h-14 rounded-full bg-black border border-neutral-800 text-white flex items-center justify-center shadow-md shrink-0">
            <MimiWordmark height={22} variant="white" title={null} />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-neutral-400">
                VISITOR IDENTITY // VAULT
              </span>
              {isSwan && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#109E6C]/20 border border-[#109E6C]/40 text-emerald-300 font-mono text-[8.5px] uppercase tracking-wider font-semibold">
                  <ShieldCheck size={10} />
                  Swan Status
                </span>
              )}
            </div>
            <h2 id="identity-badge-title" className="font-serif italic text-2xl sm:text-3xl text-white truncate">
              @{userHandle}
            </h2>
          </div>
        </div>

        {/* Identity & Account Status Cards */}
        <div className="grid grid-cols-2 gap-3 text-left">
          <div className="p-3.5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-1">
            <span className="font-mono text-[8.5px] uppercase tracking-widest text-neutral-400">
              CURATOR ACCESS
            </span>
            <div className="font-serif italic text-base text-white">
              Sovereign Subject
            </div>
            <p className="font-sans text-[10px] text-neutral-400 leading-tight">
              Unrestricted chamber accession across all 10 rooms.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-1">
            <span className="font-mono text-[8.5px] uppercase tracking-widest text-neutral-400">
              SUBSCRIPTION
            </span>
            <div className="font-serif italic text-base text-emerald-400">
              Sovereign Tier
            </div>
            <p className="font-sans text-[10px] text-neutral-400 leading-tight">
              High-throughput multimodal API gateway active.
            </p>
          </div>
        </div>

        {/* Lightweight Sharing Mechanism: Copyable URL & QR Code */}
        <div className="space-y-4 pt-1 text-left">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-400">
              LIGHTWEIGHT SHARING PROTOCOL
            </span>
            <button
              type="button"
              onClick={() => setShowQrExpanded(!showQrExpanded)}
              className="font-mono text-[9px] uppercase tracking-wider text-emerald-400 hover:underline flex items-center gap-1"
            >
              <QrCode size={11} />
              <span>{showQrExpanded ? 'Hide QR Code' : 'Display QR Code'}</span>
            </button>
          </div>

          {/* Interactive QR Code Display */}
          {showQrExpanded && (
            <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 flex flex-col items-center justify-center space-y-3 animate-in fade-in zoom-in-95 duration-150">
              <div className="w-40 h-40 p-2.5 bg-black border border-neutral-800 rounded-xl flex items-center justify-center shadow-xs">
                {/* Clean Vector QR Code Representation */}
                <svg
                  viewBox="0 0 100 100"
                  className="w-full h-full"
                  shapeRendering="crispEdges"
                >
                  <rect width="100" height="100" fill="#000000" />
                  {/* Top-Left Finder */}
                  <rect x="10" y="10" width="24" height="24" fill="#FFFFFF" />
                  <rect x="14" y="14" width="16" height="16" fill="#000000" />
                  <rect x="18" y="18" width="8" height="8" fill="#FFFFFF" />
                  {/* Top-Right Finder */}
                  <rect x="66" y="10" width="24" height="24" fill="#FFFFFF" />
                  <rect x="70" y="14" width="16" height="16" fill="#000000" />
                  <rect x="74" y="18" width="8" height="8" fill="#FFFFFF" />
                  {/* Bottom-Left Finder */}
                  <rect x="10" y="66" width="24" height="24" fill="#FFFFFF" />
                  <rect x="14" y="70" width="16" height="16" fill="#000000" />
                  <rect x="18" y="74" width="8" height="8" fill="#FFFFFF" />
                  {/* Data Grid Bits */}
                  <rect x="40" y="12" width="6" height="6" fill="#109E6C" />
                  <rect x="50" y="18" width="6" height="6" fill="#FFFFFF" />
                  <rect x="44" y="28" width="6" height="6" fill="#FFFFFF" />
                  <rect x="12" y="42" width="6" height="6" fill="#FFFFFF" />
                  <rect x="22" y="48" width="6" height="6" fill="#109E6C" />
                  <rect x="36" y="40" width="6" height="6" fill="#FFFFFF" />
                  <rect x="48" y="46" width="8" height="8" fill="#FFFFFF" />
                  <rect x="62" y="40" width="6" height="6" fill="#109E6C" />
                  <rect x="76" y="48" width="6" height="6" fill="#FFFFFF" />
                  <rect x="84" y="40" width="6" height="6" fill="#FFFFFF" />
                  <rect x="42" y="62" width="6" height="6" fill="#FFFFFF" />
                  <rect x="54" y="68" width="8" height="8" fill="#109E6C" />
                  <rect x="70" y="64" width="6" height="6" fill="#FFFFFF" />
                  <rect x="82" y="72" width="6" height="6" fill="#FFFFFF" />
                  <rect x="66" y="82" width="8" height="6" fill="#FFFFFF" />
                  <rect x="40" y="80" width="6" height="8" fill="#FFFFFF" />
                </svg>
              </div>
              <p className="font-mono text-[9px] uppercase tracking-wider text-neutral-400 text-center">
                Scan with mobile camera to transmit transmission directly
              </p>
            </div>
          )}

          {/* Share Links Box */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 p-3 rounded-2xl bg-neutral-900 border border-neutral-800">
              <div className="flex-1 min-w-0">
                <span className="block font-mono text-[8.5px] uppercase tracking-wider text-neutral-400">
                  ACTIVE CHAMBER URL
                </span>
                <span className="font-mono text-xs text-neutral-200 truncate block">
                  {currentUrl}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyCurrent}
                className="px-3 py-1.5 rounded-full bg-[#109E6C] text-white font-sans text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 shrink-0 hover:bg-[#0D7A53] transition-colors cursor-pointer"
              >
                {copiedLink ? <Check size={12} className="text-white" /> : <Copy size={12} />}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {/* Proposed Canonical Domain */}
            <div className="p-3.5 rounded-2xl bg-neutral-900/60 border border-neutral-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[8.5px] uppercase tracking-widest text-emerald-400 font-semibold">
                  PROPOSED EVENTUAL CANONICAL DOMAIN
                </span>
                <button
                  type="button"
                  onClick={handleCopyProposed}
                  className="font-mono text-[8.5px] uppercase tracking-wider text-neutral-400 hover:text-white flex items-center gap-1"
                >
                  {copiedProposed ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
                  <span>{copiedProposed ? 'Copied' : 'Copy Domain'}</span>
                </button>
              </div>
              <div className="font-serif italic text-base text-white">
                www.mimi.you
              </div>
              <p className="font-sans text-[10px] text-neutral-400 leading-tight">
                Architectural proposal for eventual public namespace. Not yet a confirmed production deployment destination.
              </p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-neutral-800 flex items-center justify-between">
          {onOpenVault ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenVault();
              }}
              className="font-mono text-[9.5px] uppercase tracking-wider text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <User size={12} />
              <span>Open Identity Vault (Chamber 10)</span>
            </button>
          ) : (
            <span className="font-mono text-[9px] uppercase tracking-wider text-neutral-400">
              MIMI VISITOR DIRECTORY
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-full border border-neutral-700 text-xs font-sans text-neutral-300 hover:text-white hover:border-neutral-500 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

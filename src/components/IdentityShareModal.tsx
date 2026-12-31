import React, { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  KeyRound,
  Share2,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useOptionalUser } from '../contexts/UserContext';
import { getTierDisplayMeta } from '../utils/founderAndTierDiscernment';
import { createEditorialSvgDataUri } from '../utils/zineLogic';
import { TasteReadingCard } from './TasteReadingCard';
import { buildTasteReadingSnapshot } from '../utils/tasteReading';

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
  isSwan = false,
  onOpenVault,
}) => {
  const userCtx = useOptionalUser();
  const [copiedHandshake, setCopiedHandshake] = useState(false);
  const [copiedPage, setCopiedPage] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const user = userCtx?.user || null;
  const profile = userCtx?.profile || null;
  const syncStatus = userCtx?.syncStatus || 'local';

  const resolvedHandle = profile?.handle || userHandle || 'subject_01';
  const resolvedDisplayName = profile?.displayName || `@${resolvedHandle}`;
  const isSignedInCloudAccount = Boolean(
    user && !user.isAnonymous && !user.uid.startsWith('ghost_')
  );
  const effectiveTier = isSignedInCloudAccount ? userCtx?.activeTier || 'free_reader' : 'free_reader';
  const isPrivilegedCurator = Boolean(isSignedInCloudAccount && userCtx?.isPrivilegedCurator);
  const tierMeta = getTierDisplayMeta(effectiveTier, {
    isGhost: !isSignedInCloudAccount,
    isPrivilegedCurator,
  });
  const showVerifiedSwan = Boolean(
    isSignedInCloudAccount && (tierMeta.isHighestTier || isPrivilegedCurator)
  );

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mimi.you';
  const currentUrl = typeof window !== 'undefined' ? window.location.href : 'https://mimi.you/';
  const handshakeUrl = `${origin}/#handshake/@${resolvedHandle}`;

  const copyText = async (value: string, setter: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard fallback silently handled
    }
    setter(true);
    setTimeout(() => setter(false), 2200);
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${resolvedDisplayName} on Mimi`,
          text: `Connect with @${resolvedHandle} on Mimi.`,
          url: handshakeUrl,
        });
        return;
      } catch {
        // User canceled native sheet
        return;
      }
    }
    await copyText(handshakeUrl, setCopiedHandshake);
    setShareFeedback('Handshake link copied to clipboard.');
    setTimeout(() => setShareFeedback(null), 2400);
  };

  const openVaultWithFocus = (authMode?: 'signin' | 'reset') => {
    onClose();
    if (authMode && typeof window !== 'undefined') {
      try {
        sessionStorage.setItem(
          'mimi_pending_vault_focus',
          JSON.stringify({ tab: 'account', authMode })
        );
      } catch {}
      window.dispatchEvent(
        new CustomEvent('mimi:open-vault-focus', {
          detail: { tab: 'account', authMode },
        })
      );
    }
    onOpenVault?.();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="identity-badge-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-lg bg-neutral-950 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-neutral-800 space-y-6 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
        {/* Header — Clean Flex Row (Zero Overlap Between Status and Close Button) */}
        <div className="flex items-start justify-between gap-4 border-b border-neutral-800 pb-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-2xl overflow-hidden bg-neutral-900 border border-neutral-800 shrink-0">
              <img
                src={
                  profile?.photoURL || createEditorialSvgDataUri(resolvedHandle, 'Editorial')
                }
                alt={`@${resolvedHandle} portrait`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-400">
                Identity &amp; Access
              </p>
              <h2
                id="identity-badge-title"
                className="font-serif italic text-2xl sm:text-[26px] text-white leading-tight truncate"
              >
                {resolvedDisplayName}
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-neutral-400">
                <span className="text-neutral-200">@{resolvedHandle}</span>
                <span aria-hidden="true">·</span>
                <span className={showVerifiedSwan ? 'text-emerald-400' : 'text-neutral-400'}>
                  {showVerifiedSwan ? 'Swan Verified' : tierMeta.shortLabel}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Identity and Share Modal"
            className="w-9 h-9 rounded-full border border-neutral-800 flex items-center justify-center text-neutral-400 hover:text-white hover:border-neutral-600 transition-colors shrink-0 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Prominent Identity Vault & Sign-In Access Strip */}
        {onOpenVault && (
          <div className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="font-sans text-sm font-medium text-white">
                  {isSignedInCloudAccount ? 'Identity Vault & Profile' : 'Profile, Sign In & Cloud Sync'}
                </p>
                <p className="font-sans text-xs text-neutral-400 leading-relaxed">
                  {isSignedInCloudAccount
                    ? `Signed in as ${user?.email || `@${resolvedHandle}`}. Manage handle, password, email, and taste settings.`
                    : 'Open Identity Vault to edit your profile, sign in with Google or email, or reset a password.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <button
                type="button"
                data-testid="identity-modal-open-vault-btn"
                onClick={() => openVaultWithFocus()}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <User size={14} />
                <span>Open Identity Vault</span>
                <ArrowUpRight size={13} />
              </button>

              {!isSignedInCloudAccount ? (
                <button
                  type="button"
                  onClick={() => openVaultWithFocus('signin')}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-neutral-700 hover:border-neutral-500 text-neutral-100 font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  <KeyRound size={13} />
                  <span>Sign In / Reset Password</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openVaultWithFocus('reset')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-neutral-700 hover:border-neutral-500 text-neutral-200 font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck size={13} />
                  <span>Account Security</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Accurate Account & Sync Overview */}
        <dl className="grid grid-cols-2 gap-3 text-left">
          <div className="p-3.5 rounded-2xl bg-neutral-900/70 border border-neutral-800 space-y-1">
            <dt className="font-mono text-[9.5px] uppercase tracking-wider text-neutral-400">
              Account Status
            </dt>
            <dd className="font-serif italic text-base text-white">
              {isSignedInCloudAccount ? 'Cloud Account' : 'Local Ghost Session'}
            </dd>
            <dd className="font-sans text-[11px] text-neutral-400 leading-snug">
              {isSignedInCloudAccount
                ? syncStatus === 'synced'
                  ? 'Synced across devices in Firestore.'
                  : 'Connected; local changes queued.'
                : 'Stored on this device until you sign in.'}
            </dd>
          </div>

          <div className="p-3.5 rounded-2xl bg-neutral-900/70 border border-neutral-800 space-y-1">
            <dt className="font-mono text-[9.5px] uppercase tracking-wider text-neutral-400">
              Membership Tier
            </dt>
            <dd className="font-serif italic text-base text-emerald-400">
              {tierMeta.shortLabel}
            </dd>
            <dd className="font-sans text-[11px] text-neutral-400 leading-snug">
              {isPrivilegedCurator
                ? 'Curator privileges & cloud stand active.'
                : effectiveTier !== 'free_reader'
                  ? 'Active membership & cloud stand sync.'
                  : isSignedInCloudAccount
                    ? 'Chamber 12 Identity Vault & archive sync.'
                    : 'Free local drafting across all chambers.'}
            </dd>
          </div>
        </dl>

        {/* Optional Taste Reading Handshake Card (Profile Opt-in) */}
        {profile?.tasteReadingProfile?.enabled &&
          profile.tasteReadingProfile.showOnHandshakeCard !== false && (
            <TasteReadingCard
              reading={buildTasteReadingSnapshot({
                uid: user?.uid,
                profile,
                existing: profile.tasteReadingProfile,
              })}
              variant="handshake"
              isReadingMode
              avatarUrl={
                profile?.photoURL || createEditorialSvgDataUri(resolvedHandle, 'Editorial')
              }
              roleLine={showVerifiedSwan ? 'Swan Verified' : tierMeta.shortLabel}
              isSwan={showVerifiedSwan}
            />
          )}

        {/* Clean Sharing Links */}
        <div className="space-y-3 text-left">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-400">
              Share Profile &amp; Active Page
            </span>
            <button
              type="button"
              onClick={handleNativeShare}
              className="font-sans text-xs text-emerald-400 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 size={12} />
              <span>Share</span>
            </button>
          </div>

          {shareFeedback && (
            <p className="font-sans text-xs text-emerald-300">{shareFeedback}</p>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-neutral-900/70 border border-neutral-800">
              <div className="flex-1 min-w-0">
                <span className="block font-mono text-[9px] uppercase tracking-wider text-neutral-400">
                  Profile Handshake Link
                </span>
                <span className="font-mono text-xs text-neutral-200 truncate block mt-0.5">
                  {handshakeUrl}
                </span>
              </div>
              <button
                type="button"
                onClick={() => copyText(handshakeUrl, setCopiedHandshake)}
                className="px-3.5 py-1.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
              >
                {copiedHandshake ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedHandshake ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-2xl bg-neutral-900/50 border border-neutral-800">
              <div className="flex-1 min-w-0">
                <span className="block font-mono text-[9px] uppercase tracking-wider text-neutral-400">
                  Current Chamber URL
                </span>
                <span className="font-mono text-xs text-neutral-300 truncate block mt-0.5">
                  {currentUrl}
                </span>
              </div>
              <button
                type="button"
                onClick={() => copyText(currentUrl, setCopiedPage)}
                className="px-3.5 py-1.5 rounded-xl border border-neutral-700 hover:border-neutral-500 text-neutral-200 font-sans text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
              >
                {copiedPage ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                <span>{copiedPage ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-neutral-800 flex items-center justify-between gap-3">
          <span className="font-mono text-[10px] text-neutral-500">
            Chamber 12 · Identity Vault
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-neutral-700 text-xs font-sans text-neutral-300 hover:text-white hover:border-neutral-500 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

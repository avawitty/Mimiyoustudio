import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Cloud,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Loader2,
  Lock,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useUser } from '../contexts/UserContext';
import {
  disconnectAccountByokVault,
  hydrateAccountByokVault,
  saveAccountByokEnvelope,
  saveByokSessionKey,
  setAccountAwareByokEnabled,
  useByokStatus,
  validateGeminiByokFormat,
  verifyByokKeyWithServer,
} from '../utils/byokVault';

export interface ByokVaultPanelProps {
  variant?: 'vault' | 'modal';
  onStatusNotice?: (message: string) => void;
  isSyncingFromAccount?: boolean;
}

const BYOK_UNLOCKED_ITEMS = [
  'Deep Think (Argon) monographs & extended editorial reasoning',
  'High-resolution 2K / 4K Studio plates & bespoke image edits',
  'Lyria ambient soundtracks & Omni editorial video generation',
  'Darkroom readings, Taste Manifesto & Clinical Audits on any tier',
  'Uninterrupted personal studio work when managed allowance is spent',
];

const PLATFORM_LICENSED_ITEMS = [
  'The Edit commercial critique & affiliate embeds (Patron tier)',
  'Featured Proscenium Stage placements & Single-Issue Spotlights',
  'Cloud Stand publication hosting quotas & multi-seat team licensing',
];

export const ByokVaultPanel: React.FC<ByokVaultPanelProps> = ({
  variant = 'vault',
  onStatusNotice,
  isSyncingFromAccount = false,
}) => {
  const { user, activeTier, linkAccount } = useUser();
  const byok = useByokStatus();

  const uid = user?.uid || 'ghost_user';
  const isSignedInAccount = Boolean(user && !user.isAnonymous && !uid.startsWith('ghost_'));

  const [draftKey, setDraftKey] = useState('');
  const [showDraftKey, setShowDraftKey] = useState(false);
  const [rememberOnAccount, setRememberOnAccount] = useState(true);
  const [isReplacing, setIsReplacing] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isLocalHydrating, setIsLocalHydrating] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isSignedInAccount || !uid || byok.savedToAccount) return;
    let active = true;
    setIsLocalHydrating(true);
    hydrateAccountByokVault(uid)
      .catch(() => {})
      .finally(() => {
        if (active) setIsLocalHydrating(false);
      });
    return () => {
      active = false;
    };
  }, [isSignedInAccount, uid, byok.savedToAccount]);

  const isLoadingAccountVault = isSyncingFromAccount || isLocalHydrating;

  const notify = (tone: 'success' | 'error' | 'info', text: string) => {
    setFeedback({ tone, text });
    if (tone === 'success' || tone === 'info') {
      onStatusNotice?.(text);
    }
  };

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setFeedback(null);
    try {
      await linkAccount();
      notify('info', 'Account verified. You can now verify and save your Gemini API key.');
    } catch (err: any) {
      notify(
        'error',
        err?.message || 'Sign-in did not complete. Please sign in to connect a BYOK key.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleVerifyAndConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const trimmed = draftKey.trim();
    const formatCheck = validateGeminiByokFormat(trimmed);
    if (!formatCheck.ok) {
      notify('error', formatCheck.error || 'Enter a valid Google Gemini API key.');
      return;
    }

    setIsVerifying(true);
    try {
      const shouldPersistToAccount = isSignedInAccount && rememberOnAccount;
      const result = await verifyByokKeyWithServer(trimmed, {
        sealForAccount: shouldPersistToAccount,
      });
      if (!result.ok || !result.valid) {
        notify(
          'error',
          result.error ||
            'Google Gemini rejected this API key. Check key permissions and billing.'
        );
        return;
      }

      const verifiedAt = result.verifiedAt || new Date().toISOString();
      const modelChecked = result.modelChecked || 'gemini-4-hydrogen';
      const maskedKey = result.maskedKey || undefined;

      if (shouldPersistToAccount && result.sealedEnvelope?.token) {
        try {
          const next = await saveAccountByokEnvelope(uid, {
            envelopeToken: result.sealedEnvelope.token,
            maskedKey: maskedKey || 'AIza…saved',
            enabled: true,
            verified: true,
            verifiedAt,
            modelChecked,
            latencyMs: result.latencyMs ?? 0,
          });
          setDraftKey('');
          setShowDraftKey(false);
          setIsReplacing(false);
          notify(
            'success',
            `BYOK key ${next.maskedKey} verified and saved encrypted to your account (${modelChecked}${
              result.latencyMs ? ` · ${result.latencyMs}ms` : ''
            }). You will not need to re-enter it on future visits.`
          );
          return;
        } catch (persistErr: any) {
          // Graceful fallback to volatile session storage if Firestore write fails
          const fallbackState = saveByokSessionKey(trimmed, {
            verified: true,
            verifiedAt,
            modelChecked,
            latencyMs: result.latencyMs ?? null,
            maskedKey: maskedKey || null,
          });
          setDraftKey('');
          setShowDraftKey(false);
          setIsReplacing(false);
          notify(
            'info',
            `BYOK key ${fallbackState.maskedKey} verified for this session, though encrypted account saving could not complete (${
              persistErr?.message || 'Firestore unavailable'
            }).`
          );
          return;
        }
      }

      const next = saveByokSessionKey(trimmed, {
        verified: true,
        verifiedAt,
        modelChecked,
        latencyMs: result.latencyMs ?? null,
        maskedKey: maskedKey || null,
      });

      setDraftKey('');
      setShowDraftKey(false);
      setIsReplacing(false);
      notify(
        'success',
        `BYOK key ${next.maskedKey} verified for this browser session (${modelChecked}${
          result.latencyMs ? ` · ${result.latencyMs}ms` : ''
        }). Studio and AI tools are now self-funded.`
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleReverifyStored = async () => {
    setIsVerifying(true);
    setFeedback(null);
    try {
      const result = await verifyByokKeyWithServer(undefined, {
        sealForAccount: byok.savedToAccount,
      });
      if (!result.ok || !result.valid) {
        notify(
          'error',
          result.error ||
            'Stored BYOK key failed verification. Replace or disconnect it below.'
        );
        return;
      }

      const verifiedAt = result.verifiedAt || new Date().toISOString();
      const modelChecked = result.modelChecked || 'gemini-4-hydrogen';

      if (byok.savedToAccount && isSignedInAccount && result.sealedEnvelope?.token) {
        try {
          await saveAccountByokEnvelope(uid, {
            envelopeToken: result.sealedEnvelope.token,
            maskedKey: result.maskedKey || byok.maskedKey,
            enabled: byok.enabled,
            verified: true,
            verifiedAt,
            modelChecked,
            latencyMs: result.latencyMs ?? 0,
          });
        } catch {
          // Non-fatal metadata refresh failure
        }
      } else {
        const currentRaw =
          typeof sessionStorage !== 'undefined'
            ? sessionStorage.getItem('mimi_custom_gemini_api_key') || ''
            : '';
        if (currentRaw) {
          saveByokSessionKey(currentRaw, {
            verified: true,
            verifiedAt,
            modelChecked,
            latencyMs: result.latencyMs ?? null,
            maskedKey: result.maskedKey || byok.maskedKey,
          });
        }
      }

      notify(
        'success',
        `Key ${result.maskedKey || byok.maskedKey} verified cleanly (${modelChecked}${
          result.latencyMs ? ` · ${result.latencyMs}ms` : ''
        }).`
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleToggleEnabled = async () => {
    setIsMutating(true);
    try {
      const next = await setAccountAwareByokEnabled(
        isSignedInAccount ? uid : null,
        !byok.enabled
      );
      notify(
        'info',
        next.active
          ? `BYOK routing resumed (${next.maskedKey}). AI requests will bill your Google AI key.`
          : 'BYOK paused. AI requests now use your Mimi managed allowance until resumed.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleDisconnect = async () => {
    setIsMutating(true);
    try {
      await disconnectAccountByokVault(isSignedInAccount ? uid : null);
      setDraftKey('');
      setShowDraftKey(false);
      setIsReplacing(false);
      notify(
        'info',
        byok.savedToAccount
          ? 'Encrypted BYOK key removed from your account and this session. AI requests have returned to Mimi managed allowance.'
          : 'BYOK key wiped from this browser session. AI requests have returned to Mimi managed allowance.'
      );
    } finally {
      setIsMutating(false);
    }
  };

  const showForm = !byok.hasKey || isReplacing;
  const activeTierLabel =
    activeTier === 'patron'
      ? 'Proscenium Patron'
      : activeTier === 'atelier'
      ? 'Atelier'
      : activeTier === 'corps'
      ? 'The Corps'
      : 'Reader & Local Atelier';

  return (
    <section
      data-testid="byok-vault-panel"
      className={
        variant === 'modal'
          ? 'space-y-6'
          : 'flex flex-col gap-5 p-5 sm:p-6 rounded-2xl bg-nous-base/55 border border-nous-border/80'
      }
    >
      {/* Header & Routing Metadata */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-nous-subtle tabular-nums">
            <KeyRound size={13} className="text-[#109E6C] shrink-0" aria-hidden="true" />
            <span>Bring Your Own Key (BYOK)</span>
            <span aria-hidden="true">·</span>
            <span>Google Gemini API</span>
            <span aria-hidden="true">·</span>
            <span
              data-testid="byok-routing-status-label"
              className={
                byok.active
                  ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold'
                  : byok.hasKey
                  ? 'text-amber-700 dark:text-amber-300 font-medium'
                  : 'text-nous-subtle'
              }
            >
              {isLoadingAccountVault && !byok.hasKey
                ? 'Syncing account vault…'
                : byok.active
                ? `Active (${byok.maskedKey})`
                : byok.hasKey
                ? `Paused (${byok.maskedKey})`
                : `Managed · ${activeTierLabel}`}
            </span>
          </div>

          <h3
            style={{ textWrap: 'balance' }}
            className="font-serif italic text-xl sm:text-2xl text-nous-text leading-snug"
          >
            Self-Funded Gemini Inference via Mimi’s Server Proxy
          </h3>

          <p className="font-sans text-xs text-nous-subtle leading-relaxed">
            Connect your own Google AI Studio Gemini key to fund personal Studio monographs, Deep
            Think (Argon), 2K/4K plates, Lyria soundtracks, and Darkroom reads directly on your own
            Google account. Distinct from account Mimi Keys (<code>mimi_sov_…</code>), which handle
            authorship and provenance.
          </p>
        </div>

        {byok.hasKey && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="byok-toggle-routing-btn"
              onClick={handleToggleEnabled}
              disabled={isMutating || isVerifying}
              className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {byok.active ? <Pause size={13} /> : <Play size={13} />}
              <span>{byok.active ? 'Pause BYOK' : 'Resume BYOK'}</span>
            </button>

            <button
              type="button"
              data-testid="byok-reverify-btn"
              onClick={handleReverifyStored}
              disabled={isVerifying || isMutating || !isSignedInAccount}
              className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {isVerifying ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <RefreshCw size={13} />
              )}
              <span>Re-verify</span>
            </button>

            <button
              type="button"
              data-testid="byok-disconnect-btn"
              onClick={handleDisconnect}
              disabled={isMutating || isVerifying}
              className="px-3.5 py-2 rounded-xl border border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Trash2 size={13} />
              <span>Disconnect</span>
            </button>
          </div>
        )}
      </div>

      {/* How to Get a Key + Free vs Billing-Enabled Compatibility Guide */}
      <div
        data-testid="byok-setup-guide"
        className="rounded-xl border border-nous-border/80 bg-nous-surface/90 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HelpCircle size={14} className="text-[#109E6C] shrink-0" />
            <h4 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-text font-semibold">
              How to Get a Gemini API Key (2 Minutes)
            </h4>
          </div>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="byok-get-key-link"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#109E6C]/45 bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 font-mono text-[10px] uppercase tracking-[0.14em] hover:border-[#109E6C] transition-colors"
          >
            <span>Open Google AI Studio</span>
            <ExternalLink size={11} />
          </a>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-sans text-xs text-nous-subtle leading-relaxed">
          <li className="p-2.5 rounded-lg bg-nous-bg/60 border border-nous-border/50">
            <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-text font-semibold block mb-0.5">
              1. Sign In
            </span>
            Open{' '}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-nous-text hover:text-[#109E6C]"
            >
              aistudio.google.com/apikey
            </a>{' '}
            with any Google account.
          </li>
          <li className="p-2.5 rounded-lg bg-nous-bg/60 border border-nous-border/50">
            <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-text font-semibold block mb-0.5">
              2. Create Key
            </span>
            Click <strong className="text-nous-text font-medium">Create API key</strong> and copy the string starting with{' '}
            <code className="font-mono text-[11px] text-nous-text">AIza...</code>.
          </li>
          <li className="p-2.5 rounded-lg bg-nous-bg/60 border border-nous-border/50">
            <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-text font-semibold block mb-0.5">
              3. Paste &amp; Verify
            </span>
            Paste it below. Mimi validates it directly with Google and keeps it in your browser session (or encrypted vault).
          </li>
        </ol>

        <div
          data-testid="byok-free-key-faq"
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-nous-border/50"
        >
          <div className="p-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5 space-y-1">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-300 font-semibold">
              Free AI Studio Key — Yes, Usable
            </div>
            <p className="font-sans text-[11.5px] text-nous-subtle leading-relaxed">
              A <strong className="text-nous-text font-medium">free Gemini API key</strong> works right away for standard zine authoring, editorial copy, chat, and analysis within Google’s free-tier rate limits.
            </p>
          </div>
          <div className="p-2.5 rounded-lg border border-nous-border/70 bg-nous-bg/50 space-y-1">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text font-semibold">
              Billing-Enabled Key — Full Suite
            </div>
            <p className="font-sans text-[11.5px] text-nous-subtle leading-relaxed">
              Enabling pay-as-you-go billing in Google AI Studio removes free rate caps and unlocks paid-only models: <strong className="text-nous-text font-medium">Deep Think (Argon)</strong>, <strong className="text-nous-text font-medium">AI image plate synthesis</strong>, <strong className="text-nous-text font-medium">Omni video</strong>, and <strong className="text-nous-text font-medium">Lyria audio</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* Connected Session / Account Vault Summary */}
      {byok.hasKey && (
        <div
          data-testid="byok-connected-summary"
          className="px-4 py-3.5 rounded-xl bg-nous-surface border border-nous-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] tabular-nums">
              <span className="text-nous-text font-semibold">{byok.maskedKey}</span>
              <span aria-hidden="true" className="text-nous-subtle">
                ·
              </span>
              <span
                data-testid="byok-storage-scope-label"
                className="inline-flex items-center gap-1 text-nous-text font-medium"
              >
                {byok.savedToAccount ? (
                  <>
                    <Cloud size={11} className="text-[#109E6C]" aria-hidden="true" />
                    <span>Account-Saved (Encrypted)</span>
                  </>
                ) : (
                  <>
                    <Lock size={11} className="text-nous-subtle" aria-hidden="true" />
                    <span>Session Only</span>
                  </>
                )}
              </span>
              <span aria-hidden="true" className="text-nous-subtle">
                ·
              </span>
              <span
                className={
                  byok.active
                    ? 'text-[#0D7A53] dark:text-emerald-400 font-medium'
                    : 'text-amber-700 dark:text-amber-300 font-medium'
                }
              >
                {byok.active
                  ? 'Routing AI via your Gemini key'
                  : 'Paused — routing via Mimi managed allowance'}
              </span>
              {byok.verified && (
                <>
                  <span aria-hidden="true" className="text-nous-subtle">
                    ·
                  </span>
                  <span className="text-nous-subtle">
                    Verified{byok.modelChecked ? ` (${byok.modelChecked})` : ''}
                    {typeof byok.latencyMs === 'number' && byok.latencyMs > 0
                      ? ` · ${byok.latencyMs}ms`
                      : ''}
                  </span>
                </>
              )}
            </div>
            <p className="font-sans text-xs text-nous-subtle">
              {byok.savedToAccount
                ? 'Sealed server-side with AES-256-GCM locked to your account UID. Automatically restored on sign-in — never stored in plaintext, with zero silent fallback to platform credits while active.'
                : 'Stored in volatile browser session storage only. Zero silent fallback to platform credits while BYOK routing is active.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsReplacing((prev) => !prev);
              setFeedback(null);
            }}
            className="self-start sm:self-center text-xs font-sans font-medium text-nous-text underline underline-offset-4 hover:opacity-80 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isReplacing ? 'Cancel replacement' : 'Replace key'}
          </button>
        </div>
      )}

      {/* Auth Gate for Guest Sessions */}
      {!isSignedInAccount && (
        <div className="p-4 rounded-xl bg-nous-surface border border-nous-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="font-sans text-xs font-medium text-nous-text">
              Verified account required to verify &amp; save BYOK keys
            </p>
            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
              Sign in with Google or email first so Mimi’s server proxy can authenticate, encrypt,
              and remember your Gemini key safely across sessions.
            </p>
          </div>
          <button
            type="button"
            disabled={isSigningIn}
            onClick={handleSignIn}
            className="px-4 py-2 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-medium inline-flex items-center gap-2 transition-opacity cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {isSigningIn && <Loader2 size={13} className="animate-spin" />}
            <span>Sign in with Google</span>
          </button>
        </div>
      )}

      {/* Key Entry & Live Server Verification Form */}
      {showForm && (
        <form onSubmit={handleVerifyAndConnect} className="space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 min-w-0">
              <input
                type={showDraftKey ? 'text' : 'password'}
                data-testid="byok-api-key-input"
                aria-label="Google Gemini API Key"
                autoComplete="off"
                spellCheck={false}
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="Paste Google Gemini API key (AIza... or AQ....)"
                disabled={!isSignedInAccount || isVerifying}
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-nous-surface border border-nous-border font-mono text-xs text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#109E6C] disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowDraftKey((prev) => !prev)}
                aria-label={showDraftKey ? 'Hide API key' : 'Show API key'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                {showDraftKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>

            <button
              type="submit"
              data-testid="byok-verify-connect-btn"
              disabled={!isSignedInAccount || isVerifying || !draftKey.trim()}
              className="px-5 py-2.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-medium inline-flex items-center justify-center gap-2 transition-opacity cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {isVerifying ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <ShieldCheck size={13} />
              )}
              <span>
                {isVerifying
                  ? 'Verifying Key…'
                  : rememberOnAccount && isSignedInAccount
                  ? 'Verify & Save to Account'
                  : 'Verify & Connect Key'}
              </span>
            </button>
          </div>

          {isSignedInAccount && (
            <label className="flex items-start gap-2.5 cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                data-testid="byok-remember-account-checkbox"
                checked={rememberOnAccount}
                onChange={(e) => setRememberOnAccount(e.target.checked)}
                disabled={isVerifying}
                className="mt-0.5 h-3.5 w-3.5 rounded border-nous-border accent-[#109E6C] cursor-pointer"
              />
              <span className="font-sans text-xs text-nous-text leading-relaxed">
                Save encrypted to my account so I don’t have to re-enter this key on future visits
                or devices
                <span className="block text-[11px] text-nous-subtle">
                  Encrypted server-side (AES-256-GCM bound to your account UID) before storing in
                  your owner-only cloud vault. Uncheck for this browser tab only.
                </span>
              </span>
            </label>
          )}

          <p className="font-sans text-[11.5px] text-nous-subtle leading-relaxed">
            Mimi sends a minimal test ping to Google Gemini through our backend proxy to confirm
            your key works before routing generations. For paid-tier quotas, make sure your key
            belongs to a billing-enabled project in Google AI Studio (or Vertex AI Express Mode).
            Your raw key is never stored in plaintext or server logs.
          </p>
        </form>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          data-testid="byok-feedback-banner"
          className={`px-4 py-3 rounded-xl border text-xs font-sans flex items-start gap-2.5 ${
            feedback.tone === 'error'
              ? 'bg-rose-950/10 border-rose-500/40 text-nous-text'
              : feedback.tone === 'success'
              ? 'bg-emerald-950/10 border-[#109E6C]/40 text-nous-text'
              : 'bg-nous-surface border-nous-border text-nous-text'
          }`}
        >
          {feedback.tone === 'error' ? (
            <AlertCircle size={14} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <Check size={14} className="text-[#109E6C] shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{feedback.text}</span>
        </div>
      )}

      {/* Capabilities & Scope Ledger */}
      <div className="pt-4 border-t border-nous-border/60 grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-2">
          <div className="font-mono text-[10.5px] tracking-wider text-nous-subtle">
            01 · Unlocked with Personal BYOK
          </div>
          <ul className="space-y-1.5 font-sans text-xs text-nous-text/90 leading-relaxed">
            {BYOK_UNLOCKED_ITEMS.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check size={13} className="text-[#109E6C] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2">
          <div className="font-mono text-[10.5px] tracking-wider text-nous-subtle">
            02 · Platform-Licensed Scope
          </div>
          <ul className="space-y-1.5 font-sans text-xs text-nous-subtle leading-relaxed">
            {PLATFORM_LICENSED_ITEMS.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span aria-hidden="true" className="text-nous-subtle mt-0.5">
                  ·
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="pt-1 font-mono text-[10.5px] text-nous-subtle leading-relaxed">
            Vault security: account-saved keys are AES-256-GCM encrypted &amp; UID-bound · never
            stored in plaintext · disconnect wipes cloud and session instantly.
          </p>
        </div>
      </div>
    </section>
  );
};

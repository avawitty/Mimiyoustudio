import React, { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  AlertCircle,
  Download,
  HardDrive,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { MailingListSignup } from './MailingListSignup';
import { requestMimiUpdates } from '../services/mailingListClient';
import { useUser } from '../contexts/UserContext';
import {
  auth,
  connectGoogleDriveAccount,
  hasGoogleDriveAccessToken,
  subscribeToGoogleDriveToken,
} from '../services/firebase';
import { GoogleLogoMark, openGoogleDriveSaveModal } from './GoogleDriveSaveModal';
import {
  ACCOUNT_DELETION_CONFIRMATION_PHRASE,
  ACCOUNT_DELETION_RETENTION_EXCEPTIONS,
  type AccountDeletionJobRecord,
} from '../services/accountDeletionService';

export type AccountAuthMode = 'signin' | 'signup' | 'reset';
type SignedInSecurityTool =
  | 'none'
  | 'reset_password'
  | 'change_password'
  | 'change_email'
  | 'delete_account';

interface AccountAccessPanelProps {
  initialAuthMode?: AccountAuthMode;
  onStatusNotice?: (message: string) => void;
}

export const AccountAccessPanel: React.FC<AccountAccessPanelProps> = ({
  initialAuthMode = 'signin',
  onStatusNotice,
}) => {
  const {
    user,
    syncStatus,
    lastFullSyncReport,
    syncAllToAccount,
    linkAccount,
    loginWithEmail,
    registerWithEmail,
    resetPassword,
    updateAccountEmail,
    updateAccountPassword,
    resendEmailVerification,
    logout,
  } = useUser();

  const isGhost = !user || user.isAnonymous || user.uid.startsWith('ghost_');
  const providerIds = user?.providerIds || [];
  const hasPasswordProvider = providerIds.includes('password');
  const hasGoogleProvider = providerIds.includes('google.com');

  const [authMode, setAuthMode] = useState<AccountAuthMode>(initialAuthMode);
  const [securityTool, setSecurityTool] = useState<SignedInSecurityTool>('none');

  // Signed-out form state
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [wantsUpdates, setWantsUpdates] = useState(false);

  // Signed-in update state
  const [newEmailInput, setNewEmailInput] = useState('');
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmNewPasswordInput, setConfirmNewPasswordInput] = useState('');
  const [resetEmailOverride, setResetEmailOverride] = useState(user?.email || '');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isResendingVerify, setIsResendingVerify] = useState(false);
  const [isSyncingDevice, setIsSyncingDevice] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [deletionConfirmInput, setDeletionConfirmInput] = useState('');
  const [deletionJob, setDeletionJob] = useState<AccountDeletionJobRecord | null>(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [hasDriveToken, setHasDriveToken] = useState<boolean>(() => hasGoogleDriveAccessToken());
  const [isConnectingDrive, setIsConnectingDrive] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    return subscribeToGoogleDriveToken((token) => setHasDriveToken(Boolean(token)));
  }, []);

  useEffect(() => {
    setAuthMode(initialAuthMode);
  }, [initialAuthMode]);

  useEffect(() => {
    if (user?.email) {
      setResetEmailOverride(user.email);
    }
  }, [user?.email]);

  const reportNotice = (tone: 'success' | 'error', text: string) => {
    setNotice({ tone, text });
    if (tone === 'success' && onStatusNotice) {
      onStatusNotice(text);
    }
  };

  const handleGoogleContinue = async () => {
    setIsGoogleLoading(true);
    setNotice(null);
    try {
      await linkAccount();
      setHasDriveToken(hasGoogleDriveAccessToken());
      reportNotice(
        'success',
        isGhost
          ? 'Signed in with Google. Your Identity Vault and Google Drive sync are ready.'
          : 'Google account linked to your Mimi account. Google Drive & Picker are ready.'
      );
    } catch (err: any) {
      reportNotice('error', err?.message || 'Google sign-in could not be completed.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleConnectGoogleDrive = async () => {
    setIsConnectingDrive(true);
    setNotice(null);
    try {
      const { wasNewlyLinked } = await connectGoogleDriveAccount();
      setHasDriveToken(true);
      reportNotice(
        'success',
        wasNewlyLinked
          ? 'Google account linked and Google Drive connected for Studio, Pocket, and exports.'
          : 'Google Drive connected for this session. You can now pick files and save exports directly to Drive.'
      );
    } catch (err: any) {
      reportNotice('error', err?.message || 'Could not connect Google Drive.');
    } finally {
      setIsConnectingDrive(false);
    }
  };

  const handleSyncDeviceToAccount = async () => {
    setIsSyncingDevice(true);
    setNotice(null);
    try {
      const report = await syncAllToAccount(true);
      if (report.ok) {
        const absorbedCount = report.migratedGuestUids.length + report.migratedLegacyFamilies.length;
        reportNotice(
          'success',
          absorbedCount > 0
            ? `${report.message} Local device items were merged into your account.`
            : report.message
        );
      } else {
        reportNotice('error', report.message);
      }
    } catch (err: any) {
      reportNotice('error', err?.message || 'Could not finish syncing this device.');
    } finally {
      setIsSyncingDevice(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    const cleanEmail = emailInput.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      reportNotice('error', 'Please enter a valid email address.');
      return;
    }

    if (authMode === 'reset') {
      setIsSubmitting(true);
      try {
        await resetPassword(cleanEmail);
        reportNotice(
          'success',
          `Password reset link sent to ${cleanEmail}. Check your inbox and spam folder to choose a new password.`
        );
      } catch (err: any) {
        reportNotice('error', err?.message || 'Could not send password reset email.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!passwordInput) {
      reportNotice('error', 'Please enter your password.');
      return;
    }

    if (authMode === 'signup') {
      if (passwordInput.length < 8) {
        reportNotice('error', 'Please choose a password of at least 8 characters.');
        return;
      }
      if (passwordInput !== confirmPasswordInput) {
        reportNotice('error', 'Passwords do not match.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (authMode === 'signin') {
        await loginWithEmail(cleanEmail, passwordInput);
        setPasswordInput('');
        reportNotice('success', 'Signed in. Your archive and Identity Vault are now active.');
      } else {
        await registerWithEmail(cleanEmail, passwordInput);
        setPasswordInput('');
        setConfirmPasswordInput('');
        let updatesNotice = '';
        if (wantsUpdates) {
          try {
            updatesNotice = ` ${await requestMimiUpdates(cleanEmail)}`;
          } catch {
            // Mailing failures must never turn successful account creation into an auth error.
            updatesNotice = ' Your account was created, but we couldn’t add you to Mimi updates. Use the Mimi updates form below to try again.';
          }
          setWantsUpdates(false);
        }
        reportNotice(
          'success',
          `Account created for ${cleanEmail}. Please check your inbox to verify your email and enable cloud sync.${updatesNotice}`
        );
      }
    } catch (err: any) {
      reportNotice('error', err?.message || 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignedInResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = (resetEmailOverride || user?.email || '').trim();
    if (!targetEmail) {
      reportNotice('error', 'Enter the email address for your account.');
      return;
    }
    setIsSubmitting(true);
    setNotice(null);
    try {
      await resetPassword(targetEmail);
      reportNotice(
        'success',
        `Password reset email sent to ${targetEmail}. Follow the link in your inbox to set or reset your password.`
      );
      setSecurityTool('none');
    } catch (err: any) {
      reportNotice('error', err?.message || 'Could not send password reset email.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (newPasswordInput.length < 8) {
      reportNotice('error', 'New password must be at least 8 characters.');
      return;
    }
    if (newPasswordInput !== confirmNewPasswordInput) {
      reportNotice('error', 'New passwords do not match.');
      return;
    }
    setIsSubmitting(true);
    try {
      await updateAccountPassword(currentPasswordInput, newPasswordInput);
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setConfirmNewPasswordInput('');
      setSecurityTool('none');
      reportNotice('success', 'Your account password has been updated.');
    } catch (err: any) {
      reportNotice('error', err?.message || 'Could not update password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangeEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const cleanNewEmail = newEmailInput.trim();
    if (!cleanNewEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanNewEmail)) {
      reportNotice('error', 'Please enter a valid new email address.');
      return;
    }
    setIsSubmitting(true);
    try {
      await updateAccountEmail(cleanNewEmail, currentPasswordInput || undefined);
      setNewEmailInput('');
      setCurrentPasswordInput('');
      setSecurityTool('none');
      reportNotice(
        'success',
        `Verification link sent to ${cleanNewEmail}. Confirm the link in that inbox to complete the email change.`
      );
    } catch (err: any) {
      reportNotice('error', err?.message || 'Could not update email address.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setIsResendingVerify(true);
    setNotice(null);
    try {
      await resendEmailVerification();
      reportNotice('success', `Verification email sent to ${user?.email}.`);
    } catch (err: any) {
      reportNotice('error', err?.message || 'Could not resend verification email.');
    } finally {
      setIsResendingVerify(false);
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    setNotice(null);
    try {
      await logout();
      setSecurityTool('none');
      reportNotice('success', 'Signed out. You are now browsing in a local Ghost session.');
    } catch (err: any) {
      reportNotice('error', err?.message || 'Sign-out failed.');
    } finally {
      setIsSigningOut(false);
    }
  };

  const buildPortableArchivePayload = () => {
    if (!user) return null;
    return {
      schema: 'mimi.portable_archive.v1',
      exportedAt: new Date().toISOString(),
      account: {
        uid: user.uid,
        email: user.email || null,
        emailVerified: Boolean(user.emailVerified),
        providerIds: user.providerIds || [],
      },
      localArchiveKeys: Object.keys(localStorage).filter((k) => k.includes('mimi')),
    };
  };

  const handleExportPortableArchive = () => {
    const payload = buildPortableArchivePayload();
    if (!payload || !user) return;
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mimi-account-export-${user.uid.slice(0, 8)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      reportNotice('success', 'Portable account archive JSON downloaded.');
    } catch (err: any) {
      reportNotice('error', err?.message || 'Could not export portable archive.');
    }
  };

  const handleSavePortableArchiveToDrive = () => {
    const payload = buildPortableArchivePayload();
    if (!payload || !user) return;
    const filename = `mimi-account-export-${user.uid.slice(0, 8)}.json`;
    openGoogleDriveSaveModal({
      title: 'Save Account Archive to Google Drive',
      description: 'Back up your portable Mimi account manifest directly into Google Drive.',
      defaultSubfolderPath: ['Mimi Archive', 'Backups'],
      files: [
        {
          name: filename,
          mimeType: 'application/json',
          content: JSON.stringify(payload, null, 2),
          description: 'Mimi portable account archive manifest',
        },
      ],
      onSaved: (res) => {
        reportNotice('success', `Saved ${filename} to Google Drive folder "${res.folderName}".`);
      },
    });
  };

  const handleRequestOrResumeDeletion = async (mode: 'start' | 'resume') => {
    setNotice(null);
    if (mode === 'start' && deletionConfirmInput.trim() !== ACCOUNT_DELETION_CONFIRMATION_PHRASE) {
      reportNotice(
        'error',
        `Type the exact confirmation phrase "${ACCOUNT_DELETION_CONFIRMATION_PHRASE}" to proceed.`
      );
      return;
    }
    const token = await auth.currentUser?.getIdToken().catch(() => '');
    if (!token) {
      reportNotice('error', 'Please sign in again to obtain a fresh authentication token.');
      return;
    }
    setIsDeletingAccount(true);
    try {
      const endpoint = mode === 'resume' ? '/api/account/delete/resume' : '/api/account/delete';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(
          mode === 'resume'
            ? { jobId: deletionJob?.id }
            : { confirmationPhrase: deletionConfirmInput.trim() }
        ),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        reportNotice(
          'error',
          data?.error || 'Account deletion could not be completed. Re-authenticate if your session is older than 5 minutes.'
        );
        return;
      }
      if (data?.job) {
        setDeletionJob(data.job);
        if (data.job.status === 'completed') {
          reportNotice(
            'success',
            'Account deletion completed across publications, credentials, and private records. Signing out now.'
          );
          await logout().catch(() => {});
        } else {
          reportNotice(
            'error',
            'Deletion paused partway through. Completed steps are preserved—use Resume Deletion to finish safely.'
          );
        }
      }
    } catch (err: any) {
      reportNotice('error', err?.message || 'Network error while requesting account deletion.');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const providerSummary = [
    hasGoogleProvider ? 'Google' : null,
    hasPasswordProvider ? 'Email & Password' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <section
      id="vault-account-access"
      data-testid="vault-account-access-panel"
      className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 space-y-6 shadow-xs"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-nous-border/60 pb-5">
        <div className="space-y-1">
          <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#0D7A53] dark:text-[#109E6C]">
            Account Access &amp; Recovery
          </p>
          <h2 className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight">
            {isGhost ? 'Sign In or Recover Your Account' : 'Cloud Account & Credentials'}
          </h2>
          <p className="font-sans text-xs sm:text-sm text-nous-subtle leading-relaxed max-w-2xl">
            {isGhost
              ? 'You are currently in a local Ghost session. Sign in to sync your Identity Vault, Wardrobe, and zines across devices—any local work migrates automatically.'
              : 'Manage your sign-in email, request a password reset link, verify your email address, or sign out on this device.'}
          </p>
        </div>

        {!isGhost && (
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="self-start inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-nous-border text-xs font-sans font-medium text-nous-text hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {isSigningOut ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />}
            <span>{isSigningOut ? 'Signing Out…' : 'Sign Out'}</span>
          </button>
        )}
      </div>

      {/* Inline Status / Error Feedback */}
      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-2xl border text-xs font-sans leading-relaxed flex items-start gap-2.5 ${
            notice.tone === 'error'
              ? 'bg-rose-500/8 border-rose-500/35 text-rose-800 dark:text-rose-200'
              : 'bg-[#109E6C]/10 border-[#109E6C]/35 text-nous-text'
          }`}
        >
          {notice.tone === 'error' ? (
            <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
          ) : (
            <Check size={15} className="shrink-0 mt-0.5 text-[#0D7A53] dark:text-[#109E6C]" />
          )}
          <span className="flex-1">{notice.text}</span>
        </div>
      )}

      {isGhost ? (
        /* ===================================================================
           GHOST / SIGNED-OUT FLOW: Google + Email Sign In / Sign Up / Reset
           =================================================================== */
        <div className="space-y-6">
          {/* Primary Google Sign-In */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-nous-border/50">
            <div className="space-y-0.5">
              <p className="font-sans text-sm font-medium text-nous-text">Fastest Cloud Sign-In</p>
              <p className="font-sans text-xs text-nous-subtle">
                Connect with Google to enable instant Firestore backup and verified sync.
              </p>
            </div>
            <button
              type="button"
              data-testid="vault-google-signin-btn"
              onClick={handleGoogleContinue}
              disabled={isGoogleLoading}
              className="inline-flex items-center justify-center gap-2.5 px-5 py-2.5 rounded-xl border border-[#747775]/40 bg-white text-[#1F1F1F] hover:bg-[#F8F9FA] text-xs font-sans font-semibold shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {isGoogleLoading ? (
                <Loader2 size={14} className="animate-spin text-[#4285F4]" />
              ) : (
                <GoogleLogoMark className="w-4 h-4" />
              )}
              <span>{isGoogleLoading ? 'Connecting…' : 'Sign in with Google'}</span>
            </button>
          </div>

          {/* Segmented Mode Control: Sign In | Create Account | Reset Password */}
          <div className="space-y-4">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-nous-base border border-nous-border/80">
              {(
                [
                  { id: 'signin', label: 'Sign In' },
                  { id: 'signup', label: 'Create Account' },
                  { id: 'reset', label: 'Reset Password' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setAuthMode(tab.id);
                    setNotice(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    authMode === tab.id
                      ? 'bg-nous-surface text-nous-text shadow-xs border border-nous-border/60'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleEmailAuthSubmit} className="grid sm:grid-cols-2 gap-4">
              <div className={authMode === 'reset' ? 'sm:col-span-2 space-y-1.5' : 'space-y-1.5'}>
                <label
                  htmlFor="vault-auth-email"
                  className="block font-sans text-xs font-medium text-nous-subtle"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail
                    size={14}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none"
                  />
                  <input
                    id="vault-auth-email"
                    type="email"
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="w-full rounded-xl bg-nous-base border border-nous-border pl-9 pr-3.5 py-2.5 text-sm font-sans text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </div>
              </div>

              {authMode !== 'reset' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="vault-auth-password"
                      className="block font-sans text-xs font-medium text-nous-subtle"
                    >
                      Password
                    </label>
                    {authMode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('reset');
                          setNotice(null);
                        }}
                        className="text-xs font-sans text-[#0D7A53] dark:text-[#109E6C] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="vault-auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder={authMode === 'signup' ? 'At least 8 characters' : 'Enter password'}
                      required
                      className="w-full rounded-xl bg-nous-base border border-nous-border px-3.5 pr-10 py-2.5 text-sm font-sans text-nous-text focus:outline-none focus:border-[#109E6C]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-nous-subtle hover:text-nous-text cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              )}

              {authMode === 'signup' && (
                <div className="sm:col-span-2 space-y-1.5">
                  <label
                    htmlFor="vault-auth-confirm-password"
                    className="block font-sans text-xs font-medium text-nous-subtle"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="vault-auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    placeholder="Re-enter password"
                    required
                    className="w-full rounded-xl bg-nous-base border border-nous-border px-3.5 py-2.5 text-sm font-sans text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </div>
              )}

              {authMode === 'signup' && (
                <label className="sm:col-span-2 flex items-start gap-3 font-sans text-xs text-nous-subtle cursor-pointer">
                  <input type="checkbox" checked={wantsUpdates} disabled={isSubmitting}
                    onChange={event => setWantsUpdates(event.target.checked)} className="mt-0.5 accent-[#109E6C]" />
                  <span>Email me Mimi news, releases, and occasional updates (optional).
                    Unsubscribe at any time. No extra confirmation needed.</span>
                </label>
              )}

              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="font-sans text-xs text-nous-subtle">
                  {authMode === 'reset'
                    ? 'We will email you a secure password reset link via Firebase Authentication.'
                    : authMode === 'signup'
                      ? 'A verification link will be emailed right after account creation.'
                      : 'Sign in with your email and password to restore your saved Identity Vault.'}
                </p>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white text-xs font-sans font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
                  <span>
                    {isSubmitting
                      ? 'Working…'
                      : authMode === 'signin'
                        ? 'Sign In'
                        : authMode === 'signup'
                          ? 'Create Account'
                          : 'Send Reset Link'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : (
        /* ===================================================================
           SIGNED-IN FLOW: Email Status + Password Reset / Change / Email Update
           =================================================================== */
        <div className="space-y-6">
          {/* Clean Unboxed Account Summary */}
          <dl className="grid sm:grid-cols-3 gap-4 border-b border-nous-border/50 pb-5">
            <div className="space-y-1">
              <dt className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Account Email
              </dt>
              <dd className="font-sans text-sm font-medium text-nous-text break-all">
                {user?.email || 'Not provided'}
              </dd>
              <dd className="font-sans text-xs text-nous-subtle flex flex-wrap items-center gap-2">
                <span
                  className={
                    user?.emailVerified
                      ? 'text-[#0D7A53] dark:text-[#109E6C]'
                      : 'text-amber-700 dark:text-amber-300'
                  }
                >
                  {user?.emailVerified ? 'Verified' : 'Verification pending'}
                </span>
                {!user?.emailVerified && user?.email && (
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={isResendingVerify}
                    className="underline text-nous-text hover:text-[#109E6C] cursor-pointer disabled:opacity-50"
                  >
                    {isResendingVerify ? 'Sending…' : 'Resend link'}
                  </button>
                )}
              </dd>
            </div>

            <div className="space-y-1">
              <dt className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Sign-In Method
              </dt>
              <dd className="font-sans text-sm font-medium text-nous-text">
                {providerSummary || 'Cloud Account'}
              </dd>
              <dd className="font-sans text-xs text-nous-subtle">
                {hasGoogleProvider && !hasPasswordProvider
                  ? 'Managed via Google Sign-In'
                  : 'Secured via Firebase Auth'}
              </dd>
            </div>

            <div className="space-y-1">
              <dt className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                Archive Sync
              </dt>
              <dd className="font-sans text-sm font-medium text-nous-text">
                {!user?.emailVerified
                  ? 'Verify Email to Sync'
                  : syncStatus === 'synced' || lastFullSyncReport?.ok
                    ? 'Synced Across Devices'
                    : syncStatus === 'failed'
                      ? 'Sync Interrupted'
                      : 'Syncing to Cloud'}
              </dd>
              <dd className="font-mono text-[11px] text-nous-subtle truncate">
                {lastFullSyncReport?.syncedAt
                  ? `Synced ${new Date(lastFullSyncReport.syncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : `ID: ${user?.uid.slice(0, 14)}…`}
              </dd>
            </div>
          </dl>

          {/* Action Bar for Cross-Device Sync & Account Security */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSyncDeviceToAccount}
              disabled={isSyncingDevice}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white text-xs font-sans font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {isSyncingDevice ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <RefreshCw size={13} />
              )}
              <span>{isSyncingDevice ? 'Syncing Device…' : 'Sync This Device to Account'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSecurityTool(securityTool === 'reset_password' ? 'none' : 'reset_password');
                setNotice(null);
              }}
              className={`px-4 py-2 rounded-xl border text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                securityTool === 'reset_password'
                  ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#109E6C]'
                  : 'border-nous-border bg-nous-base/60 text-nous-text hover:border-nous-text'
              }`}
            >
              Reset Password via Email
            </button>

            {hasPasswordProvider && (
              <button
                type="button"
                onClick={() => {
                  setSecurityTool(securityTool === 'change_password' ? 'none' : 'change_password');
                  setNotice(null);
                }}
                className={`px-4 py-2 rounded-xl border text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  securityTool === 'change_password'
                    ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#109E6C]'
                    : 'border-nous-border bg-nous-base/60 text-nous-text hover:border-nous-text'
                }`}
              >
                Change Password
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSecurityTool(securityTool === 'change_email' ? 'none' : 'change_email');
                setNotice(null);
              }}
              className={`px-4 py-2 rounded-xl border text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                securityTool === 'change_email'
                  ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#109E6C]'
                  : 'border-nous-border bg-nous-base/60 text-nous-text hover:border-nous-text'
              }`}
            >
              Update Email Address
            </button>

            {!hasGoogleProvider ? (
              <button
                type="button"
                data-testid="vault-link-google-btn"
                onClick={handleGoogleContinue}
                disabled={isGoogleLoading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#747775]/40 bg-white text-[#1F1F1F] hover:bg-[#F8F9FA] text-xs font-sans font-semibold shadow-xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {isGoogleLoading ? (
                  <Loader2 size={13} className="animate-spin text-[#4285F4]" />
                ) : (
                  <GoogleLogoMark className="w-3.5 h-3.5" />
                )}
                <span>{isGoogleLoading ? 'Linking Google…' : 'Link Google Account'}</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="vault-connect-drive-btn"
                onClick={handleConnectGoogleDrive}
                disabled={isConnectingDrive}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                  hasDriveToken
                    ? 'border-[#109E6C]/50 bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#109E6C]'
                    : 'border-nous-border bg-nous-base/60 text-nous-text hover:border-nous-text'
                }`}
              >
                {isConnectingDrive ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <HardDrive size={13} />
                )}
                <span>
                  {isConnectingDrive
                    ? 'Connecting Drive…'
                    : hasDriveToken
                      ? 'Google Drive Connected'
                      : 'Connect Google Drive'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportPortableArchive}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-nous-border bg-nous-base/60 text-xs font-sans font-medium text-nous-text hover:border-nous-text transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download size={13} />
              <span>Export Archive JSON</span>
            </button>

            <button
              type="button"
              data-testid="vault-save-archive-drive-btn"
              onClick={handleSavePortableArchiveToDrive}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-nous-border bg-nous-base/60 text-xs font-sans font-medium text-nous-text hover:border-[#109E6C] hover:text-[#0D7A53] dark:hover:text-[#109E6C] transition-colors cursor-pointer whitespace-nowrap"
            >
              <HardDrive size={13} />
              <span>Save Archive to Drive</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSecurityTool(securityTool === 'delete_account' ? 'none' : 'delete_account');
                setNotice(null);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                securityTool === 'delete_account'
                  ? 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  : 'border-rose-500/40 bg-nous-base/60 text-rose-700 dark:text-rose-300 hover:border-rose-500'
              }`}
            >
              <Trash2 size={13} />
              <span>Delete Account</span>
            </button>
          </div>

          {/* Tool 1: Send Password Reset Email */}
          {securityTool === 'reset_password' && (
            <form
              onSubmit={handleSignedInResetPassword}
              className="p-5 rounded-2xl bg-nous-base/60 border border-nous-border space-y-4"
            >
              <div className="space-y-1">
                <h3 className="font-serif italic text-lg text-nous-text">Send Password Reset Link</h3>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  Receive a one-time link from Firebase Authentication to reset your password or add password sign-in to your email address.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="email"
                  value={resetEmailOverride}
                  onChange={(e) => setResetEmailOverride(e.target.value)}
                  placeholder="Account email"
                  required
                  className="flex-1 rounded-xl bg-nous-surface border border-nous-border px-3.5 py-2.5 text-sm font-sans text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white text-xs font-sans font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {isSubmitting ? 'Sending…' : 'Send Reset Link'}
                </button>
              </div>
            </form>
          )}

          {/* Tool 2: Change Password (Email/Password Accounts) */}
          {securityTool === 'change_password' && hasPasswordProvider && (
            <form
              onSubmit={handleChangePasswordSubmit}
              className="p-5 rounded-2xl bg-nous-base/60 border border-nous-border space-y-4"
            >
              <div className="space-y-1">
                <h3 className="font-serif italic text-lg text-nous-text">Change Password</h3>
                <p className="font-sans text-xs text-nous-subtle">
                  Confirm your current password, then choose a new password of at least 8 characters.
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  type="password"
                  autoComplete="current-password"
                  value={currentPasswordInput}
                  onChange={(e) => setCurrentPasswordInput(e.target.value)}
                  placeholder="Current password"
                  required
                  className="rounded-xl bg-nous-surface border border-nous-border px-3.5 py-2.5 text-sm font-sans text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
                <input
                  type="password"
                  autoComplete="new-password"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="New password (8+ chars)"
                  required
                  className="rounded-xl bg-nous-surface border border-nous-border px-3.5 py-2.5 text-sm font-sans text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirmNewPasswordInput}
                  onChange={(e) => setConfirmNewPasswordInput(e.target.value)}
                  placeholder="Confirm new password"
                  required
                  className="rounded-xl bg-nous-surface border border-nous-border px-3.5 py-2.5 text-sm font-sans text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white text-xs font-sans font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Updating…' : 'Update Password'}
                </button>
              </div>
            </form>
          )}

          {/* Tool 3: Update Account Email */}
          {securityTool === 'change_email' && (
            <form
              onSubmit={handleChangeEmailSubmit}
              className="p-5 rounded-2xl bg-nous-base/60 border border-nous-border space-y-4"
            >
              <div className="space-y-1">
                <h3 className="font-serif italic text-lg text-nous-text">Update Account Email</h3>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  A verification email will be sent to your new address. Your login email updates once you confirm that link.
                  {hasGoogleProvider && !hasPasswordProvider
                    ? ' You will be prompted to confirm with Google before sending the verification link.'
                    : ''}
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  autoComplete="email"
                  value={newEmailInput}
                  onChange={(e) => setNewEmailInput(e.target.value)}
                  placeholder="New email address"
                  required
                  className="rounded-xl bg-nous-surface border border-nous-border px-3.5 py-2.5 text-sm font-sans text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
                {hasPasswordProvider && (
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={currentPasswordInput}
                    onChange={(e) => setCurrentPasswordInput(e.target.value)}
                    placeholder="Current password to confirm"
                    required
                    className="rounded-xl bg-nous-surface border border-nous-border px-3.5 py-2.5 text-sm font-sans text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                )}
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white text-xs font-sans font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Sending Verification…' : 'Send Email Change Link'}
                </button>
              </div>
            </form>
          )}
          {/* Tool 4: Account Sovereignty — Recently-Authenticated, Idempotent Cascading Deletion */}
          {securityTool === 'delete_account' && (
            <div className="p-5 rounded-2xl bg-rose-500/5 border border-rose-500/30 space-y-4">
              <div className="space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-rose-700 dark:text-rose-300">
                  Account Sovereignty · Irreversible Action
                </p>
                <h3 className="font-serif italic text-lg text-nous-text">
                  Permanently Delete Mimi Account
                </h3>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  Deletes private Knowledge &amp; Edition records, revokes published editions and unlisted share tokens, purges stored media, invalidates Mimi keys and live session tickets, and cancels recurring subscriptions. Requires sign-in within the last 5 minutes.
                </p>
              </div>

              <div className="rounded-xl border border-nous-border/70 bg-nous-surface/70 p-3.5 space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                  Legally Required Retention Exceptions
                </p>
                <ul className="space-y-1.5 text-xs font-sans text-nous-subtle">
                  {ACCOUNT_DELETION_RETENTION_EXCEPTIONS.map((ex) => (
                    <li key={ex.id}>
                      <span className="font-medium text-nous-text">{ex.category}</span> ({ex.retentionPeriod}): {ex.scopeNote}
                    </li>
                  ))}
                </ul>
              </div>

              {deletionJob && (
                <div className="rounded-xl border border-nous-border bg-nous-base p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                      Deletion Job Status: {deletionJob.status}
                    </span>
                    {deletionJob.status === 'partial_failure' && (
                      <button
                        type="button"
                        onClick={() => handleRequestOrResumeDeletion('resume')}
                        disabled={isDeletingAccount}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-sans font-semibold hover:bg-rose-700 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw size={12} />
                        <span>Resume Deletion</span>
                      </button>
                    )}
                  </div>
                  <ul className="grid sm:grid-cols-2 gap-1.5 text-[11px] font-mono text-nous-subtle">
                    {deletionJob.steps.map((step) => (
                      <li key={step.name}>
                        [{step.status.toUpperCase()}] {step.name}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                <input
                  type="text"
                  value={deletionConfirmInput}
                  onChange={(e) => setDeletionConfirmInput(e.target.value)}
                  placeholder={`Type "${ACCOUNT_DELETION_CONFIRMATION_PHRASE}"`}
                  className="flex-1 rounded-xl bg-nous-surface border border-rose-500/40 px-3.5 py-2.5 text-xs font-mono text-nous-text focus:outline-none focus:border-rose-600"
                />
                <button
                  type="button"
                  onClick={() => handleRequestOrResumeDeletion('start')}
                  disabled={
                    isDeletingAccount ||
                    deletionConfirmInput.trim() !== ACCOUNT_DELETION_CONFIRMATION_PHRASE
                  }
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-sans font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {isDeletingAccount ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  <span>{isDeletingAccount ? 'Deleting…' : 'Confirm Permanent Deletion'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      <MailingListSignup key={user?.uid || 'guest'} email={!isGhost ? user?.email || '' : ''} />
    </section>
  );
};

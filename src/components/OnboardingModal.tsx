import React, { useState } from 'react';
import { useUser } from '../contexts/UserContext';
import { Loader2, Lock, LogIn, Mail, ShieldCheck, UserPlus, X } from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';
import { formatFirebaseAuthError } from '../services/firebase';
import { resolvePostAuthOnboardingAction } from '../utils/onboardingFlow';

export const OnboardingModal: React.FC<{ onClose?: () => void }> = ({ onClose }) => {
  const { user, login, loginWithEmail, registerWithEmail, resetPassword, ghostLogin } = useUser();

  const [authMode, setAuthMode] = useState<'google' | 'email_login' | 'email_signup'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const handleAuthSubmit = async (mode: 'google' | 'email' | 'ghost') => {
    setIsSubmitting(true);
    setStatusError(null);
    setStatusNotice(null);
    try {
      if (mode === 'ghost') {
        if (!user) {
          await ghostLogin();
        }
        onClose?.();
        return;
      }

      if (mode === 'google') {
        await login();
      } else {
        if (!email.trim() || !password) {
          setStatusError('Email and password are required.');
          return;
        }
        if (authMode === 'email_login') {
          await loginWithEmail(email.trim(), password);
        } else {
          await registerWithEmail(email.trim(), password);
        }
      }

      const postAuthAction = resolvePostAuthOnboardingAction({
        authAction: mode === 'google' ? 'google' : authMode,
      });
      if (postAuthAction === 'close_returning') {
        onClose?.();
      }
    } catch (err: any) {
      setStatusError(
        formatFirebaseAuthError(err) ||
          err?.message ||
          'Authentication could not complete; you can continue in Ghost Mode.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      setStatusError('Enter your email address first to receive a password reset link.');
      return;
    }
    setIsSubmitting(true);
    setStatusError(null);
    setStatusNotice(null);
    try {
      await resetPassword(email.trim());
      setStatusNotice(`Password reset link sent to ${email.trim()}.`);
    } catch (err: any) {
      setStatusError(
        formatFirebaseAuthError(err) || err?.message || 'Unable to send reset email.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-[250] bg-black/65 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="relative w-full max-w-md bg-nous-base text-nous-text border border-nous-border rounded-2xl p-5 sm:p-8 space-y-6 my-auto shadow-2xl">
        {/* Top Header Row — Wordmark & 44px Close Target */}
        <div className="flex items-center justify-between gap-3 border-b border-nous-border/60 pb-4">
          <div className="flex items-center gap-2.5 text-xs font-sans text-nous-subtle min-w-0">
            <MimiWordmark height={20} title={null} className="text-nous-text shrink-0" />
            <span aria-hidden="true">·</span>
            <span className="truncate font-mono text-[10px] uppercase tracking-[0.2em]">
              Sign In
            </span>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Sign In Modal"
              className="min-h-[44px] min-w-[44px] -mr-2 rounded-lg flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-nous-surface transition-colors shrink-0 cursor-pointer"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* SIGN IN & ACCOUNT ENTRY */}
        <div className="space-y-6" data-testid="onboarding-step-auth">
          <div className="space-y-1.5">
            <h2
              id="onboarding-title"
              className="font-serif text-3xl sm:text-4xl italic text-balance"
            >
              Sign In to Mimi
            </h2>
            <p className="font-sans text-sm text-nous-subtle leading-relaxed">
              Sign in with Google or Email to sync your archive, Public Stand, and preferences
              across devices.
            </p>
          </div>

          {statusError && (
            <div className="p-3 border border-rose-500/40 bg-rose-500/10 text-xs font-sans text-rose-700 dark:text-rose-300 rounded-xl">
              {statusError}
            </div>
          )}

          {statusNotice && (
            <div className="p-3 border border-emerald-500/40 bg-emerald-500/10 text-xs font-sans text-emerald-800 dark:text-emerald-300 rounded-xl">
              {statusNotice}
            </div>
          )}

          <div className="space-y-4">
            {/* Segmented Auth Mode Selector */}
            <div
              role="tablist"
              aria-label="Sign-in method"
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-nous-surface border border-nous-border"
            >
              {(
                [
                  { id: 'google', label: 'Google' },
                  { id: 'email_login', label: 'Email' },
                  { id: 'email_signup', label: 'Sign Up' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={authMode === m.id}
                  onClick={() => {
                    setAuthMode(m.id);
                    setStatusError(null);
                    setStatusNotice(null);
                  }}
                  className={`min-h-[40px] px-2 py-2 rounded-lg font-sans text-xs font-medium transition-colors whitespace-nowrap truncate cursor-pointer ${
                    authMode === m.id
                      ? 'bg-nous-base text-nous-text shadow-2xs font-semibold border border-nous-border/70'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {authMode === 'google' ? (
              <button
                type="button"
                data-testid="onboarding-google-signin-btn"
                onClick={() => void handleAuthSubmit('google')}
                disabled={isSubmitting}
                className="w-full min-h-[48px] py-3.5 px-5 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-semibold flex items-center justify-center gap-2.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isSubmitting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <ShieldCheck size={16} />
                )}
                <span>Continue with Google</span>
              </button>
            ) : (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAuthSubmit('email');
                }}
              >
                <div className="space-y-2.5">
                  <div className="relative">
                    <Mail
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-nous-subtle"
                      size={15}
                    />
                    <input
                      type="email"
                      aria-label="Email address"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setStatusError(null);
                      }}
                      placeholder="Email address"
                      className="w-full bg-nous-surface border border-nous-border rounded-xl pl-10 pr-4 py-3 font-sans text-sm text-nous-text focus:outline-none focus:border-nous-text"
                    />
                  </div>
                  <div className="relative">
                    <Lock
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-nous-subtle"
                      size={15}
                    />
                    <input
                      type="password"
                      aria-label="Password"
                      autoComplete={
                        authMode === 'email_login' ? 'current-password' : 'new-password'
                      }
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setStatusError(null);
                      }}
                      placeholder="Password"
                      className="w-full bg-nous-surface border border-nous-border rounded-xl pl-10 pr-4 py-3 font-sans text-sm text-nous-text focus:outline-none focus:border-nous-text"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  data-testid="onboarding-email-submit-btn"
                  disabled={isSubmitting}
                  className="w-full min-h-[48px] py-3.5 px-5 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-semibold flex items-center justify-center gap-2.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {isSubmitting ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : authMode === 'email_login' ? (
                    <LogIn size={16} />
                  ) : (
                    <UserPlus size={16} />
                  )}
                  <span>{authMode === 'email_login' ? 'Sign In' : 'Create Account'}</span>
                </button>

                {authMode === 'email_login' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handlePasswordReset()}
                      disabled={isSubmitting}
                      className="font-sans text-xs text-nous-subtle hover:text-nous-text underline underline-offset-4 cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                )}
              </form>
            )}

            <button
              type="button"
              data-testid="onboarding-ghost-mode-btn"
              onClick={() => void handleAuthSubmit('ghost')}
              disabled={isSubmitting}
              className="w-full min-h-[44px] py-3 px-5 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text hover:border-nous-text font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Continue in Ghost Mode (Local Session)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

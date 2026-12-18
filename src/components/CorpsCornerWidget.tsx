import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  Mail,
  Send,
  X,
} from 'lucide-react';
import { useUser } from '../contexts/UserContext';

export type CorpsCornerEmblem = 'spider' | 'ghost' | 'swan';
type DispatchKind = 'bug' | 'note';

const CORPS_RECIPIENT = 'mimiyou@dotmail.com';
const EMBLEM_STORAGE_KEY = 'mimi_corps_corner_emblem_v1';

interface CorpsCornerWidgetProps {
  currentChamber?: string;
}

const SpiderMark: React.FC<{ size?: number; className?: string }> = ({
  size = 20,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.45"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {/* Fine silk thread */}
    <path d="M12 1.75V6.2" strokeOpacity="0.55" />
    {/* Head / cephalothorax */}
    <circle cx="12" cy="8.5" r="2.1" fill="currentColor" fillOpacity="0.14" />
    {/* Slender abdomen */}
    <ellipse cx="12" cy="14.7" rx="3.1" ry="4.1" fill="currentColor" fillOpacity="0.12" />
    {/* Upper legs */}
    <path d="M10.1 8.6L6.6 5.4L4.2 7.2" />
    <path d="M13.9 8.6L17.4 5.4L19.8 7.2" />
    {/* Mid-upper legs */}
    <path d="M9.6 10.7L5.4 9.5L3.1 11.8" />
    <path d="M14.4 10.7L18.6 9.5L20.9 11.8" />
    {/* Mid-lower legs */}
    <path d="M9.2 13.4L5.2 14.3L3.4 16.9" />
    <path d="M14.8 13.4L18.8 14.3L20.6 16.9" />
    {/* Hind legs */}
    <path d="M9.7 16.2L6.6 18.6L5.5 21.3" />
    <path d="M14.3 16.2L17.4 18.6L18.5 21.3" />
  </svg>
);

const GhostMark: React.FC<{ size?: number; className?: string }> = ({
  size = 20,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.45"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12 3.2C7.8 3.2 5.2 6.2 5.2 10.4V19.2C5.2 20.1 6.2 20.6 6.9 20L8.8 18.4C9.4 17.9 10.2 17.9 10.8 18.4L11.5 19C11.8 19.3 12.2 19.3 12.5 19L13.2 18.4C13.8 17.9 14.6 17.9 15.2 18.4L17.1 20C17.8 20.6 18.8 20.1 18.8 19.2V10.4C18.8 6.2 16.2 3.2 12 3.2Z"
      fill="currentColor"
      fillOpacity="0.1"
    />
    <ellipse cx="9.6" cy="10.6" rx="0.85" ry="1.25" fill="currentColor" stroke="none" />
    <ellipse cx="14.4" cy="10.6" rx="0.85" ry="1.25" fill="currentColor" stroke="none" />
  </svg>
);

const SwanMark: React.FC<{ size?: number; className?: string }> = ({
  size = 20,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.45"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {/* Graceful S-neck, crown, and floating body */}
    <path
      d="M7.6 7.4C6.8 6.4 7.4 4.5 9.1 4.4C10.7 4.3 11.4 5.7 10.7 7.3C10 8.9 8.7 10.4 9.2 12.4C9.5 13.5 10.6 14 11.9 13.7C13.6 13.3 15.8 11.8 18.4 11.6C19.2 11.5 19.8 12.2 19.4 13C18.3 15.3 15.9 17.5 11.8 17.5C8.3 17.5 5.9 16.1 5.4 14.2C5.1 13.1 6.1 12.2 7.2 12.4"
      fill="currentColor"
      fillOpacity="0.1"
    />
    {/* Delicate beak */}
    <path d="M7.3 5.5L5.2 6.2" />
    {/* Folded wing contour */}
    <path d="M11.6 14.9C13.4 14.5 15.3 13.5 16.9 12.7" strokeOpacity="0.7" />
    {/* Quiet water hairline */}
    <path d="M4.2 19.8C7.4 20.5 16.6 20.5 19.8 19.8" strokeOpacity="0.55" />
  </svg>
);

export const CorpsEmblemIcon: React.FC<{
  emblem: CorpsCornerEmblem;
  size?: number;
  className?: string;
}> = ({ emblem, size = 20, className = '' }) => {
  if (emblem === 'ghost') return <GhostMark size={size} className={className} />;
  if (emblem === 'swan') return <SwanMark size={size} className={className} />;
  return <SpiderMark size={size} className={className} />;
};

function readSavedEmblemPreference(): CorpsCornerEmblem | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(EMBLEM_STORAGE_KEY);
    if (raw === 'spider' || raw === 'ghost' || raw === 'swan') return raw;
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function buildMailtoHref(subject: string, body: string): string {
  const params = new URLSearchParams();
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  return `mailto:${CORPS_RECIPIENT}?${params.toString().replace(/\+/g, '%20')}`;
}

export const CorpsCornerWidget: React.FC<CorpsCornerWidgetProps> = ({
  currentChamber,
}) => {
  const { user, profile, activeTier, isAdminCurator, isPrivilegedCurator } = useUser();

  const isSubscribed = useMemo(
    () =>
      activeTier === 'corps' ||
      activeTier === 'atelier' ||
      activeTier === 'patron' ||
      Boolean(isAdminCurator || isPrivilegedCurator),
    [activeTier, isAdminCurator, isPrivilegedCurator]
  );

  const [savedPref, setSavedPref] = useState<CorpsCornerEmblem | null>(() =>
    readSavedEmblemPreference()
  );

  // Non-subscribers always wear The Corps Spider; subscribers unlock Ghost & Swan (defaulting to Swan if unset)
  const activeEmblem: CorpsCornerEmblem = useMemo(() => {
    if (!isSubscribed) return 'spider';
    if (savedPref === 'ghost' || savedPref === 'swan' || savedPref === 'spider') {
      return savedPref;
    }
    return 'swan';
  }, [isSubscribed, savedPref]);

  const [isOpen, setIsOpen] = useState(false);
  const [kind, setKind] = useState<DispatchKind>('bug');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [recentError, setRecentError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedDispatch, setCopiedDispatch] = useState(false);
  const [lockedHint, setLockedHint] = useState<string | null>(null);
  const [resultState, setResultState] = useState<{
    tone: 'ok' | 'fallback' | 'error';
    text: string;
    mailtoHref?: string;
    formattedBody?: string;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user?.email && !senderEmail) {
      setSenderEmail(user.email);
    }
  }, [user?.email, senderEmail]);

  // Quietly capture the latest unhandled browser error so bug reports carry real diagnostic context
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleWindowError = (event: ErrorEvent) => {
      const msg = event?.message || event?.error?.message;
      if (typeof msg === 'string' && msg.trim()) {
        setRecentError(msg.trim().slice(0, 400));
      }
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event?.reason;
      const msg =
        typeof reason === 'string'
          ? reason
          : reason instanceof Error
          ? reason.message
          : '';
      if (msg.trim()) {
        setRecentError(msg.trim().slice(0, 400));
      }
    };
    window.addEventListener('error', handleWindowError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleWindowError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  // Close on Escape or outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen]);

  const handleSelectEmblem = (next: CorpsCornerEmblem) => {
    if (!isSubscribed && next !== 'spider') {
      setLockedHint(
        `${next === 'ghost' ? 'Ghost' : 'Swan'} is a subscriber corner mark. Subscribe to unlock Ghost & Swan.`
      );
      return;
    }
    setLockedHint(null);
    setSavedPref(next);
    try {
      window.localStorage.setItem(EMBLEM_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  };

  const handleOpenSubscribe = () => {
    setIsOpen(false);
    window.dispatchEvent(new CustomEvent('mimi:open-patronage', { detail: { tab: 'plans' } }));
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CORPS_RECIPIENT);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Ignore clipboard unavailability
    }
  };

  const handleCopyDispatch = async (body: string) => {
    try {
      await navigator.clipboard.writeText(body);
      setCopiedDispatch(true);
      setTimeout(() => setCopiedDispatch(false), 1800);
    } catch {
      // Ignore clipboard unavailability
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMessage = message.trim();
    if (!cleanMessage || isSending) return;

    setIsSending(true);
    setResultState(null);

    const pagePath =
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`
        : '';

    const payload = {
      kind,
      emblem: activeEmblem,
      subject: subject.trim(),
      message: cleanMessage,
      senderEmail: senderEmail.trim(),
      senderHandle: profile?.handle || '',
      chamber: includeContext ? currentChamber || '' : '',
      pagePath: includeContext ? pagePath : '',
      recentError: includeContext && kind === 'bug' ? recentError || '' : '',
      website: honeypot,
    };

    try {
      const response = await fetch('/api/corps/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || data?.ok === false) {
        const fallbackSubject = `${kind === 'bug' ? '[The Corps · Bug]' : '[The Corps · Note]'} ${
          subject.trim() || 'Message from Mimi.you'
        }`;
        setResultState({
          tone: 'error',
          text:
            data?.error ||
            `Could not send automatically. You can send directly to ${CORPS_RECIPIENT} below.`,
          mailtoHref: buildMailtoHref(fallbackSubject, cleanMessage),
          formattedBody: cleanMessage,
        });
        return;
      }

      if (data?.delivered === 'email' || data?.delivered === 'queued') {
        setResultState({
          tone: 'ok',
          text: data.message || `Sent to ${CORPS_RECIPIENT}.`,
        });
        setSubject('');
        setMessage('');
      } else {
        const mailtoSubject =
          typeof data?.subject === 'string'
            ? data.subject
            : `${kind === 'bug' ? '[The Corps · Bug]' : '[The Corps · Note]'} ${
                subject.trim() || 'Message from Mimi.you'
              }`;
        const mailtoBody =
          typeof data?.body === 'string' ? data.body : cleanMessage;
        setResultState({
          tone: 'fallback',
          text:
            data?.message ||
            `Ready for ${CORPS_RECIPIENT} — open in your mail app or copy below to send.`,
          mailtoHref: buildMailtoHref(mailtoSubject, mailtoBody),
          formattedBody: mailtoBody,
        });
      }
    } catch {
      const fallbackSubject = `${kind === 'bug' ? '[The Corps · Bug]' : '[The Corps · Note]'} ${
        subject.trim() || 'Message from Mimi.you'
      }`;
      setResultState({
        tone: 'fallback',
        text: `Ready to email ${CORPS_RECIPIENT} directly from your mail app.`,
        mailtoHref: buildMailtoHref(fallbackSubject, cleanMessage),
        formattedBody: cleanMessage,
      });
    } finally {
      setIsSending(false);
    }
  };

  const emblemTitle =
    activeEmblem === 'ghost'
      ? 'The Corps · Ghost'
      : activeEmblem === 'swan'
      ? 'The Corps · Swan'
      : 'The Corps · Bug & Notes';

  return (
    <div
      ref={containerRef}
      data-testid="corps-corner-widget"
      className={`no-print fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] sm:bottom-5 left-4 sm:left-5 z-40 transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isOpen ? '' : "[[data-mimi-nav-hidden='true']_&]:translate-y-12 sm:[[data-mimi-nav-hidden='true']_&]:translate-y-0"
      }`}
    >
      {/* Dispatch Popover */}
      {isOpen && (
        <section
          role="dialog"
          aria-label="The Corps — Report a bug or send a note"
          data-testid="corps-dispatch-popover"
          className="mb-3 w-[calc(100vw-2rem)] sm:w-[392px] max-h-[min(78vh,620px)] overflow-y-auto rounded-2xl border border-nous-border/80 bg-[#FBF9F5]/98 dark:bg-[#161514]/98 text-nous-text shadow-xl backdrop-blur-md p-5 space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-nous-border/60">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                <CorpsEmblemIcon emblem={activeEmblem} size={13} />
                <span>The Corps</span>
                <span aria-hidden="true" className="text-nous-border">
                  ·
                </span>
                <span className="text-nous-subtle font-normal normal-case tracking-normal truncate">
                  {CORPS_RECIPIENT}
                </span>
              </div>
              <h2
                style={{ textWrap: 'balance' }}
                className="font-serif italic text-2xl text-nous-text leading-tight"
              >
                Bugs, notes, or anything for Ava
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close The Corps"
              className="p-1.5 rounded-lg text-nous-subtle hover:text-nous-text hover:bg-nous-surface transition-colors cursor-pointer shrink-0"
            >
              <X size={15} />
            </button>
          </div>

          {/* Mode Selector (Bug Report vs. General Note) */}
          <div
            role="tablist"
            aria-label="Message type"
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-nous-base border border-nous-border/70"
          >
            <button
              type="button"
              role="tab"
              aria-selected={kind === 'bug'}
              onClick={() => {
                setKind('bug');
                setResultState(null);
              }}
              className={`py-2 px-3 rounded-lg font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                kind === 'bug'
                  ? 'bg-nous-surface text-nous-text shadow-2xs border border-nous-border/60'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              Report a Bug
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={kind === 'note'}
              onClick={() => {
                setKind('note');
                setResultState(null);
              }}
              className={`py-2 px-3 rounded-lg font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                kind === 'note'
                  ? 'bg-nous-surface text-nous-text shadow-2xs border border-nous-border/60'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              Send a Note
            </button>
          </div>

          {/* Dispatch Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Hidden honeypot field */}
            <input
              type="text"
              name="website"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="sr-only"
            />

            <div className="space-y-1">
              <label
                htmlFor="corps-subject-input"
                className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle"
              >
                {kind === 'bug' ? 'What went wrong? (optional)' : 'Subject (optional)'}
              </label>
              <input
                id="corps-subject-input"
                type="text"
                maxLength={160}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={
                  kind === 'bug'
                    ? 'e.g. Picture didn’t save in Doll Cabinet'
                    : 'e.g. Hi Ava / idea / love note'
                }
                className="w-full rounded-xl border border-nous-border/80 bg-white dark:bg-[#11100F] px-3 py-2 text-xs font-sans text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#0D7A53] transition-colors"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="corps-message-input"
                  className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle"
                >
                  {kind === 'bug' ? 'Details' : 'Message'}
                </label>
                <span className="font-mono text-[10px] tabular-nums text-nous-subtle/80">
                  {message.length}/3000
                </span>
              </div>
              <textarea
                id="corps-message-input"
                required
                rows={4}
                maxLength={3000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  kind === 'bug'
                    ? 'Tell us what you clicked and what happened—goes straight to mimiyou@dotmail.com.'
                    : 'Write anything you want to send to mimiyou@dotmail.com...'
                }
                className="w-full rounded-xl border border-nous-border/80 bg-white dark:bg-[#11100F] px-3 py-2.5 text-xs font-sans text-nous-text placeholder:text-nous-subtle/70 leading-relaxed focus:outline-none focus:border-[#0D7A53] transition-colors resize-y"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="corps-reply-email"
                className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle"
              >
                Your email for replies (optional)
              </label>
              <input
                id="corps-reply-email"
                type="email"
                maxLength={254}
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-nous-border/80 bg-white dark:bg-[#11100F] px-3 py-2 text-xs font-sans text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#0D7A53] transition-colors"
              />
            </div>

            {kind === 'bug' && (
              <label className="flex items-start gap-2.5 text-xs text-nous-subtle cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={includeContext}
                  onChange={(e) => setIncludeContext(e.target.checked)}
                  className="mt-0.5 rounded border-nous-border accent-[#0D7A53]"
                />
                <span className="leading-snug">
                  Include current chamber{currentChamber ? ` (${currentChamber})` : ''}
                  {recentError ? ' & latest browser error trace' : ' & page path'}
                </span>
              </label>
            )}

            {kind === 'bug' && includeContext && recentError && (
              <div className="rounded-xl border border-nous-border/70 bg-nous-base/70 px-3 py-2 font-mono text-[10px] text-nous-subtle line-clamp-2">
                Last error: {recentError}
              </div>
            )}

            {/* Status / Delivery Feedback */}
            {resultState && (
              <div
                role="status"
                className={`rounded-xl border px-3 py-2.5 text-xs space-y-2 ${
                  resultState.tone === 'ok'
                    ? 'border-[#0D7A53]/35 bg-[#0D7A53]/10 text-[#0D7A53] dark:text-emerald-300'
                    : resultState.tone === 'error'
                    ? 'border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300'
                    : 'border-nous-border bg-nous-base text-nous-text'
                }`}
              >
                <p className="leading-relaxed">{resultState.text}</p>
                {resultState.mailtoHref && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <a
                      href={resultState.mailtoHref}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-nous-text text-nous-base font-sans text-[11px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
                    >
                      <Mail size={12} />
                      <span>Open in Mail App</span>
                      <ExternalLink size={11} />
                    </a>
                    {resultState.formattedBody && (
                      <button
                        type="button"
                        onClick={() => void handleCopyDispatch(resultState.formattedBody!)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-nous-border bg-nous-surface text-nous-text font-sans text-[11px] font-medium hover:border-nous-text transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {copiedDispatch ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedDispatch ? 'Copied' : 'Copy Message'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="submit"
                disabled={isSending || !message.trim()}
                data-testid="corps-dispatch-submit-btn"
                className="flex-1 min-h-[40px] px-4 py-2 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-45 transition-opacity cursor-pointer whitespace-nowrap"
              >
                {isSending ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send size={13} />
                    <span>Send to mimiyou@dotmail.com</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Quiet Direct Email Row */}
          <div className="flex items-center justify-between gap-2 text-[11px] text-nous-subtle pt-1">
            <a
              href={`mailto:${CORPS_RECIPIENT}`}
              className="hover:text-nous-text underline underline-offset-4 transition-colors truncate"
            >
              Email {CORPS_RECIPIENT} directly
            </a>
            <button
              type="button"
              onClick={() => void handleCopyEmail()}
              className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedEmail ? <Check size={11} className="text-[#0D7A53]" /> : <Copy size={11} />}
              <span>{copiedEmail ? 'Copied' : 'Copy email'}</span>
            </button>
          </div>

          {/* Corner Emblem Selector: Spider (Default) · Ghost & Swan (Subscribers) */}
          <div className="pt-3 border-t border-nous-border/60 space-y-2.5">
            <div className="flex items-baseline justify-between gap-2 text-[10.5px]">
              <span className="font-mono uppercase tracking-[0.16em] text-nous-subtle">
                Corner Mark
              </span>
              <span className="font-sans text-nous-subtle">
                {isSubscribed
                  ? 'Subscriber marks unlocked'
                  : 'Subscribe for Ghost & Swan'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'spider', label: 'Spider', subscriberOnly: false },
                  { id: 'ghost', label: 'Ghost', subscriberOnly: true },
                  { id: 'swan', label: 'Swan', subscriberOnly: true },
                ] as const
              ).map((option) => {
                const locked = option.subscriberOnly && !isSubscribed;
                const selected = activeEmblem === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    data-testid={`corps-emblem-${option.id}`}
                    aria-pressed={selected}
                    onClick={() => handleSelectEmblem(option.id)}
                    className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-sans flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'border-[#0D7A53] bg-[#0D7A53]/10 text-nous-text font-medium'
                        : locked
                        ? 'border-nous-border/60 bg-nous-base/50 text-nous-subtle hover:border-nous-border'
                        : 'border-nous-border/80 bg-nous-base/60 text-nous-subtle hover:text-nous-text hover:border-nous-text/50'
                    }`}
                  >
                    <CorpsEmblemIcon emblem={option.id} size={15} />
                    <span>{option.label}</span>
                    {locked && <Lock size={10} className="opacity-65 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {lockedHint && !isSubscribed && (
              <div className="flex items-center justify-between gap-3 pt-1 text-xs">
                <span className="text-nous-subtle leading-snug">{lockedHint}</span>
                <button
                  type="button"
                  onClick={handleOpenSubscribe}
                  className="font-sans text-xs font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Subscribe
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Corner Icon Trigger Button */}
      <button
        type="button"
        data-testid="corps-corner-trigger"
        data-emblem={activeEmblem}
        aria-expanded={isOpen}
        aria-label={`${emblemTitle} — Report a bug or message ${CORPS_RECIPIENT}`}
        title={`${emblemTitle} · Message ${CORPS_RECIPIENT}`}
        onClick={() => {
          setIsOpen((prev) => !prev);
          setLockedHint(null);
        }}
        className={`w-11 h-11 rounded-full border shadow-md backdrop-blur-md flex items-center justify-center transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A53] focus-visible:ring-offset-2 ${
          isOpen
            ? 'bg-nous-text text-nous-base border-nous-text scale-[1.03]'
            : 'bg-[#FBF9F5]/95 dark:bg-[#161514]/95 text-nous-text border-nous-border/85 hover:border-[#0D7A53] hover:scale-[1.04]'
        }`}
      >
        <CorpsEmblemIcon emblem={activeEmblem} size={20} />
      </button>
    </div>
  );
};

export default CorpsCornerWidget;

import React, { useState } from 'react';
import {
  AudiencePermission,
  ZineMetadata,
} from '../types';
import {
  circulateZineDraft,
  CirculatedPublicationSnapshot,
} from '../services/publication';
import {
  X,
  Check,
  Copy,
  Lock,
  Link2,
  Globe,
  ExternalLink,
  Share2,
} from 'lucide-react';

interface CirculateModalProps {
  isOpen: boolean;
  onClose: () => void;
  zine: ZineMetadata | any;
  authorHandle?: string;
  onSuccess?: (snapshot: CirculatedPublicationSnapshot) => void;
}

type CirculateMode = 'proscenium' | 'unlisted' | 'private';

const AUDIENCE_OPTIONS: Array<{
  id: CirculateMode;
  code: string;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ReactNode;
  badge: string;
}> = [
  {
    id: 'proscenium',
    code: '01',
    title: 'Proscenium // Public',
    subtitle: 'Public Stage & Shareable Link',
    description:
      'Pushes this edition live onto the Proscenium stage with a public /z/… link for outside sharing (your unlisted link also stays active).',
    icon: <Globe size={15} className="text-[#109E6C]" />,
    badge: 'PROSCENIUM PUBLIC',
  },
  {
    id: 'unlisted',
    code: '02',
    title: 'Unlisted // Share Link',
    subtitle: 'Always-Accessible Private URL',
    description:
      'Creates a permanent /s/… link anyone with the URL can open on any device or browser — hidden from the Proscenium stage & search engines.',
    icon: <Link2 size={15} className="text-blue-600" />,
    badge: 'UNLISTED LINK',
  },
  {
    id: 'private',
    code: '03',
    title: 'Private // Pocket',
    subtitle: 'Author Vault Only',
    description:
      'Revokes all public and unlisted links immediately. Visible only inside your own signed-in archive.',
    icon: <Lock size={15} className="text-nous-subtle" />,
    badge: 'PRIVATE VAULT',
  },
];

export const CirculateModal: React.FC<CirculateModalProps> = ({
  isOpen,
  onClose,
  zine,
  authorHandle = 'subject_01',
  onSuccess,
}) => {
  const [selectedAudience, setSelectedAudience] = useState<CirculateMode>(() => {
    if (zine?.visibility === 'unlisted') return 'unlisted';
    if (zine?.visibility === 'private' && zine?.isPublic === false) return 'proscenium';
    return 'proscenium';
  });
  const [allowAnnotations, setAllowAnnotations] = useState(true);
  const [curatorialNote, setCuratorialNote] = useState('');
  const [publishedSnapshot, setPublishedSnapshot] = useState<CirculatedPublicationSnapshot | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedUnlisted, setCopiedUnlisted] = useState(false);

  const [publishError, setPublishError] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);

  if (!isOpen) return null;

  const handlePublish = async () => {
    setIsPublishing(true);
    setPublishError('');
    try {
      const snapshot = await circulateZineDraft(
        zine,
        selectedAudience as AudiencePermission | 'unlisted',
        {
          authorHandle,
          allowAnnotations,
          curatorialNote: curatorialNote.trim() || undefined,
          sourceType: 'issue',
        }
      );
      setPublishedSnapshot(snapshot);
      if (onSuccess) onSuccess(snapshot);
    } catch (error) {
      setPublishError(error instanceof Error ? error.message : 'Circulation was not confirmed.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCopy = async (url?: string, isUnlisted = false) => {
    const target = url || publishedSnapshot?.publishedUrl;
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target);
      if (isUnlisted) {
        setCopiedUnlisted(true);
        setTimeout(() => setCopiedUnlisted(false), 2000);
      } else {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      }
    } catch {}
  };

  const handleNativeShare = async () => {
    if (!publishedSnapshot?.publishedUrl) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${publishedSnapshot.title} — Mimi::you`,
          text: curatorialNote.trim() || `Read "${publishedSnapshot.title}" on Mimi::you`,
          url: publishedSnapshot.publishedUrl,
        });
        return;
      } catch {}
    }
    await handleCopy(publishedSnapshot.publishedUrl, false);
  };

  const handleOpenLiveReader = () => {
    if (!publishedSnapshot?.publishedUrl) return;
    try {
      const parsed = new URL(publishedSnapshot.publishedUrl);
      onClose();
      window.history.pushState({}, '', `${parsed.pathname}${parsed.search}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    } catch {}
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl sm:rounded-3xl bg-[#FBF9F5] dark:bg-zinc-900 border border-nous-border shadow-2xl p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-nous-border/60 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#0D7A53] font-semibold">
                MIMI::YOU // PUBLICATION CONTROL ↗
              </span>
            </div>
            <h2 className="font-serif italic text-2xl sm:text-3xl text-nous-text">
              Circulate &amp; Push to Proscenium
            </h2>
            <p className="font-sans text-xs text-nous-subtle">
              Publish live to the Proscenium stage, generate an always-accessible unlisted link, or pull back to private.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/5 text-nous-subtle"
          >
            <X size={16} />
          </button>
        </div>

        {/* Selected Issue Preview Card */}
        <div className="p-3.5 rounded-xl bg-white dark:bg-zinc-800/80 border border-nous-border flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="font-mono text-[9px] uppercase text-nous-subtle block">
              TARGET EDITION
            </span>
            <span className="font-serif italic text-base text-nous-text truncate block">
              {zine.title || zine.content?.zineTitle || 'Untitled Specimen'}
            </span>
          </div>
          <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] px-2.5 py-1 rounded-full bg-[#E6F7F0] shrink-0">
            @{authorHandle.replace(/^@+/, '')}
          </span>
        </div>

        {/* Audience Selection */}
        <div className="space-y-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle block font-semibold">
            SELECT DISTRIBUTION MODE
          </span>

          <div className="grid grid-cols-1 gap-2.5">
            {AUDIENCE_OPTIONS.map((opt) => {
              const active = selectedAudience === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isPublishing}
                  onClick={() => {
                    setSelectedAudience(opt.id);
                    setPublishedSnapshot(null);
                    setPublishError('');
                  }}
                  className={`p-3.5 rounded-2xl border text-left space-y-1.5 transition-all cursor-pointer ${
                    active
                      ? 'border-[#109E6C] bg-[#E6F7F0]/40 shadow-xs ring-1 ring-[#109E6C]/30'
                      : 'border-nous-border bg-white dark:bg-zinc-800/80 hover:border-nous-text'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {opt.icon}
                      <span className="font-mono text-[9px] uppercase tracking-wider font-semibold">
                        {opt.code} // {opt.badge}
                      </span>
                    </div>
                    {active && <Check size={13} className="text-[#109E6C]" />}
                  </div>

                  <div>
                    <h3 className="font-serif italic text-sm text-nous-text leading-snug">
                      {opt.title}
                    </h3>
                    <p className="font-sans text-[11px] text-nous-subtle leading-relaxed pt-0.5">
                      {opt.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Options */}
        <div className="space-y-4 pt-2 border-t border-nous-border/60">
          <label className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-zinc-800/60 border border-nous-border cursor-pointer">
            <div className="space-y-0.5">
              <span className="font-sans text-xs font-semibold text-nous-text block">
                Allow Reader&apos;s Margin Annotations (§)
              </span>
              <span className="font-sans text-[10px] text-nous-subtle block">
                Permits readers to attach linked context notes and reflections.
              </span>
            </div>
            <input
              type="checkbox"
              checked={allowAnnotations}
              onChange={(e) => setAllowAnnotations(e.target.checked)}
              className="accent-[#109E6C] w-4 h-4 cursor-pointer"
            />
          </label>

          <div className="space-y-1.5">
            <label className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block">
              Curatorial Transmission Note (Optional)
            </label>
            <input
              type="text"
              value={curatorialNote}
              onChange={(e) => setCuratorialNote(e.target.value)}
              placeholder="e.g. For discussion in tomorrow's salon or archive review..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-800 border border-nous-border font-serif text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
            />
          </div>
        </div>

        {/* Error Banner */}
        {publishError && (
          <p
            role="alert"
            className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200"
          >
            {publishError}
          </p>
        )}

        {/* Published Success Banner */}
        {publishedSnapshot && (
          <div className="p-4 rounded-2xl bg-[#E6F7F0] border border-[#109E6C]/50 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] font-bold flex items-center gap-1.5">
                <Check size={12} />
                <span>
                  {publishedSnapshot.visibility === 'public'
                    ? 'LIVE ON PROSCENIUM'
                    : publishedSnapshot.visibility === 'unlisted'
                    ? 'UNLISTED LINK ACTIVE'
                    : 'REVOKED TO PRIVATE'}
                </span>
              </span>
              <span className="font-mono text-[9px] text-nous-subtle uppercase">
                {publishedSnapshot.visibility || publishedSnapshot.audience}
              </span>
            </div>

            <p className="font-serif italic text-xs text-nous-text">
              {publishedSnapshot.visibility === 'private'
                ? 'External public and unlisted links have been revoked. Your edition remains safely in your private archive.'
                : 'Edition is live across devices and outside browsers. Private notes and Studio worktable states stay hidden.'}
            </p>

            {publishedSnapshot.publishedUrl && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={publishedSnapshot.publishedUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-white font-mono text-[10px] text-nous-text border border-[#109E6C]/30"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy(publishedSnapshot.publishedUrl, false)}
                    className="px-3 py-1.5 rounded-lg bg-[#109E6C] text-white font-mono text-[9px] uppercase tracking-wider font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedLink ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                {publishedSnapshot.visibility === 'public' && publishedSnapshot.unlistedUrl && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/80 border border-[#109E6C]/20">
                    <span className="font-mono text-[9.5px] text-nous-subtle truncate">
                      Unlisted link (also active): {publishedSnapshot.unlistedUrl}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy(publishedSnapshot.unlistedUrl, true)}
                      className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] font-semibold shrink-0 cursor-pointer"
                    >
                      {copiedUnlisted ? 'Copied' : 'Copy /s/'}
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleOpenLiveReader}
                    className="px-3 py-1.5 rounded-lg bg-[#141413] text-white font-mono text-[9px] uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Open Live Reader</span>
                    <ExternalLink size={10} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#109E6C]/30 text-nous-text font-mono text-[9px] uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Share2 size={10} />
                    <span>Share Outside</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-nous-border/60">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
          >
            {publishedSnapshot ? 'Done' : 'Cancel'}
          </button>
          {!publishedSnapshot && (
            <button
              type="button"
              disabled={isPublishing}
              onClick={handlePublish}
              className="px-6 py-2.5 rounded-full bg-[#141413] text-white hover:bg-[#109E6C] font-mono text-[10px] uppercase tracking-[0.2em] font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {isPublishing
                ? 'Publishing…'
                : selectedAudience === 'proscenium'
                ? 'Push to Proscenium ↗'
                : selectedAudience === 'unlisted'
                ? 'Create Unlisted Link ↗'
                : 'Set Private'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

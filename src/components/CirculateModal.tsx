import React, { useState } from 'react';
import {
  AudiencePermission,
  PublicationStatus,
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
  Users,
  Building,
  Globe,
  Share2,
  Radio,
  ExternalLink,
} from 'lucide-react';

interface CirculateModalProps {
  isOpen: boolean;
  onClose: () => void;
  zine: ZineMetadata | any;
  authorHandle?: string;
  onSuccess?: (snapshot: CirculatedPublicationSnapshot) => void;
}

const AUDIENCE_OPTIONS: Array<{
  id: AudiencePermission;
  code: string;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ReactNode;
  badge: string;
}> = [
  {
    id: 'private',
    code: '01',
    title: 'Private // Pocket',
    subtitle: 'Pocket Archive Only',
    description: 'Completely private to your local or synchronized pocket. Not visible in any social circulation.',
    icon: <Lock size={15} className="text-nous-subtle" />,
    badge: 'PRIVATE',
  },
  {
    id: 'clique',
    code: '02',
    title: 'Clique // Circle',
    subtitle: 'Private Circulation Tier',
    description: 'Unavailable until server-side membership and audience enforcement are complete.',
    icon: <Users size={15} className="text-[#109E6C]" />,
    badge: 'CLIQUE TIER',
  },
  {
    id: 'maison',
    code: '03',
    title: 'Maison // Ensemble',
    subtitle: 'Collective Editorial Identity',
    description: 'Unavailable until server-side membership and audience enforcement are complete.',
    icon: <Building size={15} className="text-amber-600" />,
    badge: 'MAISON ENSEMBLE',
  },
  {
    id: 'proscenium',
    code: '04',
    title: 'Proscenium // Public',
    subtitle: 'Public Exhibition Space',
    description: 'Public exhibition space for selected issues, seasonal exhibitions, and featured taste discovery.',
    icon: <Globe size={15} className="text-blue-600" />,
    badge: 'PROSCENIUM PUBLIC',
  },
];

export const CirculateModal: React.FC<CirculateModalProps> = ({
  isOpen,
  onClose,
  zine,
  authorHandle = 'subject_01',
  onSuccess,
}) => {
  const [selectedAudience, setSelectedAudience] = useState<AudiencePermission>('private');
  const [allowAnnotations, setAllowAnnotations] = useState(true);
  const [curatorialNote, setCuratorialNote] = useState('');
  const [publishedSnapshot, setPublishedSnapshot] = useState<CirculatedPublicationSnapshot | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [publishError, setPublishError] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);

  if (!isOpen) return null;

  const handlePublish = async () => {
    setIsPublishing(true);
    setPublishError('');
    try {
      const snapshot = await circulateZineDraft(zine, selectedAudience, {
        authorHandle,
        allowAnnotations,
        curatorialNote: curatorialNote.trim() || undefined,
        sourceType: 'pocket',
      });
      setPublishedSnapshot(snapshot);
      if (onSuccess) onSuccess(snapshot);
    } catch (error) { setPublishError(error instanceof Error ? error.message : 'Circulation was not confirmed.'); }
    finally { setIsPublishing(false); }
  };

  const handleCopy = async () => {
    if (!publishedSnapshot) return;
    try {
      await navigator.clipboard.writeText(publishedSnapshot.publishedUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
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
              Circulate Issue
            </h2>
            <p className="font-sans text-xs text-nous-subtle">
              Map this zine draft from Pocket into curated editorial circulation with distinct audience permissions.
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
              TARGET DRAFT // ISSUE
            </span>
            <span className="font-serif italic text-base text-nous-text truncate block">
              {zine.title || zine.content?.zineTitle || 'Untitled Specimen'}
            </span>
          </div>
          <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] px-2.5 py-1 rounded-full bg-[#E6F7F0] shrink-0">
            {authorHandle}
          </span>
        </div>

        {/* Audience Selection */}
        <div className="space-y-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle block font-semibold">
            SELECT AUDIENCE PERMISSION
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {AUDIENCE_OPTIONS.map((opt) => {
              const active = selectedAudience === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isPublishing || opt.id === 'clique' || opt.id === 'maison'}
                  onClick={() => {
                    setSelectedAudience(opt.id);
                    setPublishedSnapshot(null);
                  }}
                  className={`p-3.5 rounded-2xl border text-left space-y-2 transition-all cursor-pointer ${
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
                    <p className="font-sans text-[11px] text-nous-subtle line-clamp-2 leading-relaxed pt-1">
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
                Allow Reader's Margin Annotations (§)
              </span>
              <span className="font-sans text-[10px] text-nous-subtle block">
                Permits permitted audience members to attach linked context notes to passages.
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

        {/* Published Success Banner */}
        {publishError && <p role="alert" className="px-6 py-3 text-sm">{publishError}</p>}
        {publishedSnapshot && (
          <div className="p-4 rounded-2xl bg-[#E6F7F0] border border-[#109E6C]/50 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] font-bold flex items-center gap-1.5">
                <Check size={12} />
                <span>CIRCULATED TO {publishedSnapshot.audience.toUpperCase()}</span>
              </span>
              <span className="font-mono text-[9px] text-nous-subtle">
                STATUS: {publishedSnapshot.publicationStatus.toUpperCase()}
              </span>
            </div>

            <p className="font-serif italic text-xs text-nous-text">
              Publication snapshot registered. Private notes and draft worktable states remain secluded in your local Pocket.
            </p>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={publishedSnapshot.publishedUrl}
                className="flex-1 px-3 py-1.5 rounded-lg bg-white font-mono text-[10px] text-nous-text border border-[#109E6C]/30"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-lg bg-[#109E6C] text-white font-mono text-[9px] uppercase tracking-wider font-semibold flex items-center gap-1 cursor-pointer"
              >
                {copiedLink ? <Check size={11} /> : <Copy size={11} />}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-nous-border/60">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text"
          >
            {publishedSnapshot ? 'Done' : 'Cancel'}
          </button>
          {!publishedSnapshot && (
            <button
              type="button"
              disabled={isPublishing}
              onClick={handlePublish}
              className="px-6 py-2.5 rounded-full bg-[#141413] text-white hover:bg-[#109E6C] font-mono text-[10px] uppercase tracking-[0.2em] font-semibold transition-colors cursor-pointer"
            >
              Circulate ↗
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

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
  Smartphone,
} from 'lucide-react';
import {
  buildSocialShareTargets,
  buildZineSharePayload,
} from '../utils/zineShare';
import {
  buildZineSocialShareSpec,
  openSocialShareCard9x16,
} from '../utils/socialShareCard9x16';
import { buildEditionManifestFromZine, getZinePublication } from '../services/localArchive';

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
    subtitle: 'Public Stage & Indexed Link',
    description:
      'Pushes this edition live onto the Proscenium stage with a search-indexed /z/… link for Pinterest, social cards, and outside readers (your /s/… link stays active too).',
    icon: <Globe size={15} className="text-[#109E6C]" />,
    badge: 'PROSCENIUM PUBLIC',
  },
  {
    id: 'unlisted',
    code: '02',
    title: 'Unlisted // Searchable Link',
    subtitle: 'Off-Stage · Indexed & Discoverable',
    description:
      'Creates a permanent /s/… link anyone can open and search engines & Mimi search can index — kept off the curated Proscenium front stage. Switch to Private anytime to take down.',
    icon: <Link2 size={15} className="text-blue-600" />,
    badge: 'SEARCHABLE LINK',
  },
  {
    id: 'private',
    code: '03',
    title: 'Private // Take Down',
    subtitle: 'Remove from Search & Proscenium',
    description:
      'Immediately revokes all /z/ and /s/ links, sends noindex to search engines, and removes this edition from the sitemap, Proscenium, and search.',
    icon: <Lock size={15} className="text-nous-subtle" />,
    badge: 'PRIVATE TAKEDOWN',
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
  const [allowSearchIndexing, setAllowSearchIndexing] = useState<boolean>(
    () => getZinePublication(zine?.id)?.allowSearchIndexing !== false
  );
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
      const effectiveAllowSearchIndexing =
        selectedAudience === 'private'
          ? false
          : selectedAudience === 'unlisted'
          ? allowSearchIndexing
          : true;
      const snapshot = await circulateZineDraft(
        zine,
        selectedAudience as AudiencePermission | 'unlisted',
        {
          authorHandle,
          allowAnnotations,
          allowSearchIndexing: effectiveAllowSearchIndexing,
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
              Publish or update live on Proscenium, circulate a searchable /s/ link, pin to Pinterest, or pull back to Private to remove from search.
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
          {selectedAudience === 'unlisted' && (
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-zinc-800/60 border border-nous-border cursor-pointer">
              <div className="space-y-0.5">
                <span className="font-sans text-xs font-semibold text-nous-text block">
                  Allow Search &amp; Discovery Indexing
                </span>
                <span className="font-sans text-[10px] text-nous-subtle block leading-relaxed">
                  {allowSearchIndexing
                    ? 'Indexed by search engines, /sitemap.xml, and Mimi discovery search (still kept off the curated Proscenium front stage).'
                    : 'Direct /s/… link only — emits noindex, nofollow and stays hidden from search engines, sitemap, and Mimi search.'}
                </span>
              </div>
              <input
                type="checkbox"
                data-testid="circulate-allow-search-indexing-toggle"
                checked={allowSearchIndexing}
                onChange={(e) => {
                  setAllowSearchIndexing(e.target.checked);
                  setPublishedSnapshot(null);
                }}
                className="accent-[#109E6C] w-4 h-4 cursor-pointer shrink-0"
              />
            </label>
          )}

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
                ? 'Taken down to Private: external /z/ and /s/ links are revoked and removed from search engines, sitemap, and Proscenium.'
                : publishedSnapshot.visibility === 'unlisted'
                ? publishedSnapshot.allowSearchIndexing === false
                  ? 'Direct /s/ link is active (hidden from search engines, sitemap & Mimi discovery — noindex, nofollow). Private notes stay hidden.'
                  : 'Searchable /s/ link is live and search-indexed across devices (kept off the curated Proscenium front stage). Private notes stay hidden.'
                : 'Edition is live on Proscenium and search-indexed across devices. Private notes and Studio worktable states stay hidden.'}
            </p>

            {publishedSnapshot.publishedUrl && (
              <div className="space-y-2.5">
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
                      Searchable /s/ link (also active): {publishedSnapshot.unlistedUrl}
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
                    onClick={() => {
                      const manifest = buildEditionManifestFromZine(zine);
                      openSocialShareCard9x16(buildZineSocialShareSpec(zine, manifest), {
                        initialAspect: '9:16',
                      });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#109E6C]/30 text-nous-text font-mono text-[9px] uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Smartphone size={10} />
                    <span>9:16 Pin / Story Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#109E6C]/30 text-nous-text font-mono text-[9px] uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Share2 size={10} />
                    <span>Share Sheet</span>
                  </button>
                </div>

                {/* Direct Social & Pinterest Pin Targets */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#109E6C]/20">
                  {buildSocialShareTargets(
                    buildZineSharePayload(zine, {
                      url: publishedSnapshot.publishedUrl,
                    })
                  ).map((target) => (
                    <a
                      key={target.id}
                      href={target.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`circulate-share-${target.id}`}
                      className={
                        target.id === 'pinterest'
                          ? 'px-2.5 py-1 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white font-mono text-[9.5px] uppercase tracking-wider font-semibold transition-colors'
                          : 'px-2.5 py-1 rounded-lg bg-white border border-[#109E6C]/25 hover:border-[#141413] text-nous-text font-mono text-[9.5px] transition-colors'
                      }
                    >
                      {target.id === 'pinterest' ? 'Pin to Pinterest ↗' : `${target.label} ↗`}
                    </a>
                  ))}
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
                ? zine?.visibility === 'public' || zine?.isPublic
                  ? 'Update Live Edition ↗'
                  : 'Push to Proscenium ↗'
                : selectedAudience === 'unlisted'
                ? zine?.visibility === 'unlisted'
                  ? allowSearchIndexing
                    ? 'Update Searchable Link ↗'
                    : 'Update Direct-Only Link ↗'
                  : allowSearchIndexing
                  ? 'Create Searchable Link ↗'
                  : 'Create Direct-Only Link ↗'
                : 'Take Down to Private'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

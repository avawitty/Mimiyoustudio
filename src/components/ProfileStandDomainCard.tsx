import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Newspaper,
  Rss,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { UserProfile } from '../types';
import {
  buildStandCanonicalUrl,
  buildStandRssUrls,
  formatIssnSerial,
  isCustomDomainVerified,
  type UserStandConfig,
} from '../utils/standConfig';
import {
  loadUserStandConfig,
  saveUserStandConfig,
  subscribeStandConfigUpdated,
} from '../services/standService';
import { getLocalZines } from '../services/localArchive';
import { CustomDomainSetupModal } from './CustomDomainSetupModal';

interface ProfileStandDomainCardProps {
  uid: string;
  profile?: UserProfile | null;
}

export const ProfileStandDomainCard: React.FC<ProfileStandDomainCardProps> = ({
  uid,
  profile,
}) => {
  const [config, setConfig] = useState<UserStandConfig | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadUserStandConfig(uid, profile).then((loaded) => {
      if (active) setConfig(loaded);
    });
    const unsub = subscribeStandConfigUpdated((detail) => {
      if (detail.uid === uid && active) {
        setConfig(detail.config);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [uid, profile?.handle]);

  if (!config) return null;

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://www.mimi.you';
  const canonicalUrl = buildStandCanonicalUrl(config, origin);
  const rssUrls = buildStandRssUrls(config, origin);
  const verified = isCustomDomainVerified(config.customDomain);

  const statusLabel =
    config.customDomain.status === 'active_https'
      ? 'Active (HTTPS Secured)'
      : config.customDomain.status === 'verified_ssl_provisioning'
      ? 'Verified — Provisioning SSL'
      : config.customDomain.status === 'pending_dns'
      ? 'Pending DNS Propagation'
      : 'Default mimi.you Route';

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField((p) => (p === key ? null : p)), 1800);
    } catch {
      // ignore
    }
  };

  const handleToggleBrandSync = async (checked: boolean) => {
    const next = { ...config, syncWithBrandLikeness: checked };
    setConfig(next);
    const saved = await saveUserStandConfig(next, {
      profile,
      editions: getLocalZines(uid),
    });
    setConfig(saved);
  };

  return (
    <section className="rounded-md border border-[#CFC7B8] bg-[#F7F4ED] p-6 text-[#171614] dark:border-zinc-700 dark:bg-zinc-900/80 dark:text-zinc-100">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DDD6C8] pb-4 dark:border-zinc-700/80">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53]">
            <Newspaper className="h-3.5 w-3.5" />
            <span>{formatIssnSerial(config.handle)}</span>
            <span>·</span>
            <span>Public Stand &amp; Custom Domain</span>
          </div>
          <h3
            className="mt-1 text-2xl font-normal"
            style={{ fontFamily: '"Cormorant Garamond", "IM Fell English", Georgia, serif' }}
          >
            {config.publicationTitle}
          </h3>
          <p className="mt-1 text-xs text-[#5E5A52] dark:text-zinc-400">
            Route a domain you own directly to your flagship Mimi Zine Stand, Open Graph unfurl cards, and auto-generated RSS feed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#0D7A53] bg-[#0D7A53] px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#0A6343]"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>
              {config.customDomain.domain ? 'Configure Custom Domain' : 'Connect Custom Domain'}
            </span>
          </button>

          <a
            href={`/@${encodeURIComponent(config.handle)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#CFC7B8] bg-white px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#171614] hover:border-[#171614] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          >
            <span>Open Public Stand</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-md border border-[#DDD6C8] bg-white p-3.5 dark:border-zinc-700 dark:bg-zinc-800/60">
          <div className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#5E5A52] dark:text-zinc-400">
            <ShieldCheck className="h-3 w-3 text-[#0D7A53]" />
            <span>Domain Status</span>
          </div>
          <div className="mt-1 font-mono text-xs font-semibold">
            {statusLabel}
          </div>
          <div className="mt-0.5 truncate font-mono text-[11px] text-[#5E5A52] dark:text-zinc-400">
            {config.customDomain.domain || `mimi.you/@${config.handle}`}
          </div>
        </div>

        <div className="rounded-md border border-[#DDD6C8] bg-white p-3.5 dark:border-zinc-700 dark:bg-zinc-800/60">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#5E5A52] dark:text-zinc-400">
              Canonical Stand URL
            </span>
            <button
              type="button"
              onClick={() => handleCopy('profile-stand-url', canonicalUrl)}
              className="inline-flex items-center gap-1 font-mono text-[10px] text-[#0D7A53] hover:underline"
            >
              {copiedField === 'profile-stand-url' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              <span>{copiedField === 'profile-stand-url' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <div className="mt-1 truncate font-mono text-xs">{canonicalUrl}</div>
        </div>

        <div className="rounded-md border border-[#DDD6C8] bg-white p-3.5 dark:border-zinc-700 dark:bg-zinc-800/60">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#5E5A52] dark:text-zinc-400">
              <Rss className="h-3 w-3 text-[#0D7A53]" />
              <span>{verified ? 'Custom RSS Feed' : 'Stand RSS Feed'}</span>
            </span>
            <button
              type="button"
              onClick={() => handleCopy('profile-rss-url', rssUrls.rssXmlUrl)}
              className="inline-flex items-center gap-1 font-mono text-[10px] text-[#0D7A53] hover:underline"
            >
              {copiedField === 'profile-rss-url' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              <span>{copiedField === 'profile-rss-url' ? 'Copied' : 'Copy RSS'}</span>
            </button>
          </div>
          <div className="mt-1 truncate font-mono text-xs">{rssUrls.rssXmlUrl}</div>
        </div>
      </div>

      <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-md border border-[#DDD6C8] bg-[#F2EDE3]/70 px-4 py-3 dark:border-zinc-700 dark:bg-zinc-800/40">
        <div className="flex items-center gap-2 text-xs">
          <Sparkles className="h-3.5 w-3.5 text-[#0D7A53]" />
          <span className="font-mono text-[10px] uppercase tracking-[0.14em]">
            Sync Stand aesthetic with Brand Likeness
          </span>
          <span className="hidden text-[#5E5A52] sm:inline dark:text-zinc-400">
            (Override paper tint, fonts, or social cards anytime inside Tailor)
          </span>
        </div>
        <input
          type="checkbox"
          checked={config.syncWithBrandLikeness}
          onChange={(e) => handleToggleBrandSync(e.target.checked)}
          className="h-4 w-4 accent-[#0D7A53]"
        />
      </label>

      <CustomDomainSetupModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        standConfig={config}
        profile={profile}
        editions={getLocalZines(uid)}
        onStandConfigSaved={(updated) => setConfig(updated)}
      />
    </section>
  );
};

export default ProfileStandDomainCard;

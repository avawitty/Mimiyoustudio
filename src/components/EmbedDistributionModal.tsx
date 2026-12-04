import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  PublicationEditionManifest,
  ZineMetadata,
  ZinePublication,
} from '../types';
import {
  EmbedAspectPreset,
  EmbedFormatKind,
  EmbedThemeMode,
  resolveExportPlatesWithImages,
} from '../utils/exportRenderer';
import {
  buildAuthorizedEmbedDistributionPackage,
  EMBED_REVOCABILITY_NOTICE,
} from '../utils/embedDistribution';
import { buildEditionManifestFromZine } from '../services/localArchive';

export interface EmbedDistributionPanelProps {
  manifest?: PublicationEditionManifest | null;
  zine?: ZineMetadata | null;
  publication?: Partial<ZinePublication> | null;
  isConfirmed?: boolean;
  revoked?: boolean;
  activePlateIndex?: number;
  isUpdatingPermission?: boolean;
  onToggleAllowEmbed?: (nextAllowed: boolean) => void;
  onRevokeEmbeds?: () => void;
  onOpenPublishControls?: () => void;
}

export const EmbedDistributionPanel: React.FC<EmbedDistributionPanelProps> = ({
  manifest: providedManifest,
  zine,
  publication,
  isConfirmed = false,
  revoked = false,
  activePlateIndex = 0,
  isUpdatingPermission = false,
  onToggleAllowEmbed,
  onRevokeEmbeds,
  onOpenPublishControls,
}) => {
  const [darkReader, setDarkReader] = useState(false);
  const [aspect, setAspect] = useState<EmbedAspectPreset>('4:3');
  const [embedKind, setEmbedKind] = useState<EmbedFormatKind>('iframe');
  const [responsiveWidth, setResponsiveWidth] = useState(true);
  const [includeAllPlates, setIncludeAllPlates] = useState(true);
  const [copied, setCopied] = useState(false);

  const resolvedManifest = useMemo<PublicationEditionManifest | null>(() => {
    if (providedManifest) {
      return {
        ...providedManifest,
        visibility: publication?.visibility || providedManifest.visibility,
        allowEmbed:
          publication?.allowEmbed !== undefined
            ? publication.allowEmbed
            : providedManifest.allowEmbed,
        slug: publication?.slug || providedManifest.slug,
        shareToken: publication?.shareToken || providedManifest.shareToken,
      };
    }
    if (zine) {
      const derived = buildEditionManifestFromZine(
        zine,
        publication?.visibility || zine.visibility || (zine.isPublic ? 'public' : 'private')
      );
      return {
        ...derived,
        allowEmbed: publication?.allowEmbed ?? derived.allowEmbed ?? true,
        slug: publication?.slug || derived.slug,
        shareToken: publication?.shareToken || derived.shareToken,
      };
    }
    return null;
  }, [providedManifest, zine, publication]);

  const theme: EmbedThemeMode = darkReader ? 'dark' : 'light';

  const distribution = useMemo(() => {
    if (!resolvedManifest) return null;
    return buildAuthorizedEmbedDistributionPackage(
      {
        manifest: resolvedManifest,
        zine,
        publication,
        isConfirmed,
        revoked,
      },
      {
        aspect,
        theme,
        plateIndex: activePlateIndex,
        includeAllPlates,
        responsive: responsiveWidth,
      }
    );
  }, [
    resolvedManifest,
    zine,
    publication,
    isConfirmed,
    revoked,
    aspect,
    theme,
    activePlateIndex,
    includeAllPlates,
    responsiveWidth,
  ]);

  if (!resolvedManifest || !distribution) {
    return (
      <div className="p-4 rounded-xl border border-nous-border bg-nous-panel text-xs font-sans text-nous-subtle">
        Select a published edition to configure external embeds.
      </div>
    );
  }

  const { authorization, projectedZine, apertureReport, embedPackage } = distribution;
  const previewPlates = resolveExportPlatesWithImages(
    resolvedManifest,
    projectedZine || zine
  );
  const boundedIndex = Math.min(
    Math.max(0, activePlateIndex),
    Math.max(0, previewPlates.length - 1)
  );
  const activePreviewPlate = previewPlates[boundedIndex] || previewPlates[0];

  const activeSnippet = !authorization.allowed || !embedPackage
    ? authorization.message
    : embedKind === 'iframe'
    ? embedPackage.iframeHtml
    : embedKind === 'html-card'
    ? embedPackage.staticHtmlWithImages
    : embedPackage.markdownImageCard;

  const handleCopyCode = () => {
    if (!authorization.allowed || !embedPackage) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(activeSnippet).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-4" data-testid="embed-distribution-panel">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold block">
            PUBLIC APERTURE · EMBED DISTRIBUTION
          </span>
          <h4 className="font-serif italic text-xl text-nous-text">
            Responsive Embeddable Edition
          </h4>
          <p className="font-sans text-xs text-nous-subtle mt-0.5">
            Cookie-less public reader iframe, HTML plate card, or Markdown attribution block.
          </p>
        </div>
        <span className="font-mono text-[11px] text-[#0D7A53] tabular-nums">
          {previewPlates.filter((p) => Boolean(p.imageUrl)).length}/{previewPlates.length} plates
        </span>
      </div>

      {/* Authorization & Permission Banner */}
      <div
        data-testid="embed-authorization-banner"
        className={`p-3.5 rounded-xl border flex flex-col gap-2.5 ${
          authorization.allowed
            ? 'border-[#109E6C]/35 bg-[#E6F7F0]/60 dark:bg-emerald-950/25'
            : 'border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/25'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {authorization.allowed ? (
              <ShieldCheck size={15} className="text-[#0D7A53] shrink-0" />
            ) : (
              <ShieldAlert size={15} className="text-amber-700 dark:text-amber-400 shrink-0" />
            )}
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-nous-text">
              {authorization.allowed
                ? `${authorization.visibility.toUpperCase()} · EMBED AUTHORIZED`
                : `${authorization.visibility.toUpperCase()} · EMBED BLOCKED`}
            </span>
          </div>
          <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle flex items-center gap-1">
            {authorization.allowed ? <Globe size={11} /> : <Lock size={11} />}
            <span>
              {authorization.allowed
                ? 'No auth cookies required for viewers'
                : 'Private drafts never leave your workspace'}
            </span>
          </span>
        </div>

        <p className="font-sans text-xs text-nous-text/85 leading-relaxed">
          {authorization.message}
        </p>

        {/* Owner Permission / Revocation Controls */}
        {(onToggleAllowEmbed || onRevokeEmbeds || (!authorization.allowed && onOpenPublishControls)) && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {!authorization.allowed && onOpenPublishControls && (
              <button
                type="button"
                data-testid="embed-open-publish-controls-btn"
                onClick={onOpenPublishControls}
                className="px-3 py-1.5 rounded-lg bg-nous-text text-nous-base font-mono text-[9.5px] font-semibold uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer"
              >
                Open Publication Controls
              </button>
            )}

            {onToggleAllowEmbed && authorization.visibility !== 'private' && (
              <button
                type="button"
                disabled={isUpdatingPermission}
                data-testid="embed-toggle-permission-btn"
                onClick={() => onToggleAllowEmbed(!authorization.allowEmbed)}
                className="px-3 py-1.5 rounded-lg border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[9.5px] uppercase tracking-wider text-nous-text transition-colors cursor-pointer disabled:opacity-50"
              >
                {isUpdatingPermission
                  ? 'Updating…'
                  : authorization.allowEmbed
                  ? 'Disable External Embeds'
                  : 'Re-Enable External Embeds'}
              </button>
            )}

            {onRevokeEmbeds && authorization.allowed && (
              <button
                type="button"
                disabled={isUpdatingPermission}
                data-testid="embed-revoke-all-btn"
                onClick={onRevokeEmbeds}
                className="px-3 py-1.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 font-mono text-[9.5px] uppercase tracking-wider text-red-700 dark:text-red-300 transition-colors cursor-pointer disabled:opacity-50"
              >
                Revoke &amp; Make Private
              </button>
            )}
          </div>
        )}
      </div>

      {/* Approved Public Metadata & Canonical Attribution */}
      <div
        data-testid="embed-canonical-attribution"
        className="px-3.5 py-2.5 rounded-xl border border-nous-border bg-nous-panel space-y-1.5 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-text font-semibold">
            Approved Public Metadata &amp; Canonical Attribution
          </span>
          {apertureReport && (
            <span
              data-testid="embed-public-aperture-summary"
              className="font-mono text-[10px] text-nous-subtle tabular-nums"
            >
              {apertureReport.publicPlatesCount} plates · {apertureReport.disclosedSourcesCount}{' '}
              sources · {apertureReport.withheldPrivateItemsCount} private withheld
            </span>
          )}
        </div>
        <div className="font-serif italic text-sm text-nous-text">
          {authorization.canonicalAttribution.title}{' '}
          <span className="text-nous-subtle not-italic font-mono text-[10px]">
            — {authorization.canonicalAttribution.author} · {authorization.canonicalAttribution.provenanceLine}
          </span>
        </div>
        {authorization.allowed && authorization.canonicalUrl && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <span className="font-mono text-[10px] text-[#0D7A53] break-all">
              {authorization.canonicalUrl}
            </span>
            {embedPackage?.embedUrl && (
              <a
                href={embedPackage.embedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[9.5px] uppercase tracking-wider text-nous-text hover:text-[#0D7A53] inline-flex items-center gap-1 shrink-0"
              >
                <span>Open Live Embed</span>
                <ExternalLink size={11} />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Live Visual Preview */}
      {activePreviewPlate && (
        <div
          data-testid="embed-image-preview"
          className={`p-4 rounded-2xl border transition-colors ${
            darkReader
              ? 'bg-[#121214] border-zinc-800 text-[#F5F5F7]'
              : 'bg-[#FAF8F5] border-[#D8D3CA] text-[#141413]'
          }`}
        >
          <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.2em] opacity-70 pb-2.5 mb-3 border-b border-current/10">
            <span>
              EMBED PREVIEW // {aspect} {responsiveWidth ? '· FLUID' : '· FIXED'}
            </span>
            <span>
              PLATE {String(boundedIndex + 1).padStart(2, '0')} OF{' '}
              {String(previewPlates.length).padStart(2, '0')}
            </span>
          </div>

          <div
            className={`mx-auto rounded-xl overflow-hidden border ${
              darkReader ? 'border-zinc-800 bg-[#18181B]' : 'border-[#E5E0D8] bg-white'
            } ${
              aspect === '9:16'
                ? 'max-w-[185px]'
                : aspect === '3:4'
                ? 'max-w-[240px]'
                : 'w-full'
            }`}
          >
            {activePreviewPlate.imageUrl && (
              <img
                src={activePreviewPlate.imageUrl}
                alt={activePreviewPlate.headline}
                className={`w-full object-cover block ${
                  aspect === '9:16'
                    ? 'aspect-[9/10] max-h-[170px]'
                    : aspect === '3:4'
                    ? 'aspect-[4/4] max-h-[185px]'
                    : aspect === '16:9'
                    ? 'aspect-[16/9] max-h-[175px]'
                    : 'aspect-[4/3] max-h-[190px]'
                }`}
              />
            )}
            <div className="p-3 space-y-1">
              <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#0D7A53] font-bold block">
                {activePreviewPlate.subhead || activePreviewPlate.plateCode}
              </span>
              <h5 className="font-serif italic text-base leading-snug">
                {activePreviewPlate.headline}
              </h5>
              <p className="font-serif italic text-xs opacity-75 line-clamp-1 border-l-2 border-[#109E6C] pl-2.5">
                “{activePreviewPlate.bodyCopy}”
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Responsive Aspect & Payload Controls */}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block">
            RESPONSIVE ASPECT RATIO
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {(['4:3', '16:9', '3:4', '9:16'] as EmbedAspectPreset[]).map((preset) => (
              <button
                key={preset}
                type="button"
                data-testid={`embed-aspect-${preset}`}
                onClick={() => setAspect(preset)}
                className={`py-1.5 px-2 rounded-xl border font-mono text-[10px] font-bold uppercase transition-colors cursor-pointer ${
                  aspect === preset
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-nous-panel border-nous-border text-nous-text hover:border-nous-text'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block">
            EMBED PAYLOAD FORMAT
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'iframe' as EmbedFormatKind, label: 'Iframe' },
              { id: 'html-card' as EmbedFormatKind, label: 'HTML+Img' },
              { id: 'markdown' as EmbedFormatKind, label: 'Markdown' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`embed-format-${item.id}`}
                onClick={() => setEmbedKind(item.id)}
                className={`py-1.5 px-2 rounded-xl border font-mono text-[10px] font-bold uppercase transition-colors cursor-pointer ${
                  embedKind === item.id
                    ? 'bg-[#109E6C] text-white border-[#109E6C]'
                    : 'bg-nous-panel border-nous-border text-nous-text hover:border-nous-text'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Presentation Toggles */}
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 cursor-pointer font-mono text-[10px] uppercase tracking-wider text-nous-text">
          <input
            type="checkbox"
            checked={responsiveWidth}
            onChange={(e) => setResponsiveWidth(e.target.checked)}
            className="accent-[#109E6C]"
          />
          <span>Responsive width + canonical caption</span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer font-mono text-[10px] uppercase tracking-wider text-nous-text">
          <input
            type="checkbox"
            checked={darkReader}
            onChange={(e) => setDarkReader(e.target.checked)}
            className="accent-[#109E6C]"
          />
          <span>Dark obsidian reader mode</span>
        </label>

        {embedKind === 'html-card' && (
          <label className="flex items-center gap-2 cursor-pointer font-mono text-[10px] uppercase tracking-wider text-nous-text">
            <input
              type="checkbox"
              checked={includeAllPlates}
              onChange={(e) => setIncludeAllPlates(e.target.checked)}
              className="accent-[#109E6C]"
            />
            <span>Include all {previewPlates.length} plate images</span>
          </label>
        )}
      </div>

      {/* Revocable Hosted Embed vs. Non-Recallable Static Distribution Notice */}
      <div
        data-testid="embed-revocability-notice"
        className={`rounded-xl border px-3.5 py-2.5 text-[11px] font-sans leading-relaxed ${
          embedKind === 'iframe'
            ? 'border-[#109E6C]/30 bg-[#109E6C]/5 text-nous-text'
            : 'border-amber-500/35 bg-amber-500/8 text-nous-text'
        }`}
      >
        <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider block mb-0.5 text-nous-text">
          {embedKind === 'iframe'
            ? EMBED_REVOCABILITY_NOTICE.hostedIframe.label
            : EMBED_REVOCABILITY_NOTICE.staticDistribution.label}
        </span>
        <span className="text-nous-subtle">
          {embedKind === 'iframe'
            ? EMBED_REVOCABILITY_NOTICE.hostedIframe.detail
            : EMBED_REVOCABILITY_NOTICE.staticDistribution.detail}
        </span>
      </div>

      {/* Copyable Embed Code Box */}
      <div
        data-testid="embed-code-output"
        className={`p-3.5 rounded-xl border font-mono text-[11px] leading-relaxed break-all max-h-36 overflow-y-auto ${
          authorization.allowed
            ? 'border-nous-border bg-zinc-900 text-zinc-200 select-all'
            : 'border-amber-500/30 bg-nous-panel text-nous-subtle select-none'
        }`}
      >
        {activeSnippet}
      </div>

      <button
        type="button"
        data-testid="embed-copy-code-btn"
        disabled={!authorization.allowed}
        onClick={handleCopyCode}
        className="w-full py-3 px-4 rounded-full bg-nous-text text-nous-base font-sans text-xs font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity shadow-2xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {copied ? (
          <>
            <Check size={14} className="text-[#109E6C]" />
            <span>EMBED CODE COPIED</span>
          </>
        ) : (
          <>
            <Copy size={14} />
            <span>
              {authorization.allowed
                ? `COPY ${embedKind.toUpperCase()} EMBED CODE`
                : 'PUBLISH EDITION TO ENABLE EMBED'}
            </span>
          </>
        )}
      </button>
    </div>
  );
};

export interface EmbedDistributionModalProps extends EmbedDistributionPanelProps {
  isOpen: boolean;
  onClose: () => void;
  heading?: string;
}

export const EmbedDistributionModal: React.FC<EmbedDistributionModalProps> = ({
  isOpen,
  onClose,
  heading = 'Embed Published Edition',
  ...panelProps
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={heading}
      data-testid="embed-distribution-modal"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-nous-surface border border-nous-border rounded-2xl shadow-2xl p-6 space-y-4 text-nous-text"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-nous-border pb-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#E6F7F0] text-[#0D7A53] flex items-center justify-center shrink-0">
              <Code2 size={16} />
            </span>
            <div>
              <h3 className="font-serif italic text-lg text-nous-text font-bold leading-tight">
                {heading}
              </h3>
              <p className="font-mono text-[9px] text-nous-subtle uppercase tracking-wider">
                Responsive 4:3, 16:9, 3:4 &amp; 9:16 embeds · Public Aperture enforced
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close embed modal"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-nous-border flex items-center justify-center text-nous-subtle hover:text-nous-text hover:border-nous-text transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <EmbedDistributionPanel {...panelProps} />
      </div>
    </div>
  );
};

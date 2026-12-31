import React, { useState } from 'react';
import {
  PublicationEditionManifest,
  PublicationLedgerRecord,
  PublicationVisibility,
} from '../types';
import {
  Code,
  FileText,
  FileCode,
  Check,
  Share2,
  CheckCircle2,
  ExternalLink,
  Download,
  Printer,
} from 'lucide-react';
import { MimiWordmark, getMimiWordmarkSvgString } from './MimiWordmark';
import {
  buildSanitizedEditionManifestJson,
  downloadA4MonographHtml,
  downloadVertical9x16DeckHtml,
  exportAllPlatesPngs,
  exportSinglePlatePng,
  exportZineAsPrintReadyPdf,
  exportZineSocialCarouselPack,
  triggerA4PdfPrint,
} from '../utils/exportUtils';
import {
  EmbedAspectPreset,
  EmbedFormatKind,
  EmbedThemeMode,
  buildImageRichEmbedPackage,
  resolveExportPlatesWithImages,
} from '../utils/exportRenderer';
import { isDocumentarySupportingSource } from '../utils/zineResearchIntelligence';
import { ZineMetadata } from '../types';
import { Image as ImageIcon, Layers, Smartphone, Lock, Copy, Globe } from 'lucide-react';
import { projectPublicAperture } from '../utils/publicAperture';
import {
  buildPublicPublicationJsonLd,
  evaluateSemanticEditionEligibility,
} from '../utils/semanticGraph';
import { ContextColophonCard } from './ContextColophonCard';
import {
  compileEditionContextColophon,
  extractAuthorCuratedReferences,
  setZineReferenceDisclosure,
  stripPrivateColophonForPublicAperture,
} from '../utils/intellectualLineage';
import { getAuthorizedOperationRecords } from '../utils/editorialCheckpoint';
import { saveZineLocally } from '../services/localArchive';
import {
  buildZineSocialShareSpec,
  openSocialShareCard9x16,
} from '../utils/socialShareCard9x16';
import { EmbedDistributionPanel } from './EmbedDistributionModal';

interface LinkPublisherProps {
  manifest: PublicationEditionManifest;
  isPersisted?: boolean;
  isPublishing?: boolean;
  publishStatusNote?: string | null;
  publishError?: string | null;
  onPublishLink: (
    visibility: PublicationVisibility,
    options?: {
      allowComments: boolean;
      allowDownload: boolean;
      allowEmbed?: boolean;
      allowSearchIndexing?: boolean;
    }
  ) => void;
  onOpenReaderView?: (
    visibility?: PublicationVisibility,
    options?: {
      allowComments: boolean;
      allowDownload: boolean;
      allowEmbed?: boolean;
      allowSearchIndexing?: boolean;
    }
  ) => void;
  shareBrandingMode?: 'cover' | 'calibration';
  onChangeShareBrandingMode?: (mode: 'cover' | 'calibration') => void;
}

export const LinkPublisher: React.FC<LinkPublisherProps> = ({
  manifest,
  isPersisted = false,
  isPublishing = false,
  publishStatusNote = null,
  publishError = null,
  onPublishLink,
  onOpenReaderView,
  shareBrandingMode = 'cover',
  onChangeShareBrandingMode,
}) => {
  const [visibility, setVisibility] = useState<PublicationVisibility>(
    manifest.visibility || 'unlisted'
  );
  const [allowComments, setAllowComments] = useState<boolean>(
    manifest.allowComments ?? true
  );
  const [allowDownload, setAllowDownload] = useState<boolean>(
    manifest.allowDownload ?? true
  );
  const [allowEmbed, setAllowEmbed] = useState<boolean>(
    manifest.allowEmbed ?? true
  );
  const [copiedLiveUrl, setCopiedLiveUrl] = useState(false);
  const [shareCardPreset, setShareCardPreset] = useState<
    | 'editorial_portrait'
    | 'editorial_story'
    | 'editorial_landscape'
    | 'calibration_landscape'
    | 'calibration_portrait'
    | 'native'
  >(shareBrandingMode === 'calibration' ? 'calibration_landscape' : 'editorial_portrait');

  const canonicalSlug = manifest.slug || manifest.zineId || manifest.editionId || 'edition';
  const shareToken = manifest.shareToken || '';
  const liveRoutePath =
    visibility === 'private'
      ? `/#zine/${manifest.zineId || manifest.editionId}`
      : visibility === 'public'
      ? `/z/${canonicalSlug}`
      : `/s/${shareToken}`;

  const canonicalMimiUrl =
    visibility === 'public'
      ? `https://www.mimi.you/z/${canonicalSlug}`
      : `https://www.mimi.you/s/${shareToken}`;

  const runtimeOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.mimi.you';
  const liveShareUrl = `${runtimeOrigin}${liveRoutePath}`;
  const isDifferentHost = !runtimeOrigin.includes('mimi.you');
  const isActiveVisibilityPublished =
    isPersisted && manifest.visibility === visibility && visibility !== 'private';

  const handleCopyLiveUrlOnly = async () => {
    if (!isActiveVisibilityPublished) return;
    try {
      await navigator.clipboard?.writeText(liveShareUrl);
      setCopiedLiveUrl(true);
      setTimeout(() => setCopiedLiveUrl(false), 2200);
    } catch {
      // Clipboard blocked
    }
  };

  const handlePublishAndCopy = () => {
    onPublishLink(visibility, {
      allowComments,
      allowDownload,
      allowEmbed: visibility === 'private' ? false : allowEmbed,
      allowSearchIndexing: visibility === 'public',
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#0D7A53] font-bold block">
            MIMI::YOU · PUBLICATION CONTROL
          </span>
          <h4 className="font-serif italic text-xl text-nous-text">
            Shareable Zine Edition Link
          </h4>
          <p className="font-sans text-xs text-nous-subtle mt-0.5">
            Publish a dedicated reader link that opens directly to this issue without exposing your private Studio.
          </p>
        </div>
        <MimiWordmark height={24} title={null} className="text-nous-text opacity-85 shrink-0 mt-0.5" />
      </div>

      {/* Visibility Options */}
      <div className="space-y-2.5 pt-1">
        <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle font-bold block">
          VISIBILITY PERMISSIONS
        </span>

        <div className="grid sm:grid-cols-2 gap-2">
          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text cursor-pointer transition-colors">
            <input
              type="radio"
              name="visibility"
              value="unlisted"
              checked={visibility === 'unlisted'}
              onChange={() => setVisibility('unlisted')}
              className="accent-[#109E6C] mt-0.5"
            />
            <div>
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider block text-nous-text">
                Unlisted — Circulation Link
              </span>
              <span className="font-sans text-[11px] text-nous-subtle">
                Permanent /s/… link anyone can open without an account. Excluded from Proscenium, search engines (noindex), and sitemap.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text cursor-pointer transition-colors">
            <input
              type="radio"
              name="visibility"
              value="public"
              checked={visibility === 'public'}
              onChange={() => setVisibility('public')}
              className="accent-[#109E6C] mt-0.5"
            />
            <div>
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider block text-nous-text">
                Public — Push to Proscenium
              </span>
              <span className="font-sans text-[11px] text-nous-subtle">
                Pushes to the Proscenium stage with canonical /z/{canonicalSlug} link &amp; keeps unlisted link alive.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-nous-border/60 bg-nous-surface/50 opacity-60 cursor-not-allowed">
            <input
              type="radio"
              name="visibility"
              value="clique"
              checked={visibility === 'clique'}
              disabled
              onChange={() => {}}
              className="accent-[#109E6C] mt-0.5"
            />
            <div>
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider block text-nous-text">
                Clique — Circle Only (Use Friends Tab)
              </span>
              <span className="font-sans text-[11px] text-nous-subtle">
                Send directly to mutual friends via the Share → Friends tab or use an Unlisted link.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text cursor-pointer transition-colors">
            <input
              type="radio"
              name="visibility"
              value="private"
              checked={visibility === 'private'}
              onChange={() => setVisibility('private')}
              className="accent-[#109E6C] mt-0.5"
            />
            <div>
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider block text-nous-text">
                Private — Take Down &amp; Remove from Search
              </span>
              <span className="font-sans text-[11px] text-nous-subtle">
                Immediately revokes /z/ &amp; /s/ links, sends noindex to search engines, and removes from sitemap &amp; Proscenium.
              </span>
            </div>
          </label>
        </div>
      </div>

      {/* Reader Capabilities */}
      <div className="flex flex-wrap items-center gap-4 pt-1">
        <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-nous-text cursor-pointer">
          <input
            type="checkbox"
            checked={allowComments}
            onChange={(e) => setAllowComments(e.target.checked)}
            className="accent-[#109E6C]"
          />
          <span>Allow reader comments &amp; voice memos</span>
        </label>

        <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-nous-text cursor-pointer">
          <input
            type="checkbox"
            checked={allowDownload}
            onChange={(e) => setAllowDownload(e.target.checked)}
            className="accent-[#109E6C]"
          />
          <span>Allow PDF monograph download</span>
        </label>

        <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-nous-text cursor-pointer">
          <input
            type="checkbox"
            checked={visibility === 'private' ? false : allowEmbed}
            disabled={visibility === 'private'}
            onChange={(e) => setAllowEmbed(e.target.checked)}
            className="accent-[#109E6C]"
          />
          <span>Allow external embeds (iframe / cards)</span>
        </label>
      </div>

      {/* Live Share URL Preview */}
      <div className="p-3.5 rounded-xl border border-nous-border bg-nous-panel space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
          <span>
            {visibility === 'private'
              ? 'STUDIO AUTHOR ROUTE'
              : isActiveVisibilityPublished
              ? 'LIVE SHAREABLE LINK · ACTIVE'
              : 'SHARE LINK PREVIEW · PUBLISH TO ACTIVATE'}
          </span>
          <span
            className={`font-bold ${
              isActiveVisibilityPublished ? 'text-[#0D7A53]' : 'text-nous-subtle'
            }`}
          >
            {visibility.toUpperCase()}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div
            data-testid="live-share-url-preview"
            className="flex-1 min-w-0 font-mono text-xs text-nous-text break-all font-semibold select-all"
          >
            {isActiveVisibilityPublished ? liveShareUrl : 'A share route is issued only after server confirmation.'}
          </div>
          {isActiveVisibilityPublished && (
            <button
              type="button"
              onClick={handleCopyLiveUrlOnly}
              className="px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-wider text-nous-text flex items-center gap-1 shrink-0 cursor-pointer"
            >
              {copiedLiveUrl ? <Check size={11} className="text-[#109E6C]" /> : <Copy size={11} />}
              <span>{copiedLiveUrl ? 'Copied' : 'Copy'}</span>
            </button>
          )}
        </div>

        {isActiveVisibilityPublished && visibility === 'public' && shareToken && (
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-nous-border/60">
            <div className="min-w-0 font-mono text-[10px] text-nous-subtle truncate">
              Direct unlisted link (also active): <span className="text-nous-text">{runtimeOrigin}/s/{shareToken}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(`${runtimeOrigin}/s/${shareToken}`);
              }}
              className="px-2 py-1 rounded-md border border-nous-border bg-nous-surface hover:border-[#109E6C] font-mono text-[9px] uppercase tracking-wider text-nous-text shrink-0 cursor-pointer"
            >
              Copy /s/
            </button>
          </div>
        )}

        {isActiveVisibilityPublished && (visibility === 'public' || visibility === 'unlisted') && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle mr-1">
              Outside Share:
            </span>
            <a
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                `${manifest.title || 'Mimi::you Edition'}`
              )}&url=${encodeURIComponent(liveShareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-1 rounded-md border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[9.5px] text-nous-text"
            >
              X ↗
            </a>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `${manifest.title || 'Mimi::you Edition'} — ${liveShareUrl}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-1 rounded-md border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[9.5px] text-nous-text"
            >
              WhatsApp ↗
            </a>
            <a
              href={`mailto:?subject=${encodeURIComponent(
                `${manifest.title || 'Mimi::you Edition'}`
              )}&body=${encodeURIComponent(`Read this edition: ${liveShareUrl}`)}`}
              className="px-2 py-1 rounded-md border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[9.5px] text-nous-text"
            >
              Email ↗
            </a>
          </div>
        )}

        {isDifferentHost && isActiveVisibilityPublished && (
          <div className="font-mono text-[10px] text-nous-subtle break-all">
            Canonical slug: {canonicalMimiUrl}
          </div>
        )}

        {publishStatusNote && (
          <div className="font-sans text-xs text-[#0D7A53] dark:text-emerald-400 flex items-center gap-1.5 pt-1">
            <CheckCircle2 size={13} className="shrink-0" />
            <span>{publishStatusNote}</span>
          </div>
        )}
        {publishError && (
          <div className="font-sans text-xs text-amber-700 dark:text-amber-300 pt-1">
            {publishError}
          </div>
        )}

        {onChangeShareBrandingMode && (
          <div className="pt-3 mt-2 border-t border-nous-border space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle font-bold">
                Primary Share Branding (Opt-In)
              </span>
              <span className="font-mono text-[9px] text-nous-subtle">
                {shareBrandingMode === 'calibration'
                  ? 'Calibration card leads first'
                  : 'Issue cover leads first'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Primary share branding">
              <button
                type="button"
                aria-pressed={shareBrandingMode === 'cover'}
                onClick={() => {
                  onChangeShareBrandingMode('cover');
                  if (shareCardPreset.startsWith('calibration_')) {
                    setShareCardPreset('editorial_portrait');
                  }
                }}
                className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  shareBrandingMode === 'cover'
                    ? 'border-nous-text bg-nous-text text-nous-base'
                    : 'border-nous-border bg-nous-surface text-nous-text hover:border-nous-text/50'
                }`}
              >
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.1em]">
                  Edition Cover
                </span>
                <span className={`block text-[10px] mt-0.5 ${shareBrandingMode === 'cover' ? 'opacity-80' : 'text-nous-subtle'}`}>
                  Lead with artwork &amp; masthead
                </span>
              </button>
              <button
                type="button"
                aria-pressed={shareBrandingMode === 'calibration'}
                onClick={() => {
                  onChangeShareBrandingMode('calibration');
                  setShareCardPreset('calibration_landscape');
                }}
                className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  shareBrandingMode === 'calibration'
                    ? 'border-nous-text bg-nous-text text-nous-base'
                    : 'border-nous-border bg-nous-surface text-nous-text hover:border-nous-text/50'
                }`}
              >
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.1em]">
                  Calibration Card
                </span>
                <span className={`block text-[10px] mt-0.5 ${shareBrandingMode === 'calibration' ? 'opacity-80' : 'text-nous-subtle'}`}>
                  4 registers + 1 primary type
                </span>
              </button>
            </div>
          </div>
        )}

        {isActiveVisibilityPublished && (visibility === 'public' || visibility === 'unlisted') && (
          <div className="pt-3 mt-2 border-t border-nous-border space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle font-bold">
                OPEN GRAPH SHARE CARD PREVIEW
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'editorial_portrait', label: 'Editorial 3:4' },
                    { id: 'editorial_story', label: 'Story 9:16' },
                    { id: 'editorial_landscape', label: 'Wide OG' },
                    { id: 'calibration_landscape', label: 'Calibration OG' },
                    { id: 'calibration_portrait', label: 'Calibration 3:4' },
                    { id: 'native', label: 'Native Cover' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`og-preset-${preset.id}`}
                    onClick={() => setShareCardPreset(preset.id)}
                    className={`px-2 py-1 rounded-md font-mono text-[9px] uppercase tracking-wider border transition-colors cursor-pointer ${
                      shareCardPreset === preset.id
                        ? 'bg-nous-text text-nous-base border-nous-text'
                        : 'border-nous-border text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            {(() => {
              const routeKey = visibility === 'public' ? canonicalSlug : shareToken;
              if (!routeKey) return null;
              const modeParam = shareCardPreset === 'native'
                ? 'native'
                : shareCardPreset.startsWith('calibration_')
                ? 'calibration'
                : 'editorial';
              const aspectParam =
                shareCardPreset === 'editorial_landscape' || shareCardPreset === 'calibration_landscape'
                  ? 'landscape'
                  : shareCardPreset === 'editorial_story'
                  ? 'story'
                  : 'portrait';
              const previewSrc = `${runtimeOrigin}/api/publications/${encodeURIComponent(
                routeKey
              )}/og-image?mode=${modeParam}&aspect=${aspectParam}`;
              return (
                <div className="flex flex-col sm:flex-row items-start gap-3">
                  <div
                    className={`overflow-hidden rounded-lg border border-nous-border bg-[#FAF8F5] shrink-0 ${
                      aspectParam === 'landscape'
                        ? 'w-full sm:w-56 aspect-[1200/630]'
                        : aspectParam === 'story'
                        ? 'w-24 aspect-[9/16]'
                        : 'w-32 aspect-[3/4]'
                    }`}
                  >
                    <img
                      src={previewSrc}
                      alt={`${manifest.title || 'Edition'} Open Graph preview`}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <div className="font-serif italic text-sm text-nous-text truncate">
                      {manifest.title || 'Published Edition'}
                    </div>
                    <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                      {modeParam === 'calibration'
                        ? 'Calibration share cards foreground your zine’s 4 chromatic registers, single primary typeface, and concise provenance citations.'
                        : 'Editorial share cards carry your edition’s approved cover and a subtle Public Aperture provenance line (edition number + lineage) in 3:4, 9:16 Story, and 1.91:1 Wide formats.'}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <a
                        href={previewSrc}
                        download={`${canonicalSlug}-${aspectParam}-share-card.png`}
                        className="px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-wider text-nous-text inline-flex items-center gap-1.5"
                      >
                        <Download size={11} />
                        <span>Download {aspectParam === 'story' ? '9:16' : aspectParam === 'landscape' ? 'Wide' : '3:4'} PNG</span>
                      </a>
                      <button
                        type="button"
                        data-testid="link-publisher-open-9x16-btn"
                        onClick={() => openSocialShareCard9x16(buildZineSocialShareSpec(undefined, manifest))}
                        className="px-2.5 py-1.5 rounded-lg border border-[#109E6C]/40 bg-[#E6F7F0] hover:bg-[#D5F2E6] font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[#0D7A53] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Smartphone size={11} />
                        <span>9:16 Share Sheet</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          disabled={isPublishing}
          onClick={handlePublishAndCopy}
          className="flex-1 py-3 px-4 rounded-full bg-nous-text text-nous-base font-sans text-xs font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity shadow-2xs cursor-pointer disabled:opacity-50"
        >
          {isPublishing ? (
            <span>PUBLISHING…</span>
          ) : visibility === 'private' ? (
            <>
              <Lock size={14} />
              <span>SET PRIVATE &amp; REVOKE LINKS</span>
            </>
          ) : isActiveVisibilityPublished ? (
            <>
              <Share2 size={14} />
              <span>UPDATE &amp; COPY LIVE LINK</span>
            </>
          ) : (
            <>
              <Share2 size={14} />
              <span>PUBLISH &amp; COPY LINK</span>
            </>
          )}
        </button>

        {onOpenReaderView && (
          <button
            type="button"
            disabled={isPublishing}
            onClick={() =>
              onOpenReaderView(visibility, {
                allowComments,
                allowDownload,
                allowEmbed: visibility === 'private' ? false : allowEmbed,
                allowSearchIndexing: visibility === 'public',
              })
            }
            className="py-3 px-5 rounded-full border border-[#109E6C] bg-[#E6F7F0] text-[#0D7A53] font-sans text-xs font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-1.5 hover:bg-[#109E6C] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            <span>
              {isActiveVisibilityPublished ? 'OPEN LIVE READER' : 'PUBLISH & OPEN READER'}
            </span>
            <ExternalLink size={13} />
          </button>
        )}
      </div>
    </div>
  );
};

interface EmbedConfiguratorProps {
  isConfirmed?: boolean;
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  activePlateIndex?: number;
  isUpdatingPermission?: boolean;
  onToggleAllowEmbed?: (nextAllowed: boolean) => void;
  onRevokeEmbeds?: () => void;
  onOpenPublishControls?: () => void;
}

export const EmbedConfigurator: React.FC<EmbedConfiguratorProps> = ({
  isConfirmed = false,
  manifest,
  zine,
  activePlateIndex = 0,
  isUpdatingPermission = false,
  onToggleAllowEmbed,
  onRevokeEmbeds,
  onOpenPublishControls,
}) => {
  return (
    <EmbedDistributionPanel
      isConfirmed={isConfirmed}
      manifest={manifest}
      zine={zine}
      activePlateIndex={activePlateIndex}
      isUpdatingPermission={isUpdatingPermission}
      onToggleAllowEmbed={onToggleAllowEmbed}
      onRevokeEmbeds={onRevokeEmbeds}
      onOpenPublishControls={onOpenPublishControls}
    />
  );
};

interface PDFExportPanelProps {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  activePlateIndex?: number;
  onSelectPlateIndex?: (idx: number) => void;
}

export const PDFExportPanel: React.FC<PDFExportPanelProps> = ({
  manifest,
  zine,
  activePlateIndex = 0,
  onSelectPlateIndex,
}) => {
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const plates = resolveExportPlatesWithImages(manifest, zine);
  const activePlate = plates[activePlateIndex] || plates[0];

  const notifyStatus = (msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote(null), 3200);
  };

  const handleExportPrintReadyPdf = async () => {
    setIsExportingPdf(true);
    try {
      const outcome = await exportZineAsPrintReadyPdf({ manifest, zine });
      notifyStatus(
        outcome.ok
          ? outcome.message
          : outcome.message || 'Unable to compile print-ready PDF right now.'
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintA4Pdf = () => {
    triggerA4PdfPrint(manifest, zine);
    notifyStatus('A4 Archival Monograph print dialog opened (save as PDF).');
  };

  const handleDownloadA4Html = () => {
    downloadA4MonographHtml(manifest, zine);
    notifyStatus(`Downloaded A4 Monograph (${plates.length} plates + images).`);
  };

  const handleExportSinglePlatePng = async (preferSheet = false) => {
    setIsExportingPng(true);
    try {
      const ok = await exportSinglePlatePng({
        manifest,
        zine,
        plateIndex: activePlateIndex,
        format: 'plate-a4',
        preferSheet,
      });
      notifyStatus(
        ok
          ? `Opened PNG Export Setup for Plate ${String(activePlateIndex + 1).padStart(2, '0')} (choose A4/Letter & Portrait/Landscape).`
          : 'Plate image export unavailable in this context.'
      );
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleExportAllPlatesPngs = async () => {
    setIsExportingPng(true);
    try {
      const count = await exportAllPlatesPngs({
        manifest,
        zine,
        format: 'plate-a4',
      });
      notifyStatus(
        count > 0
          ? `Opened PNG Export Setup for ${count} plates (choose paper size & orientation).`
          : 'Unable to open Plate PNG pack setup.'
      );
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleExportSinglePlateA4 = () => {
    triggerA4PdfPrint(manifest, zine, activePlateIndex);
    notifyStatus(`Opened A4 print sheet for Plate ${String(activePlateIndex + 1).padStart(2, '0')}.`);
  };

  const handleExport9x16Single = async (preferSheet = false) => {
    setIsExportingPng(true);
    try {
      const ok = await exportSinglePlatePng({
        manifest,
        zine,
        plateIndex: activePlateIndex,
        format: '9:16',
        preferSheet,
      });
      notifyStatus(
        ok
          ? `Opened PNG Export Setup for Plate ${String(activePlateIndex + 1).padStart(2, '0')} (choose Portrait 9:16 or Landscape 16:9).`
          : '9:16 PNG export unavailable.'
      );
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleExport9x16All = async () => {
    setIsExportingPng(true);
    try {
      const count = await exportAllPlatesPngs({
        manifest,
        zine,
        format: '9:16',
      });
      notifyStatus(
        count > 0
          ? `Opened PNG Export Setup for ${count} story cards (choose Portrait 9:16 or Landscape 16:9).`
          : 'Unable to open story PNG pack setup.'
      );
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleDownload9x16Deck = () => {
    downloadVertical9x16DeckHtml(manifest, zine);
    notifyStatus('Downloaded 9:16 Vertical Editorial Series HTML.');
  };

  return (
    <div className="space-y-5">
      {statusNote && (
        <div className="p-3 rounded-xl border border-[#109E6C]/40 bg-[#E6F7F0] text-[#0D7A53] font-mono text-[10px] uppercase tracking-wider flex items-center gap-2">
          <CheckCircle2 size={14} className="shrink-0" />
          <span>{statusNote}</span>
        </div>
      )}

      {/* 1. Archival & Social Reader PDF */}
      <div className="p-4 rounded-2xl border border-nous-border bg-nous-panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold block">
              01 · Archival &amp; Reader PDF
            </span>
            <h4 className="font-serif italic text-xl text-nous-text">
              Editorial Monograph PDF ({plates.length} Plates)
            </h4>
          </div>
          <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
            A4 / Letter · 4:5 Social Reader · 3 Themes
          </span>
        </div>

        <p className="font-sans text-xs text-nous-subtle leading-relaxed">
          Typeset with crisp editorial body serif prose and generous gallery margins. Choose Print Monograph (A4 / US Letter) or 4:5 Social Reader PDF for LinkedIn and mobile reading, in Editorial Paper, Warm Parchment, or Gallery Dark.
        </p>

        <div className="space-y-2.5">
          <div className="grid sm:grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="export-a4-pdf-file-btn"
              disabled={isExportingPdf}
              onClick={() => void handleExportPrintReadyPdf()}
              className="w-full py-3 px-4 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Download size={14} />
              <span>{isExportingPdf ? 'OPENING PDF STUDIO...' : 'PRINT MONOGRAPH PDF'}</span>
            </button>

            <button
              type="button"
              data-testid="export-social-reader-pdf-btn"
              disabled={isExportingPdf}
              onClick={async () => {
                setIsExportingPdf(true);
                try {
                  const outcome = await exportZineAsPrintReadyPdf({
                    manifest,
                    zine,
                    layoutPreset: 'social-book',
                  });
                  notifyStatus(
                    outcome.ok
                      ? outcome.message
                      : outcome.message || 'Unable to open 4:5 Social Reader PDF studio.'
                  );
                } finally {
                  setIsExportingPdf(false);
                }
              }}
              className="w-full py-3 px-4 rounded-full border border-[#109E6C] bg-[#109E6C]/10 hover:bg-[#109E6C] text-[#0D7A53] dark:text-emerald-300 hover:text-white font-sans text-xs font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <FileText size={14} />
              <span>4:5 SOCIAL READER PDF</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              data-testid="export-a4-pdf-print-btn"
              onClick={handlePrintA4Pdf}
              className="flex-1 py-2.5 px-4 rounded-full bg-nous-text text-nous-base font-sans text-xs font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Printer size={14} />
              <span>OPEN PRINT DIALOG</span>
            </button>

            <button
              type="button"
              data-testid="export-a4-html-btn"
              onClick={handleDownloadA4Html}
              className="py-2.5 px-4 rounded-full border border-nous-border bg-nous-surface text-nous-text font-sans text-xs font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-1.5 hover:border-nous-text transition-colors cursor-pointer"
            >
              <Download size={14} />
              <span>DOWNLOAD A4 SHEET (.HTML)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Plate-by-Plate Export (with Images) */}
      <div className="p-4 rounded-2xl border border-nous-border bg-nous-panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold block">
              02 // PLATE-BY-PLATE EXPORT (WITH IMAGES)
            </span>
            <h4 className="font-serif italic text-xl text-nous-text">
              Individual Plate Folio Sheets
            </h4>
          </div>
          {onSelectPlateIndex && (
            <div className="flex items-center gap-1 flex-wrap">
              {plates.map((p, idx) => (
                <button
                  key={p.plateCode || idx}
                  type="button"
                  onClick={() => onSelectPlateIndex(idx)}
                  className={`px-2 py-1 rounded-lg font-mono text-[9px] uppercase cursor-pointer border ${
                    idx === activePlateIndex
                      ? 'bg-[#141413] text-white border-[#141413] font-bold'
                      : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
                  }`}
                >
                  P{String(idx + 1).padStart(2, '0')}
                </button>
              ))}
            </div>
          )}
        </div>

        {activePlate && (
          <div className="flex items-center gap-3 p-2.5 rounded-xl border border-nous-border bg-nous-surface">
            {activePlate.imageUrl && (
              <img
                src={activePlate.imageUrl}
                alt={activePlate.headline}
                className="w-14 h-14 rounded-lg object-cover border border-nous-border shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] font-bold block">
                ACTIVE: PLATE_{String(activePlateIndex + 1).padStart(2, '0')}
              </span>
              <p className="font-serif italic text-base text-nous-text truncate">
                {activePlate.headline}
              </p>
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <button
            type="button"
            data-testid="export-plate-png-btn"
            disabled={isExportingPng}
            onClick={() => void handleExportSinglePlatePng(false)}
            className="py-2.5 px-3 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <ImageIcon size={13} />
            <span>PLATE {String(activePlateIndex + 1).padStart(2, '0')} PNG</span>
          </button>

          <button
            type="button"
            data-testid="export-plate-share-btn"
            disabled={isExportingPng}
            onClick={() => void handleExportSinglePlatePng(true)}
            className="py-2.5 px-3 rounded-full border border-[#109E6C]/40 bg-[#E6F7F0] hover:bg-[#D5F2E6] text-[#0D7A53] font-mono text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Share2 size={13} />
            <span>SHARE / PWA SAVE</span>
          </button>

          <button
            type="button"
            data-testid="export-all-plates-png-btn"
            disabled={isExportingPng}
            onClick={handleExportAllPlatesPngs}
            className="py-2.5 px-3 rounded-full border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text font-mono text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Layers size={13} />
            <span>ALL PLATES ({plates.length} PNGs)</span>
          </button>

          <button
            type="button"
            data-testid="export-plate-a4-btn"
            onClick={handleExportSinglePlateA4}
            className="py-2.5 px-3 rounded-full border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text font-mono text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileText size={13} />
            <span>PLATE A4 PDF</span>
          </button>
        </div>
      </div>

      {/* 3. Social Post & Carousel Exports */}
      <div className="p-4 rounded-2xl border border-nous-border bg-nous-panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold block">
              03 · Social Posts, Carousels &amp; Stories
            </span>
            <h4 className="font-serif italic text-xl text-nous-text">
              Social Carousel &amp; Story Cards (4:5 · 9:16 · 1:1 · 16:9)
            </h4>
          </div>
          <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
            Feed Carousels · Stories · Ready Captions
          </span>
        </div>

        <div className="grid sm:grid-cols-12 gap-4 items-center">
          {activePlate && (
            <div className="sm:col-span-4 mx-auto w-full max-w-[148px] aspect-[4/5] rounded-xl border border-[#D8D3CA] bg-[#FAF8F5] text-[#141413] p-2.5 flex flex-col justify-between shadow-xs overflow-hidden">
              <div className="flex justify-between font-mono text-[6px] uppercase tracking-widest text-[#6E6A63] border-b border-[#E5E0D8] pb-1">
                <span>MIMI</span>
                <span className="text-[#0D7A53] font-semibold">
                  0{activePlateIndex + 1}/0{Math.max(1, plates.length)}
                </span>
              </div>
              {activePlate.imageUrl && (
                <img
                  src={activePlate.imageUrl}
                  alt={activePlate.headline}
                  className="w-full h-24 object-cover rounded border border-[#E5E0D8]"
                />
              )}
              <div className="space-y-0.5">
                <div className="font-serif italic text-[10.5px] leading-tight line-clamp-2">
                  {activePlate.headline}
                </div>
                <div className="font-serif text-[7px] text-[#524E48] line-clamp-2 border-l border-[#109E6C] pl-1">
                  {activePlate.bodyCopy}
                </div>
              </div>
              <div className="font-mono text-[6px] uppercase text-[#0D7A53] border-t border-[#E5E0D8] pt-1 flex justify-between">
                <span>4:5 FEED</span>
                <span>{manifest.provenanceCode || 'NM-001'}</span>
              </div>
            </div>
          )}

          <div className="sm:col-span-8 space-y-2.5">
            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
              Export a complete swipeable Carousel Pack (Cover + Plates + Closing Provocation) or single social cards in 4:5 Feed, 9:16 Story, 1:1 Square, or 16:9 Wide across Alabaster, Obsidian, Full-Bleed, and Parchment themes—complete with ready-to-post captions.
            </p>
            <div className="flex flex-col gap-2">
              <div className="grid sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="export-social-carousel-pack-btn"
                  onClick={() => {
                    void exportZineSocialCarouselPack({
                      zine,
                      manifest,
                      socialAspect: '4:5',
                      theme: 'alabaster',
                    });
                    notifyStatus('Opened Social Carousel Pack Studio (4:5 / 9:16 · 4 Themes).');
                  }}
                  className="sm:col-span-2 w-full py-2.5 px-4 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Layers size={13} />
                  <span>EXPORT SOCIAL CAROUSEL PACK (4:5 / 9:16)</span>
                </button>

                <button
                  type="button"
                  data-testid="export-9x16-edition-cover-btn"
                  onClick={() => {
                    openSocialShareCard9x16(buildZineSocialShareSpec(zine, manifest), {
                      initialAspect: '4:5',
                    });
                    notifyStatus('Opened Social Edition Cover Card Studio.');
                  }}
                  className="w-full py-2.5 px-4 rounded-full bg-nous-text text-nous-base font-mono text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <Smartphone size={13} />
                  <span>COVER POST CARD (4:5 / 9:16)</span>
                </button>

                <button
                  type="button"
                  data-testid="export-9x16-single-btn"
                  disabled={isExportingPng}
                  onClick={() => void handleExport9x16Single(false)}
                  className="w-full py-2.5 px-4 rounded-full border border-[#109E6C]/40 bg-[#E6F7F0] hover:bg-[#D5F2E6] text-[#0D7A53] font-mono text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Smartphone size={13} />
                  <span>PLATE {String(activePlateIndex + 1).padStart(2, '0')} SOCIAL PNG</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  data-testid="export-9x16-share-btn"
                  disabled={isExportingPng}
                  onClick={() => void handleExport9x16Single(true)}
                  className="py-2 px-3 rounded-full border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text font-mono text-[9.5px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Share2 size={12} />
                  <span>SHARE CARD</span>
                </button>
                <button
                  type="button"
                  data-testid="export-9x16-all-btn"
                  disabled={isExportingPng}
                  onClick={handleExport9x16All}
                  className="py-2 px-3 rounded-full border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text font-mono text-[9.5px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Download size={12} />
                  <span>ALL PLATES</span>
                </button>
                <button
                  type="button"
                  data-testid="export-9x16-deck-btn"
                  onClick={handleDownload9x16Deck}
                  className="py-2 px-3 rounded-full border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text font-mono text-[9.5px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileText size={12} />
                  <span>STORY DECK</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface JSONBackupPanelProps {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  isPersisted?: boolean;
  onSemanticExported?: (canonicalUrl: string) => void;
}

export const JSONBackupPanel: React.FC<JSONBackupPanelProps> = ({
  manifest,
  zine,
  isPersisted = false,
  onSemanticExported,
}) => {
  const [copiedSemantic, setCopiedSemantic] = useState(false);
  const [showSemanticPreview, setShowSemanticPreview] = useState(false);
  const [curatedZine, setCuratedZine] = useState<ZineMetadata | null>(zine || null);

  React.useEffect(() => {
    setCuratedZine(zine || null);
  }, [zine]);

  const effectiveZine = curatedZine || zine || null;

  const eligibility = evaluateSemanticEditionEligibility({
    visibility: manifest.visibility,
    slug: manifest.slug || zine?.slug,
    isPersisted,
    publishedUrl: manifest.publishedUrl,
    title: manifest.title || zine?.title,
    allowSearchIndexing: manifest.allowSearchIndexing,
  });

  const semanticPayload = eligibility.eligible
    ? buildPublicPublicationJsonLd({
        zine,
        manifest,
        visibility: manifest.visibility,
        isPersisted,
        slug: eligibility.canonicalSlug,
        publishedUrl: manifest.publishedUrl,
        allowSearchIndexing: manifest.allowSearchIndexing,
      })
    : null;

  const semanticJsonString = semanticPayload
    ? JSON.stringify(semanticPayload, null, 2)
    : '';

  const handleDownloadManifest = () => {
    const safeManifest = buildSanitizedEditionManifestJson(manifest);
    const dataStr =
      'data:text/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify(safeManifest, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `mimi_manifest_${safeManifest.editionId}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleDownloadSemanticJsonLd = () => {
    if (!eligibility.eligible || !semanticPayload || !eligibility.canonicalSlug) return;
    const blob = new Blob([semanticJsonString], {
      type: 'application/ld+json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', url);
    downloadAnchor.setAttribute(
      'download',
      `mimi_semantic_${eligibility.canonicalSlug}.jsonld`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (eligibility.canonicalUrl) {
      onSemanticExported?.(eligibility.canonicalUrl);
    }
  };

  const handleCopySemanticJsonLd = () => {
    if (!eligibility.eligible || !semanticJsonString) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(semanticJsonString).catch(() => {});
      setCopiedSemantic(true);
      setTimeout(() => setCopiedSemantic(false), 2000);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Workspace Archive (.json) — Unchanged full workspace manifest */}
      <div
        data-testid="workspace-archive-json-card"
        className="p-4 border border-nous-border bg-nous-panel space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle block">
              01 · COMPLETE WORKSPACE ARCHIVE (.JSON)
            </span>
            <h4 className="font-serif italic text-xl text-nous-text mt-0.5">
              Workspace Archive (.json)
            </h4>
            <p className="font-sans text-xs text-nous-subtle mt-1 leading-relaxed">
              Full versioned project manifest containing all {manifest.plates.length} plates, layout presentation, treatments, and verified provenance.
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="download-workspace-archive-btn"
          onClick={handleDownloadManifest}
          className="w-full py-3 px-4 bg-nous-text text-nous-base font-sans text-xs font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
        >
          <FileCode size={14} />
          <span>DOWNLOAD WORKSPACE ARCHIVE (.JSON)</span>
        </button>
      </div>

      {/* 1b. Edition Context Colophon (Public-Facing Account + Author Provenance Boundary + Reference Disclosure) */}
      {(manifest.contextColophon || effectiveZine) && (() => {
        const liveColophon = effectiveZine
          ? compileEditionContextColophon({
              zine: effectiveZine,
              apertureReport: projectPublicAperture(effectiveZine, {
                visibility: manifest.visibility,
              }).apertureReport,
              operationReceipts: getAuthorizedOperationRecords(),
              visibility: manifest.visibility,
            })
          : manifest.contextColophon!;
        const authorRefs = effectiveZine
          ? extractAuthorCuratedReferences(effectiveZine)
          : undefined;
        return (
          <ContextColophonCard
            colophon={liveColophon}
            mode="author"
            compact
            authorReferences={authorRefs}
            onToggleReferenceDisclosure={
              effectiveZine
                ? (ref, nextInclude) => {
                    const updated = setZineReferenceDisclosure(effectiveZine, ref, nextInclude);
                    setCuratedZine(updated);
                    saveZineLocally(updated, updated.userId);
                  }
                : undefined
            }
            onDownloadManifest={() => {
              const publicSafe = stripPrivateColophonForPublicAperture(liveColophon);
              const dataStr =
                'data:text/json;charset=utf-8,' +
                encodeURIComponent(JSON.stringify(publicSafe, null, 2));
              const anchor = document.createElement('a');
              anchor.setAttribute('href', dataStr);
              anchor.setAttribute('download', `mimi_colophon_${manifest.editionId}.json`);
              document.body.appendChild(anchor);
              anchor.click();
              anchor.remove();
            }}
          />
        );
      })()}

      {/* 2. Semantic Edition (.jsonld) — Canonical PublicationIssue JSON-LD */}
      <div
        data-testid="semantic-edition-jsonld-card"
        className="p-4 border border-nous-border bg-nous-panel space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#0D7A53] block">
              02 · CANONICAL LINKED DATA (.JSONLD)
            </span>
            <h4 className="font-serif italic text-xl text-nous-text mt-0.5">
              Semantic Edition (.jsonld)
            </h4>
            <p className="font-sans text-xs text-nous-subtle mt-1 leading-relaxed">
              Compact Schema.org <code className="font-mono text-[11px]">PublicationIssue</code> graph linked to mimi::you Proscenium (<code className="font-mono text-[11px]">#periodical</code>) and <code className="font-mono text-[11px]">WebApplication</code>—containing approved public metadata only.
            </p>
          </div>

          <span className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 border border-nous-border bg-nous-surface text-nous-subtle flex items-center gap-1.5">
            {eligibility.eligible ? (
              <>
                <Globe size={11} className="text-[#0D7A53]" />
                <span className="text-[#0D7A53]">Public Eligible</span>
              </>
            ) : (
              <>
                <Lock size={11} />
                <span>Restricted</span>
              </>
            )}
          </span>
        </div>

        {eligibility.eligible && eligibility.publicationId ? (
          <div className="space-y-3">
            <div className="px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] font-mono text-[11px] text-[#524E48] flex flex-wrap items-center justify-between gap-2">
              <span className="truncate">{eligibility.publicationId}</span>
              <button
                type="button"
                onClick={() => setShowSemanticPreview((prev) => !prev)}
                className="text-[#0D7A53] underline text-[10px] uppercase tracking-wider cursor-pointer"
              >
                {showSemanticPreview ? 'Hide Graph' : 'Inspect JSON-LD'}
              </button>
            </div>

            {showSemanticPreview && (
              <pre
                data-testid="semantic-edition-preview"
                className="p-3 border border-nous-border bg-zinc-950 text-zinc-200 font-mono text-[11px] leading-relaxed max-h-52 overflow-auto"
              >
                {semanticJsonString}
              </pre>
            )}

            <div className="grid sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="download-semantic-jsonld-btn"
                onClick={handleDownloadSemanticJsonLd}
                className="py-2.5 px-4 bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Download size={14} />
                <span>DOWNLOAD SEMANTIC (.JSONLD)</span>
              </button>

              <button
                type="button"
                data-testid="copy-semantic-jsonld-btn"
                onClick={handleCopySemanticJsonLd}
                className="py-2.5 px-4 border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text font-sans text-xs font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copiedSemantic ? (
                  <>
                    <Check size={14} className="text-[#109E6C]" />
                    <span>JSON-LD COPIED</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    <span>COPY JSON-LD</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div
            data-testid="semantic-edition-ineligible-notice"
            className="p-3.5 border border-[#D8D3CA] bg-[#FAF8F5] space-y-1.5 text-xs text-[#524E48]"
          >
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#1C1917] font-semibold">
              Public Semantic Export Unavailable
            </div>
            <ul className="list-disc pl-4 space-y-1 font-sans text-xs leading-relaxed">
              {eligibility.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            <p className="font-sans text-[11px] text-[#6E6A63] pt-1">
              Publish this edition as <strong>Public</strong> in the Link tab first. Private, draft, clique, and unlisted editions remain protected from public linked-data emission.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

interface PublicationLedgerViewProps {
  ledger: PublicationLedgerRecord[];
}

export const PublicationLedgerView: React.FC<PublicationLedgerViewProps> = ({
  ledger,
}) => {
  return (
    <div className="space-y-3 pt-2">
      <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-nous-subtle font-bold block">
        PUBLICATION LEDGER // HISTORICAL TIMELINE
      </span>

      <div className="space-y-2">
        {ledger.map((rec) => (
          <div
            key={rec.id}
            className="p-3 rounded-xl border border-nous-border bg-nous-surface flex items-start gap-3 shadow-2xs"
          >
            <CheckCircle2 size={15} className="text-[#109E6C] shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-nous-text">
                  {rec.action.replace('_', ' ').toUpperCase()}
                </span>
                <span className="font-mono text-[9px] text-nous-subtle shrink-0">
                  {new Date(rec.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="font-sans text-[11px] text-nous-subtle mt-0.5">
                {rec.details}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

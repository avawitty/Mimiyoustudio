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

interface LinkPublisherProps {
  manifest: PublicationEditionManifest;
  isPersisted?: boolean;
  isPublishing?: boolean;
  publishStatusNote?: string | null;
  publishError?: string | null;
  onPublishLink: (
    visibility: PublicationVisibility,
    options?: { allowComments: boolean; allowDownload: boolean }
  ) => void;
  onOpenReaderView?: (
    visibility?: PublicationVisibility,
    options?: { allowComments: boolean; allowDownload: boolean }
  ) => void;
}

export const LinkPublisher: React.FC<LinkPublisherProps> = ({
  manifest,
  isPersisted = false,
  isPublishing = false,
  publishStatusNote = null,
  publishError = null,
  onPublishLink,
  onOpenReaderView,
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
  const [copiedLiveUrl, setCopiedLiveUrl] = useState(false);
  const [shareCardPreset, setShareCardPreset] = useState<
    'editorial_portrait' | 'editorial_story' | 'editorial_landscape' | 'native'
  >('editorial_portrait');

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
    onPublishLink(visibility, { allowComments, allowDownload });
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
                Unlisted — Share Link (Default)
              </span>
              <span className="font-sans text-[11px] text-nous-subtle">
                Anyone with the token link can read; not indexed publicly.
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
                Public — Listed in Archive
              </span>
              <span className="font-sans text-[11px] text-nous-subtle">
                Canonical /z/{canonicalSlug} Proscenium edition &amp; archive discovery.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text cursor-pointer transition-colors">
            <input
              type="radio"
              name="visibility"
              value="clique"
              checked={visibility === 'clique'}
              onChange={() => setVisibility('clique')}
              className="accent-[#109E6C] mt-0.5"
            />
            <div>
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider block text-nous-text">
                Clique — Invited Circle Only
              </span>
              <span className="font-sans text-[11px] text-nous-subtle">
                Restricted to authenticated members of your Clique circle.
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
                Private — Author Only
              </span>
              <span className="font-sans text-[11px] text-nous-subtle">
                Revokes external reader access; visible only in your Studio.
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
              const modeParam = shareCardPreset === 'native' ? 'native' : 'editorial';
              const aspectParam =
                shareCardPreset === 'editorial_landscape'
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
                      shareCardPreset === 'editorial_landscape'
                        ? 'w-full sm:w-56 aspect-[1200/630]'
                        : shareCardPreset === 'editorial_story'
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
                      Editorial share cards carry your edition&apos;s approved cover and a subtle Public Aperture provenance line (edition number + lineage) in 3:4, 9:16 Story, and 1.91:1 Wide formats.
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
            onClick={() => onOpenReaderView(visibility, { allowComments, allowDownload })}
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
}

export const EmbedConfigurator: React.FC<EmbedConfiguratorProps> = ({
  isConfirmed = false,
  manifest,
  zine,
  activePlateIndex = 0,
}) => {
  const [darkReader, setDarkReader] = useState(false);
  const [aspect, setAspect] = useState<EmbedAspectPreset>('4:3');
  const [embedKind, setEmbedKind] = useState<EmbedFormatKind>('iframe');
  const [includeAllPlates, setIncludeAllPlates] = useState(true);
  const [copied, setCopied] = useState(false);

  const theme: EmbedThemeMode = darkReader ? 'dark' : 'light';
  const publicEmbedProjection = zine
    ? projectPublicAperture(zine, { embed: true, visibility: manifest.visibility })
    : null;
  const projectedZine = publicEmbedProjection?.zine || zine;
  const apertureReport = publicEmbedProjection?.apertureReport || null;

  const embedPkg = buildImageRichEmbedPackage(manifest, projectedZine, {
    aspect,
    theme,
    plateIndex: activePlateIndex,
    includeAllPlates,
  });

  const activeSnippet = !isConfirmed ? 'Confirm publication in the Link controls before creating a hosted embed or linked card.' :
    embedKind === 'iframe'
      ? embedPkg.iframeHtml
      : embedKind === 'html-card'
      ? embedPkg.staticHtmlWithImages
      : embedPkg.markdownImageCard;

  const previewPlates = resolveExportPlatesWithImages(manifest, projectedZine);
  const activePreviewPlate = previewPlates[activePlateIndex] || previewPlates[0];

  const handleCopyCode = () => {
    if (!isConfirmed) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(activeSnippet).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="font-serif italic text-xl text-nous-text">
            Image-Rich Embeddable Folio
          </h4>
          <p className="font-sans text-xs text-nous-subtle mt-0.5">
            Interactive lightbox, 9:16 story frame, or self-contained HTML cards with full plate imagery.
          </p>
        </div>
        <span className="font-mono text-[11px] text-[#0D7A53] tabular-nums">
          {previewPlates.filter((p) => Boolean(p.imageUrl)).length}/{previewPlates.length} plates linked
        </span>
      </div>

      {apertureReport && (
        <div
          data-testid="embed-public-aperture-summary"
          className="px-3.5 py-2.5 rounded-xl border border-nous-border bg-nous-panel flex flex-wrap items-center justify-between gap-2 text-xs font-sans text-nous-subtle"
        >
          <span className="text-nous-text font-medium">Public Aperture Projection</span>
          <span className="font-mono text-[11px] tabular-nums">
            {apertureReport.publicPlatesCount} public plates · {apertureReport.disclosedSourcesCount}{' '}
            disclosed sources · {apertureReport.withheldPrivateItemsCount} private workspace items
            withheld
          </span>
        </div>
      )}

      {/* Live Visual Preview Including Image */}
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
            <span>EMBED PREVIEW // {aspect}</span>
            <span>
              PLATE {String(activePlateIndex + 1).padStart(2, '0')} OF{' '}
              {String(previewPlates.length).padStart(2, '0')}
            </span>
          </div>

          <div
            className={`mx-auto rounded-xl overflow-hidden border ${
              darkReader ? 'border-zinc-800 bg-[#18181B]' : 'border-[#E5E0D8] bg-white'
            } ${aspect === '9:16' ? 'max-w-[185px]' : aspect === '3:4' ? 'max-w-[240px]' : 'w-full'}`}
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
                    : 'aspect-[16/9] max-h-[190px]'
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

      {/* Aspect + Embed Mode Controls */}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block">
            FRAME ASPECT RATIO
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(['4:3', '9:16', '3:4'] as EmbedAspectPreset[]).map((preset) => (
              <button
                key={preset}
                type="button"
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

      <div className="flex flex-wrap items-center gap-4">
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

      <div className="p-3.5 rounded-xl border border-nous-border bg-zinc-900 text-zinc-200 font-mono text-[11px] leading-relaxed break-all max-h-36 overflow-y-auto select-all">
        {activeSnippet}
      </div>

      <button
        type="button"
        disabled={!isConfirmed}
        onClick={handleCopyCode}
        className="w-full py-3 px-4 rounded-full bg-nous-text text-nous-base font-sans text-xs font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity shadow-2xs cursor-pointer"
      >
        {copied ? (
          <>
            <Check size={14} className="text-[#109E6C]" />
            <span>EMBED CODE COPIED</span>
          </>
        ) : (
          <>
            <Code size={14} />
            <span>COPY EMBED CODE ({embedKind.toUpperCase()})</span>
          </>
        )}
      </button>
    </div>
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

      {/* 1. A4 Archival PDF Monograph */}
      <div className="p-4 rounded-2xl border border-nous-border bg-nous-panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold block">
              01 // A4 ARCHIVAL MONOGRAPH PDF
            </span>
            <h4 className="font-serif italic text-xl text-nous-text">
              Editorial A4 Monograph ({plates.length} Plates)
            </h4>
          </div>
          <span className="px-2.5 py-1 rounded-full border border-nous-border bg-nous-surface font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
            A4 / LETTER · PORTRAIT OR LANDSCAPE
          </span>
        </div>

        <p className="font-sans text-xs text-nous-subtle leading-relaxed">
          Typeset to the Mimi archival specification: choose A4 or US Letter and Portrait or Landscape before compiling your emerald-ruled Synthesis, Oracular Judgment, Semiotic Touchpoints, intact Plate spreads, and Colophon.
        </p>

        <div className="space-y-2.5">
          <button
            type="button"
            data-testid="export-a4-pdf-file-btn"
            disabled={isExportingPdf}
            onClick={() => void handleExportPrintReadyPdf()}
            className="w-full py-3 px-4 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download size={14} />
            <span>{isExportingPdf ? 'OPENING PDF EXPORT...' : 'EXPORT PRINT-READY PDF (A4 / LETTER)'}</span>
          </button>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              data-testid="export-a4-pdf-print-btn"
              onClick={handlePrintA4Pdf}
              className="flex-1 py-2.5 px-4 rounded-full bg-nous-text text-nous-base font-sans text-xs font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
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

      {/* 3. 9:16 Vertical Export */}
      <div className="p-4 rounded-2xl border border-nous-border bg-nous-panel space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold block">
              03 // 9:16 VERTICAL STORY EXPORT
            </span>
            <h4 className="font-serif italic text-xl text-nous-text">
              9:16 Editorial Story Cards (1080×1920)
            </h4>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-nous-surface border border-nous-border font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
            REELS · STORIES · MOBILE FOLIO
          </span>
        </div>

        <div className="grid sm:grid-cols-12 gap-4 items-center">
          {activePlate && (
            <div className="sm:col-span-4 mx-auto w-full max-w-[140px] aspect-[9/16] rounded-xl border border-[#D8D3CA] bg-[#FAF8F5] text-[#141413] p-2.5 flex flex-col justify-between shadow-xs overflow-hidden">
              <div className="flex justify-between font-mono text-[6px] uppercase tracking-widest text-[#6E6A63] border-b border-[#E5E0D8] pb-1">
                <span>MIMI</span>
                <span>P{String(activePlateIndex + 1).padStart(2, '0')}</span>
              </div>
              {activePlate.imageUrl && (
                <img
                  src={activePlate.imageUrl}
                  alt={activePlate.headline}
                  className="w-full h-24 object-cover rounded border border-[#E5E0D8]"
                />
              )}
              <div className="space-y-0.5">
                <div className="font-serif italic text-[10px] leading-tight line-clamp-2">
                  {activePlate.headline}
                </div>
                <div className="font-serif italic text-[7px] text-[#524E48] line-clamp-2 border-l border-[#109E6C] pl-1">
                  {activePlate.bodyCopy}
                </div>
              </div>
              <div className="font-mono text-[6px] uppercase text-[#0D7A53] border-t border-[#E5E0D8] pt-1 flex justify-between">
                <span>9:16</span>
                <span>{manifest.provenanceCode || 'NM-001'}</span>
              </div>
            </div>
          )}

          <div className="sm:col-span-8 space-y-2.5">
            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
              Renders each plate with its full-bleed artwork, Cormorant Garamond headline, and left-ruled commentary into crisp 1080×1920 PNGs or a vertical 9:16 story deck.
            </p>
            <div className="flex flex-col gap-2">
              <div className="grid sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="export-9x16-edition-cover-btn"
                  onClick={() => {
                    openSocialShareCard9x16(buildZineSocialShareSpec(zine, manifest));
                    notifyStatus('Opened 9:16 Edition Story Share Card with Public Aperture provenance.');
                  }}
                  className="sm:col-span-2 w-full py-2.5 px-4 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Smartphone size={13} />
                  <span>9:16 EDITION COVER CARD (WITH PROVENANCE)</span>
                </button>

                <button
                  type="button"
                  data-testid="export-9x16-single-btn"
                  disabled={isExportingPng}
                  onClick={() => void handleExport9x16Single(false)}
                  className="w-full py-2.5 px-4 rounded-full bg-nous-text text-nous-base font-mono text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                >
                  <Smartphone size={13} />
                  <span>PLATE {String(activePlateIndex + 1).padStart(2, '0')} 9:16 PNG</span>
                </button>

                <button
                  type="button"
                  data-testid="export-9x16-share-btn"
                  disabled={isExportingPng}
                  onClick={() => void handleExport9x16Single(true)}
                  className="w-full py-2.5 px-4 rounded-full border border-[#109E6C]/40 bg-[#E6F7F0] hover:bg-[#D5F2E6] text-[#0D7A53] font-mono text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Share2 size={13} />
                  <span>SHARE / SAVE 9:16</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="export-9x16-all-btn"
                  disabled={isExportingPng}
                  onClick={handleExport9x16All}
                  className="py-2 px-3 rounded-full border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text font-mono text-[9.5px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Download size={12} />
                  <span>ALL 9:16 PNGs</span>
                </button>
                <button
                  type="button"
                  data-testid="export-9x16-deck-btn"
                  onClick={handleDownload9x16Deck}
                  className="py-2 px-3 rounded-full border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text font-mono text-[9.5px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FileText size={12} />
                  <span>9:16 STORY DECK</span>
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
  });

  const semanticPayload = eligibility.eligible
    ? buildPublicPublicationJsonLd({
        zine,
        manifest,
        visibility: manifest.visibility,
        isPersisted,
        slug: eligibility.canonicalSlug,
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

import { projectPublicAperture } from '../utils/publicAperture';
import { publishConfirmedEdition } from '../services/publicationClient';
import React, { useState, useEffect } from 'react';
import {
  ZineMetadata,
  PublicationEditionManifest,
  PublicationLedgerRecord,
  PublicationVisibility,
  ExportDistributionFormat,
} from '../types';
import {
  buildEditionManifestFromZine,
  saveEditionManifest,
  getPublicationLedger,
  recordLedgerAction,
  saveZinePublication,
  getZinePublication,
  saveZineLocally,
  buildZineSlug,
} from '../services/localArchive';
import {
  fetchSharedPublicationFromCloud,
  getStoredStableShareToken,
  isValidShareToken,
} from '../services/sharedPublicationStore';
import { PressProofLightbox } from './PressProofLightbox';
import { PlateNavigator } from './PlateNavigator';
import { DevicePreviewToggle } from './DevicePreviewToggle';
import {
  LinkPublisher,
  EmbedConfigurator,
  PDFExportPanel,
  JSONBackupPanel,
  PublicationLedgerView,
} from './ExportDistributionPanels';
import {
  X,
  Link as LinkIcon,
  Code,
  FileText,
  FileCode,
  Package,
} from 'lucide-react';
import { SovereignManuscriptPanel } from './SovereignManuscriptPanel';
import {
  buildEditorialCheckpoint,
  EditorialCheckpointSpec,
  recordAuthorizedOperation,
  reconcileOperationResult,
} from '../utils/editorialCheckpoint';
import { EditorialCheckpointModal } from './EditorialCheckpointModal';
import {
  buildEditionRegisterEntry,
  recordEditionRegisterEntry,
  recordExposureEvent,
} from '../utils/crossChamberContinuity';
import { resolveZineContinuumBridge } from '../utils/continuumBridge';

interface ExportChamberProps {
  zine: ZineMetadata;
  isOpen: boolean;
  onClose: () => void;
}

export const ExportChamber: React.FC<ExportChamberProps> = ({
  zine,
  isOpen,
  onClose,
}) => {
  const existingPublication = getZinePublication(zine.id);
  const [isPersistedPublication, setIsPersistedPublication] = useState(false);
  const [manifest, setManifest] = useState<PublicationEditionManifest>(() =>
    buildEditionManifestFromZine(
      zine,
      existingPublication?.visibility ||
        zine.visibility ||
        (zine.isPublic ? 'public' : 'unlisted')
    )
  );

  const [ledger, setLedger] = useState<PublicationLedgerRecord[]>(() =>
    getPublicationLedger(zine.id)
  );

  const [activePlateIndex, setActivePlateIndex] = useState(0);
  const [previewMode, setPreviewMode] = useState<'mobile' | 'desktop'>('mobile');
  const [activeTab, setActiveTab] = useState<ExportDistributionFormat>('link');
  const [pendingPublish, setPendingPublish] = useState<{
    visibility: PublicationVisibility;
    options?: {
      allowComments: boolean;
      allowDownload: boolean;
      allowEmbed?: boolean;
      allowSearchIndexing?: boolean;
    };
    spec: EditorialCheckpointSpec;
    copyAfter?: boolean;
    openReaderAfter?: boolean;
  } | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishStatusNote, setPublishStatusNote] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const pub = getZinePublication(zine.id);
    const storedToken = isValidShareToken(pub?.shareToken)
      ? pub?.shareToken
      : getStoredStableShareToken(zine.id);
    const updatedManifest = buildEditionManifestFromZine(
      zine,
      pub?.visibility || manifest.visibility || zine.visibility || 'unlisted'
    );
    if (storedToken) {
      updatedManifest.shareToken = storedToken;
    }
    if (pub?.slug) {
      updatedManifest.slug = pub.slug;
    }
    updatedManifest.allowSearchIndexing = updatedManifest.visibility === 'public';
    setManifest(updatedManifest);
    saveEditionManifest(updatedManifest);
    setIsPersistedPublication(false);

    // Check live Firestore /shared_publications status so previously published links show as active right away
    const probeKey =
      updatedManifest.visibility === 'public'
        ? updatedManifest.slug
        : updatedManifest.visibility === 'unlisted'
        ? storedToken || ''
        : '';
    if (probeKey) {
      void fetchSharedPublicationFromCloud(probeKey)
        .then((record) => {
          if (!active || !record?.publication) return;
          setIsPersistedPublication(true);
          setManifest((prev) => ({
            ...prev,
            slug: record.publication.slug || prev.slug,
            visibility: record.publication.visibility,
            allowComments: record.publication.allowComments,
            allowDownload: record.publication.allowDownloadPdf,
            allowEmbed: record.publication.allowEmbed,
          }));
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [zine]);

  if (!isOpen) return null;

  const currentPlate = manifest.plates[activePlateIndex] || manifest.plates[0];

  const navigateToReaderRoute = (targetPath: string) => {
    if (typeof window === 'undefined') return;
    window.history.pushState({}, '', targetPath);
    window.dispatchEvent(new PopStateEvent('popstate'));
    onClose();
  };

  const executePublishLink = async (
    visibility: PublicationVisibility,
    options?: {
      allowComments: boolean;
      allowDownload: boolean;
      allowEmbed?: boolean;
      allowSearchIndexing?: boolean;
    },
    checkpointSpec?: EditorialCheckpointSpec,
    afterActions?: { copyAfter?: boolean; openReaderAfter?: boolean }
  ) => {
    setIsPublishing(true);
    setPublishError(null);
    setPublishStatusNote(null);

    const opRecord = checkpointSpec ? recordAuthorizedOperation({ spec: checkpointSpec, subjectLabel: `${zine.title} (${visibility})` }) : null;
    try {
      const effectiveAllowEmbed = visibility === 'private' ? false : (options?.allowEmbed ?? true);
      const effectiveAllowSearchIndexing = visibility === 'public';
      const currentPub = getZinePublication(zine.id);
      const existingToken = isValidShareToken(manifest.shareToken)
        ? manifest.shareToken
        : isValidShareToken(currentPub?.shareToken)
        ? currentPub?.shareToken
        : getStoredStableShareToken(zine.id);

      const effectiveShareBrandingMode: 'cover' | 'calibration' =
        manifest.shareBrandingMode ||
        zine.shareBrandingMode ||
        zine.content?.shareBrandingMode ||
        'cover';
      const zineToPublish = {
        ...zine,
        shareBrandingMode: effectiveShareBrandingMode,
        content: {
          ...zine.content,
          shareBrandingMode: effectiveShareBrandingMode,
        },
      };

      const result = await publishConfirmedEdition(zineToPublish, visibility, {
        ...options,
        allowEmbed: effectiveAllowEmbed,
        allowSearchIndexing: effectiveAllowSearchIndexing,
        existingShareToken: existingToken,
        existingSlug: currentPub?.slug || manifest.slug || zine.slug,
      });
      const publication = result.publication;
      const slug = publication.slug;
      const shareToken = publication.shareToken || existingToken || '';
      const livePath = publication.livePath;
      const unlistedPath = publication.unlistedPath || (shareToken ? `/s/${shareToken}` : null);
      const updated: PublicationEditionManifest = {
        ...manifest,
        visibility,
        slug,
        shareToken,
        shareBrandingMode: effectiveShareBrandingMode,
        allowComments: options?.allowComments ?? true,
        allowDownload: options?.allowDownload ?? true,
        allowEmbed: effectiveAllowEmbed,
        allowSearchIndexing: effectiveAllowSearchIndexing,
        publishedAt: Date.now(),
      };
      setManifest(updated);
      saveEditionManifest(updated);
      // Remote commit is confirmed before any local publication state claims success.
      setIsPersistedPublication(visibility !== 'private');
      saveZineLocally(
        {
          ...zineToPublish,
          slug,
          visibility,
          isPublic: visibility === 'public',
        },
        zine.userId
      );
      saveZinePublication({
        id: publication.id,
        zineId: zine.id,
        revisionId: `rev_${zine.revisionNumber || 1}`,
        slug,
        visibility,
        shareToken,
        canonicalUrl: `${window.location.origin}/z/${slug}`,
        unlistedShareUrl: unlistedPath ? `${window.location.origin}${unlistedPath}` : '',
        publishedAt: publication.publishedAt,
        allowComments: options?.allowComments ?? true,
        allowDownload: options?.allowDownload ?? true,
        allowEmbed: effectiveAllowEmbed,
        allowSearchIndexing: effectiveAllowSearchIndexing,
      });
      recordEditionRegisterEntry(zine.userId, buildEditionRegisterEntry(zine, updated, visibility !== 'private'));
      recordLedgerAction(
        zine.id,
        'edition_published',
        visibility === 'private'
          ? 'Cloud confirmed hosted publication revocation.'
          : visibility === 'public'
          ? `Live on Proscenium at ${livePath} (unlisted link also active)`
          : effectiveAllowSearchIndexing
          ? `Searchable unlisted link active at ${livePath}`
          : `Direct-only unlisted link active at ${livePath} (noindex)`,
        visibility,
        'link'
      );
      setLedger(getPublicationLedger(zine.id));
      if (opRecord) reconcileOperationResult(opRecord.id, { status: 'completed', actualResultSummary: 'Cloud confirmed publication control update.' });
      setPublishStatusNote(
        visibility === 'private'
          ? 'Hosted access revoked. Previously downloaded copies cannot be recalled.'
          : visibility === 'public'
          ? 'Live on Proscenium & ready to share. Your unlisted link remains accessible too.'
          : effectiveAllowSearchIndexing
          ? 'Searchable unlisted link is live & indexed across search engines and Mimi discovery.'
          : 'Direct-only unlisted link is live across devices (hidden from search engines & discovery — noindex).'
      );
      if (afterActions?.copyAfter && livePath) {
        try { await navigator.clipboard.writeText(`${window.location.origin}${livePath}`); }
        catch { setPublishStatusNote('Publication confirmed. Clipboard unavailable; copy the live route above.'); }
      }
      if (afterActions?.openReaderAfter && livePath) navigateToReaderRoute(livePath);
    } catch (error) {
      setPublishError(error instanceof Error ? error.message : 'Publication could not be confirmed. Your private draft is retained.');
      if (opRecord) reconcileOperationResult(opRecord.id, { status: 'failed', actualResultSummary: 'Publication was not confirmed; no share link issued by this client.' });
    } finally { setIsPublishing(false); }
  };

  const handlePublishLink = (
    visibility: PublicationVisibility,
    options?: {
      allowComments: boolean;
      allowDownload: boolean;
      allowEmbed?: boolean;
      allowSearchIndexing?: boolean;
    },
    afterActions?: { copyAfter?: boolean; openReaderAfter?: boolean }
  ) => {
    const slug = buildZineSlug(zine.title, zine.id, zine.slug || manifest.slug);
    const canonicalRoute = visibility === 'public' ? `/z/${slug}` : visibility === 'private' ? 'Private · hosted access revoked on confirmation' : '/s/[server-issued-on-approval]';
    const { apertureReport } = projectPublicAperture({ ...zine, slug }, { visibility });
    const outboundUrls = (zine.externalLinks || [])
      .map((l) => l.url)
      .filter((u): u is string => Boolean(u));
    const spec = buildEditorialCheckpoint({
      actionType: 'publish',
      zineTitle: zine.title,
      visibility,
      canonicalRoute,
      allowComments: options?.allowComments ?? true,
      allowDownload: options?.allowDownload ?? true,
      apertureReport,
      brandGovernance:
        zine.content?.brandGovernance || zine.content?.enclosure?.brandGovernance || null,
      inheritedEnclosureAttribution: zine.content?.inheritedEnclosureAttribution || null,
      continuumBridge: resolveZineContinuumBridge(zine),
      outboundUrls,
    });
    setPendingPublish({
      visibility,
      options,
      spec,
      copyAfter: afterActions?.copyAfter ?? true,
      openReaderAfter: afterActions?.openReaderAfter ?? false,
    });
  };

  const handleOpenReaderView = (
    selectedVisibility?: PublicationVisibility,
    options?: {
      allowComments: boolean;
      allowDownload: boolean;
      allowEmbed?: boolean;
      allowSearchIndexing?: boolean;
    }
  ) => {
    const targetVisibility = selectedVisibility || manifest.visibility || 'unlisted';
    const slug = buildZineSlug(zine.title, zine.id, zine.slug || manifest.slug);
    const targetPath = targetVisibility === 'public' ? `/z/${slug}` : `/s/${manifest.shareToken || ''}`;

    if (targetVisibility === 'private') {
      onClose(); // private proof stays in the existing authoring interface
      return;
    }

    if (isPersistedPublication && manifest.visibility === targetVisibility) {
      navigateToReaderRoute(targetPath);
      return;
    }

    handlePublishLink(targetVisibility, options, {
      copyAfter: false,
      openReaderAfter: true,
    });
  };

  const distributionTabs: {
    id: ExportDistributionFormat;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'link', label: 'Link', icon: <LinkIcon size={13} /> },
    { id: 'embed', label: 'Embed (Img)', icon: <Code size={13} /> },
    { id: 'pdf', label: 'A4 · Plates · 9:16', icon: <FileText size={13} /> },
    { id: 'json', label: 'JSON', icon: <FileCode size={13} /> },
    { id: 'manuscript', label: 'Manuscript', icon: <Package size={13} /> },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="The Export Chamber — Publication Workspace"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-md animate-in fade-in duration-200"
    >
      {/* Backdrop Click */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Main Export Chamber Shell */}
      <div
        className="relative z-10 w-full max-w-4xl max-h-[92vh] rounded-[24px] bg-nous-base border border-nous-border text-nous-text shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="px-5 sm:px-7 py-4 border-b border-nous-border/80 flex items-center justify-between gap-3 bg-nous-surface">
          <div>
            <span className="block font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53]">
              ARCHIVAL DISTRIBUTION · {manifest.plates.length} PLATES
            </span>
            <h2 className="font-serif italic text-2xl sm:text-3xl text-nous-text">
              The Export Chamber
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Export Chamber"
              className="w-8 h-8 rounded-full border border-nous-border bg-nous-panel text-nous-text flex items-center justify-center hover:border-nous-text transition-colors shadow-2xs cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Scrollable Chamber Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 no-scrollbar">
          {/* Live Press Proof Header & Device Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-nous-text block">
                LIVE PRESS PROOF
              </span>
              <span className="font-mono text-xs text-nous-subtle">
                Plate {activePlateIndex + 1} of {manifest.plates.length} ({currentPlate?.plateCode})
              </span>
            </div>

            <DevicePreviewToggle mode={previewMode} onChange={setPreviewMode} />
          </div>

          {/* Quick Plate Selector Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {manifest.plates.map((p, idx) => (
              <button
                key={p.plateCode || p.plateNumber}
                type="button"
                onClick={() => setActivePlateIndex(idx)}
                className={`px-3 py-1.5 rounded-full font-mono text-[9.5px] uppercase tracking-wider whitespace-nowrap transition-all ${
                  activePlateIndex === idx
                    ? 'bg-[#141413] text-white font-bold'
                    : 'bg-nous-surface border border-nous-border text-nous-subtle hover:text-nous-text'
                }`}
              >
                {idx + 1}. {p.plateCode}
              </button>
            ))}
          </div>

          {/* Press Proof Lightbox Stage */}
          {currentPlate && (
            <PressProofLightbox
              plate={currentPlate}
              totalPlates={manifest.plates.length}
              zineTitle={manifest.title}
              provenanceCode={manifest.provenanceCode || 'NM-001'}
              previewMode={previewMode}
              onOpenEmbed={() => setActiveTab('embed')}
            />
          )}

          {/* Plate Navigation */}
          <PlateNavigator
            currentIndex={activePlateIndex}
            totalPlates={manifest.plates.length}
            onPrevious={() => setActivePlateIndex((prev) => Math.max(0, prev - 1))}
            onNext={() =>
              setActivePlateIndex((prev) =>
                Math.min(manifest.plates.length - 1, prev + 1)
              )
            }
          />

          {/* Distribution Method Tabs */}
          <div className="space-y-4 pt-2 border-t border-nous-border/80">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-nous-subtle font-bold block">
              DISTRIBUTION METHOD
            </span>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {distributionTabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-2.5 px-3 rounded-2xl border font-sans text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-nous-text text-nous-base border-nous-text shadow-2xs'
                        : 'bg-nous-surface border-nous-border text-nous-text hover:border-nous-text'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Distribution Method Content Area */}
            <div className="p-5 rounded-2xl border border-nous-border bg-nous-surface shadow-2xs">
              {activeTab === 'link' && (
                <LinkPublisher
                  manifest={manifest}
                  isPersisted={isPersistedPublication}
                  isPublishing={isPublishing}
                  publishStatusNote={publishStatusNote}
                  publishError={publishError}
                  shareBrandingMode={
                    manifest.shareBrandingMode ||
                    zine.shareBrandingMode ||
                    zine.content?.shareBrandingMode ||
                    'cover'
                  }
                  onChangeShareBrandingMode={(nextMode) => {
                    const updatedManifest: PublicationEditionManifest = {
                      ...manifest,
                      shareBrandingMode: nextMode,
                    };
                    setManifest(updatedManifest);
                    saveEditionManifest(updatedManifest);
                    saveZineLocally(
                      {
                        ...zine,
                        shareBrandingMode: nextMode,
                        content: {
                          ...zine.content,
                          shareBrandingMode: nextMode,
                        },
                      },
                      zine.userId
                    );
                    setPublishStatusNote(
                      nextMode === 'calibration'
                        ? 'Calibration card set as primary share & OpenGraph branding.'
                        : 'Edition cover set as primary share & OpenGraph branding.'
                    );
                  }}
                  onPublishLink={(vis, opts) =>
                    handlePublishLink(vis, opts, { copyAfter: true, openReaderAfter: false })
                  }
                  onOpenReaderView={(vis, opts) => handleOpenReaderView(vis, opts)}
                />
              )}

              {activeTab === 'embed' && (
                <EmbedConfigurator
                  isConfirmed={isPersistedPublication}
                  manifest={manifest}
                  zine={zine}
                  activePlateIndex={activePlateIndex}
                  isUpdatingPermission={isPublishing}
                  onOpenPublishControls={() => setActiveTab('link')}
                  onToggleAllowEmbed={(nextAllowed) =>
                    handlePublishLink(
                      manifest.visibility,
                      {
                        allowComments: manifest.allowComments ?? true,
                        allowDownload: manifest.allowDownload ?? true,
                        allowEmbed: nextAllowed,
                      },
                      { copyAfter: false, openReaderAfter: false }
                    )
                  }
                  onRevokeEmbeds={() =>
                    handlePublishLink(
                      'private',
                      {
                        allowComments: false,
                        allowDownload: false,
                        allowEmbed: false,
                      },
                      { copyAfter: false, openReaderAfter: false }
                    )
                  }
                />
              )}

              {activeTab === 'pdf' && (
                <PDFExportPanel
                  manifest={manifest}
                  zine={zine}
                  activePlateIndex={activePlateIndex}
                  onSelectPlateIndex={setActivePlateIndex}
                />
              )}

              {activeTab === 'json' && (
                <JSONBackupPanel
                  manifest={manifest}
                  zine={zine}
                  isPersisted={isPersistedPublication}
                  onSemanticExported={(canonicalUrl) => {
                    recordExposureEvent(zine.userId || 'ghost_user', {
                      editionId: manifest.editionId,
                      slug: manifest.slug || zine.slug || zine.id,
                      surface: 'semantic_jsonld',
                      visibility: manifest.visibility,
                    });
                    recordLedgerAction(
                      zine.id,
                      'semantic_jsonld_exported',
                      `Exported canonical Semantic Edition (.jsonld) for ${canonicalUrl}`,
                      manifest.visibility,
                      'jsonld'
                    );
                    setLedger(getPublicationLedger(zine.id));
                  }}
                />
              )}
              {activeTab === 'manuscript' && (
                <SovereignManuscriptPanel
                  zine={zine}
                  manifest={manifest}
                  onExported={(editionId) => {
                    recordLedgerAction(
                      zine.id,
                      'sovereign_manuscript_exported',
                      `Exported portable Sovereign Manuscript package (${editionId}) with privacy audit verified`,
                      manifest.visibility,
                      'manuscript'
                    );
                    setLedger(getPublicationLedger(zine.id));
                  }}
                />
              )}
            </div>
          </div>

          {/* Publication Ledger */}
          <div className="pt-2 border-t border-nous-border/80">
            <PublicationLedgerView ledger={ledger} />
          </div>
        </div>
      </div>

      <EditorialCheckpointModal
        spec={pendingPublish?.spec || null}
        isBusy={isPublishing}
        onCancel={() => setPendingPublish(null)}
        onConfirm={async (spec) => {
          if (!pendingPublish) return;
          const target = pendingPublish;
          setPendingPublish(null);
          await executePublishLink(target.visibility, target.options, spec, {
            copyAfter: target.copyAfter,
            openReaderAfter: target.openReaderAfter,
          });
        }}
      />
    </div>
  );
};

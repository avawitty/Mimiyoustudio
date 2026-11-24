import React, { useState, useEffect } from 'react';
import {
  ZineMetadata,
  PublicationEditionManifest,
  PublicationLedgerRecord,
  PublicationVisibility,
  ExportDistributionFormat,
  PublicationStatus,
} from '../types';
import {
  buildEditionManifestFromZine,
  saveEditionManifest,
  getPublicationLedger,
  recordLedgerAction,
  saveZinePublication,
  buildZineSlug,
  getZinePublication,
  saveZineLocally,
} from '../services/localArchive';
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
import { projectPublicAperture } from '../utils/publicAperture';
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

interface ExportChamberProps {
  zine: ZineMetadata;
  isOpen: boolean;
  onClose: () => void;
}

function buildLiveSharePath(
  visibility: PublicationVisibility,
  slug: string,
  shareToken: string,
  zineId: string
): string {
  if (visibility === 'private') return `/#zine/${zineId}`;
  if (visibility === 'public') return `/z/${slug}`;
  return `/s/${shareToken}`;
}

export const ExportChamber: React.FC<ExportChamberProps> = ({
  zine,
  isOpen,
  onClose,
}) => {
  const existingPublication = getZinePublication(zine.id);
  const [isPersistedPublication, setIsPersistedPublication] = useState<boolean>(() =>
    Boolean(
      existingPublication ||
        zine.edition === 'foundational' ||
        zine.edition === 'staple' ||
        (zine.visibility === 'public' && zine.isPublic === true && Boolean(zine.slug))
    )
  );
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
    options?: { allowComments: boolean; allowDownload: boolean };
    spec: EditorialCheckpointSpec;
    copyAfter?: boolean;
    openReaderAfter?: boolean;
  } | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishStatusNote, setPublishStatusNote] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  useEffect(() => {
    const pub = getZinePublication(zine.id);
    const updatedManifest = buildEditionManifestFromZine(
      zine,
      pub?.visibility || manifest.visibility || zine.visibility || 'unlisted'
    );
    setManifest(updatedManifest);
    saveEditionManifest(updatedManifest);
    setIsPersistedPublication(
      Boolean(
        pub ||
          zine.edition === 'foundational' ||
          zine.edition === 'staple' ||
          (zine.visibility === 'public' && zine.isPublic === true && Boolean(zine.slug))
      )
    );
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
    options?: { allowComments: boolean; allowDownload: boolean },
    checkpointSpec?: EditorialCheckpointSpec,
    afterActions?: { copyAfter?: boolean; openReaderAfter?: boolean }
  ) => {
    setIsPublishing(true);
    setPublishError(null);
    setPublishStatusNote(null);

    const slug = buildZineSlug(zine.title, zine.id, zine.slug || manifest.slug);
    const shareToken = manifest.shareToken || `shr_${zine.id}`;
    const livePath = buildLiveSharePath(visibility, slug, shareToken, zine.id);
    const runtimeOrigin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://www.mimi.you';
    const liveShareUrl = `${runtimeOrigin}${livePath}`;

    const opRecord = checkpointSpec
      ? recordAuthorizedOperation({
          spec: checkpointSpec,
          subjectLabel: `${zine.title} (${visibility})`,
        })
      : null;

    const { zine: publicZine, apertureReport } = projectPublicAperture(
      { ...zine, slug },
      { visibility }
    );

    const updated: PublicationEditionManifest = {
      ...manifest,
      visibility,
      slug,
      shareToken,
      allowComments: options?.allowComments ?? true,
      allowDownload: options?.allowDownload ?? true,
      publishedAt: Date.now(),
    };
    setManifest(updated);
    saveEditionManifest(updated);

    // Keep local zine archive synchronized with published slug & visibility
    const mergedAliases = Array.from(
      new Set([
        ...(Array.isArray(zine.slugAliases) ? zine.slugAliases : []),
        ...(zine.slug && zine.slug !== slug ? [zine.slug] : []),
      ])
    );
    saveZineLocally(
      {
        ...zine,
        slug,
        ...(mergedAliases.length > 0 ? { slugAliases: mergedAliases } : {}),
        visibility,
        isPublic: visibility === 'public',
        publicationStatus:
          visibility === 'private'
            ? PublicationStatus.PRIVATE
            : visibility === 'public'
            ? PublicationStatus.PROSCENIUM
            : visibility === 'clique'
            ? PublicationStatus.CLIQUE
            : PublicationStatus.MAISON,
      },
      zine.userId
    );

    saveZinePublication({
      id: `pub_${zine.id}`,
      zineId: zine.id,
      revisionId: `rev_${zine.revisionNumber || 1}`,
      slug,
      visibility,
      shareToken,
      canonicalUrl: `${runtimeOrigin}/z/${slug}`,
      unlistedShareUrl: `${runtimeOrigin}/s/${shareToken}`,
      publishedAt: new Date().toISOString(),
      allowComments: options?.allowComments ?? true,
      allowDownload: options?.allowDownload ?? true,
    });

    let serverPublished = false;
    try {
      if (typeof window !== 'undefined' && typeof fetch === 'function') {
        const res = await fetch('/api/publications/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            zine: {
              ...publicZine,
              ...(mergedAliases.length > 0 ? { slugAliases: mergedAliases } : {}),
            },
            visibility,
            allowComments: options?.allowComments ?? true,
            allowDownload: options?.allowDownload ?? true,
          }),
        });
        if (res.ok) {
          serverPublished = true;
          setIsPersistedPublication(true);
        } else {
          setPublishError(`Server returned HTTP ${res.status}; saved locally for this browser.`);
        }
        if (opRecord) {
          reconcileOperationResult(opRecord.id, {
            status: res.ok ? 'completed' : 'failed',
            actualResultSummary: res.ok
              ? `Published ${apertureReport.publicPlatesCount} public plates (${apertureReport.withheldPrivateItemsCount} private items withheld) at ${livePath}`
              : `Server returned HTTP ${res.status}`,
          });
        }
      }
    } catch {
      setPublishError('Could not reach publication server; saved locally for this browser.');
      if (opRecord) {
        reconcileOperationResult(opRecord.id, {
          status: 'failed',
          actualResultSummary: 'Network publish request could not complete; saved locally.',
        });
      }
    } finally {
      setIsPublishing(false);
    }

    const ownerId = zine.userId || 'ghost_user';
    recordEditionRegisterEntry(ownerId, buildEditionRegisterEntry(zine, updated, true));
    if (visibility === 'public' || visibility === 'unlisted') {
      recordExposureEvent(ownerId, {
        editionId: updated.editionId,
        slug,
        surface: 'proscenium_public',
        visibility,
        apertureReport,
      });
    }

    recordLedgerAction(
      zine.id,
      'edition_published',
      `Published ${updated.plates.length}-plate edition (${visibility.toUpperCase()}) at ${livePath} · Public Aperture (${apertureReport.withheldPrivateItemsCount} private withheld)`,
      visibility,
      'link'
    );
    setLedger(getPublicationLedger(zine.id));

    if (afterActions?.copyAfter && visibility !== 'private') {
      try {
        await navigator.clipboard?.writeText(liveShareUrl);
        setPublishStatusNote(
          serverPublished
            ? 'Live share link published and copied to clipboard.'
            : 'Share link saved locally and copied to clipboard.'
        );
      } catch {
        setPublishStatusNote(
          serverPublished
            ? 'Live share link published. Copy it from the route box above.'
            : 'Share link saved locally.'
        );
      }
    } else if (visibility === 'private') {
      setPublishStatusNote('External share links revoked. Edition is now author-only.');
    } else if (serverPublished) {
      setPublishStatusNote('Edition published and live.');
    }

    if (afterActions?.openReaderAfter) {
      navigateToReaderRoute(livePath);
    }
  };

  const handlePublishLink = (
    visibility: PublicationVisibility,
    options?: { allowComments: boolean; allowDownload: boolean },
    afterActions?: { copyAfter?: boolean; openReaderAfter?: boolean }
  ) => {
    const slug = buildZineSlug(zine.title, zine.id, zine.slug || manifest.slug);
    const shareToken = manifest.shareToken || `shr_${zine.id}`;
    const canonicalRoute = buildLiveSharePath(visibility, slug, shareToken, zine.id);
    const { apertureReport } = projectPublicAperture({ ...zine, slug }, { visibility });
    const spec = buildEditorialCheckpoint({
      actionType: 'publish',
      zineTitle: zine.title,
      visibility,
      canonicalRoute,
      allowComments: options?.allowComments ?? true,
      allowDownload: options?.allowDownload ?? true,
      apertureReport,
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
    options?: { allowComments: boolean; allowDownload: boolean }
  ) => {
    const targetVisibility = selectedVisibility || manifest.visibility || 'unlisted';
    const slug = buildZineSlug(zine.title, zine.id, zine.slug || manifest.slug);
    const shareToken = manifest.shareToken || `shr_${zine.id}`;
    const targetPath = buildLiveSharePath(targetVisibility, slug, shareToken, zine.id);

    if (targetVisibility === 'private') {
      navigateToReaderRoute(targetPath);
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
                  onPublishLink={(vis, opts) =>
                    handlePublishLink(vis, opts, { copyAfter: true, openReaderAfter: false })
                  }
                  onOpenReaderView={(vis, opts) => handleOpenReaderView(vis, opts)}
                />
              )}

              {activeTab === 'embed' && (
                <EmbedConfigurator
                  manifest={manifest}
                  zine={zine}
                  activePlateIndex={activePlateIndex}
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

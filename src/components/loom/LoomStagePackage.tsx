import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Film,
  Lock,
  Music,
  Paperclip,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  LoomAssetAction,
  LoomAssetManifestItem,
  LoomAssetProductionStatus,
  LoomAssetReferenceAttachment,
  LoomAudienceSegment,
  LoomBrandDoctrine,
  LoomCampaignRecord,
  LoomPerformanceObservation,
} from '../../types';
import {
  canDispatchAssetForProduction,
  exportIntegratedCampaignBriefMarkdown,
  exportLoomCampaignJsonLd,
  exportProductionManifestMarkdown,
  getCalibrationModeLabel,
  hydrateLoomCampaignStageState,
  partitionDossiersByRole,
} from '../../utils/loomIntelligenceEngine';
import type { LoomChamberDispatchPayload } from '../TheLoomChamber';

export type PackageSubTab = 'brief' | 'manifest' | 'continuum';

const ACTION_FILTERS: Array<{ id: 'all' | LoomAssetAction; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'create', label: 'Create' },
  { id: 'capture', label: 'Capture' },
  { id: 'adapt', label: 'Adapt' },
  { id: 'write', label: 'Write' },
  { id: 'acquire', label: 'Acquire' },
  { id: 'configure', label: 'Configure' },
];

const ASSET_STATUS_OPTIONS: Array<{ value: LoomAssetProductionStatus; label: string }> = [
  { value: 'queued', label: 'Queued' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'ready', label: 'Ready' },
  { value: 'approved', label: 'Approved' },
];

const REFERENCE_FILE_ACCEPT =
  'image/*,video/*,audio/*,.pdf,.doc,.docx,.txt,.md,.pptx,.xlsx';

function classifyReferenceKind(file: File): LoomAssetReferenceAttachment['kind'] {
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  return 'document';
}

function formatBytesShort(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function createCompactImagePreview(file: File): Promise<string | undefined> {
  if (!file.type.startsWith('image/')) return undefined;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(undefined);
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        resolve(undefined);
        return;
      }
      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        resolve(rawUrl.length <= 160_000 ? rawUrl : undefined);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawUrl.length <= 160_000 ? rawUrl : undefined);
      img.onload = () => {
        try {
          const maxDim = 320;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round((img.width || 1) * scale));
          const h = Math.max(1, Math.round((img.height || 1) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawUrl.length <= 160_000 ? rawUrl : undefined);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', 0.72);
          resolve(compressed.length <= 180_000 ? compressed : undefined);
        } catch {
          resolve(rawUrl.length <= 160_000 ? rawUrl : undefined);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

interface LoomStagePackageProps {
  campaign: LoomCampaignRecord;
  activeDoctrine: LoomBrandDoctrine;
  audiences: LoomAudienceSegment[];
  activeSubTab?: PackageSubTab;
  onChangeSubTab?: (tab: PackageSubTab) => void;
  onUpdateCampaign: (next: LoomCampaignRecord) => void;
  onRebuildDraftPackage: () => void;
  onOpenLiftVerification: () => void;
  onGoToDossiers: () => void;
  onDispatchToChamber?: (payload: LoomChamberDispatchPayload) => void;
}

export const LoomStagePackage: React.FC<LoomStagePackageProps> = ({
  campaign,
  activeDoctrine,
  audiences,
  activeSubTab,
  onChangeSubTab,
  onUpdateCampaign,
  onRebuildDraftPackage,
  onOpenLiftVerification,
  onGoToDossiers,
  onDispatchToChamber,
}) => {
  const stageState = hydrateLoomCampaignStageState(campaign, activeDoctrine);
  const [internalSubTab, setInternalSubTab] = useState<PackageSubTab>('brief');
  const subTab = activeSubTab ?? internalSubTab;
  const setSubTab = (tab: PackageSubTab) => {
    setInternalSubTab(tab);
    onChangeSubTab?.(tab);
  };
  const [actionFilter, setActionFilter] = useState<'all' | LoomAssetAction>('all');
  const [expandedAssetId, setExpandedAssetId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [dispatchNotice, setDispatchNotice] = useState<string | null>(null);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState<boolean>(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const referenceInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadAssetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isExportMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsExportMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExportMenuOpen]);

  // Continuum observation form state
  const [obsChannelId, setObsChannelId] = useState<string>(
    campaign.platformDossiers[0]?.channelId || 'instagram'
  );
  const [obsKind, setObsKind] = useState<'measured_observation' | 'generated_recommendation'>(
    'measured_observation'
  );
  const [obsMetric, setObsMetric] = useState('');
  const [obsFinding, setObsFinding] = useState('');

  const { platformDossiers, associateDossiers } = useMemo(
    () => partitionDossiersByRole(campaign.platformDossiers),
    [campaign.platformDossiers]
  );

  const dispatchGate = useMemo(
    () => canDispatchAssetForProduction(campaign, activeDoctrine),
    [campaign, activeDoctrine]
  );

  const isPackageBuilt = Boolean(
    stageState.packageBuiltAt &&
      stageState.packageMode &&
      stageState.packageMode !== 'none' &&
      campaign.assetManifest.length > 0
  );

  if (!isPackageBuilt) {
    return (
      <div className="py-10 text-center space-y-4">
        <h2 className="font-serif text-2xl font-normal text-stone-900 dark:text-zinc-50">
          Build Package is queued
        </h2>
        <p className="text-sm text-stone-600 dark:text-zinc-400 max-w-md mx-auto">
          Review Stage 3 (Dossiers), then open a provisional Draft Build Package for exploration or
          run Lift verification to seal an approved production package.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoToDossiers}
            className="h-10 px-4 rounded-xl border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            Review Dossiers
          </button>
          {campaign.platformDossiers.length > 0 && (
            <>
              <button
                type="button"
                onClick={onRebuildDraftPackage}
                className="h-10 px-4 rounded-xl border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap"
              >
                Open Draft Package
              </button>
              <button
                type="button"
                onClick={onOpenLiftVerification}
                className="h-10 px-5 rounded-xl bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium hover:bg-stone-800 dark:hover:bg-white whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Verify via Lift
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  const completedAssets = campaign.assetManifest.filter(
    (m) => m.status === 'ready' || m.status === 'approved'
  ).length;
  const sharedMasterCount = campaign.assetManifest.filter((m) => m.isSharedMaster).length;
  const totalAttachedReferences = campaign.assetManifest.reduce(
    (sum, item) => sum + (item.references?.length || 0),
    0
  );

  const filteredAssets =
    actionFilter === 'all'
      ? campaign.assetManifest
      : campaign.assetManifest.filter((m) => m.action === actionFilter);

  const isApprovedPackage = stageState.packageMode === 'approved';
  const isStale = Boolean(
    stageState.directionStale || stageState.dossiersStale || stageState.packageStale
  );

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback
    }
  };

  const handleDownloadFile = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleUpdateAssetStatus = (assetId: string, status: LoomAssetProductionStatus) => {
    onUpdateCampaign({
      ...campaign,
      assetManifest: campaign.assetManifest.map((item) =>
        item.id === assetId ? { ...item, status } : item
      ),
      updatedAt: Date.now(),
    });
  };

  const handleTriggerReferenceUpload = (assetId: string) => {
    pendingUploadAssetIdRef.current = assetId;
    if (referenceInputRef.current) {
      referenceInputRef.current.value = '';
      referenceInputRef.current.click();
    }
  };

  const handleReferenceFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const assetId = pendingUploadAssetIdRef.current;
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!assetId || files.length === 0) return;

    const now = Date.now();
    const newAttachments: LoomAssetReferenceAttachment[] = await Promise.all(
      files.slice(0, 6).map(async (file, idx) => {
        const kind = classifyReferenceKind(file);
        const previewDataUrl =
          kind === 'image' ? await createCompactImagePreview(file) : undefined;
        return {
          id: `asset_ref_${now.toString(36)}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          fileName: file.name || `reference-${idx + 1}`,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size || 0,
          kind,
          ...(previewDataUrl ? { previewDataUrl } : {}),
          uploadedAt: now,
        };
      })
    );

    onUpdateCampaign({
      ...campaign,
      assetManifest: campaign.assetManifest.map((item) =>
        item.id === assetId
          ? {
              ...item,
              references: [...(item.references || []), ...newAttachments].slice(0, 12),
            }
          : item
      ),
      updatedAt: Date.now(),
    });
  };

  const handleRemoveAssetReference = (assetId: string, refId: string) => {
    onUpdateCampaign({
      ...campaign,
      assetManifest: campaign.assetManifest.map((item) =>
        item.id === assetId
          ? {
              ...item,
              references: (item.references || []).filter((ref) => ref.id !== refId),
            }
          : item
      ),
      updatedAt: Date.now(),
    });
  };

  const handleDispatchAsset = (asset: LoomAssetManifestItem) => {
    if (!dispatchGate.allowed) {
      setDispatchNotice(dispatchGate.reason);
      return;
    }
    setDispatchNotice(null);
    if (!onDispatchToChamber) return;
    const directivePrompt = [
      `Campaign: ${campaign.name} (${campaign.canonicalRef})`,
      `Brand Doctrine: ${activeDoctrine.brandName} (${activeDoctrine.versionLabel}) — ${activeDoctrine.dimensions.brandThesis}`,
      `Asset: ${asset.title} [${asset.action.toUpperCase()}]`,
      `Destinations: ${asset.destinationChannelNames.join(', ')}`,
      `Composition: ${asset.specification.composition}`,
      `Subject: ${asset.specification.subject}`,
      `Format: ${asset.specification.dimensionsOrFormat}`,
      `Typography & Palette: ${asset.specification.typography} · ${asset.specification.palette}`,
      ...(asset.references && asset.references.length > 0
        ? [`Uploaded References: ${asset.references.map((r) => r.fileName).join(', ')}`]
        : []),
    ].join('\n');

    onDispatchToChamber({
      targetChamber: asset.dispatchChamber,
      campaignId: campaign.id,
      campaignName: campaign.name,
      campaignRef: campaign.canonicalRef,
      assetTitle: asset.title,
      directivePrompt,
      sonicDirection: asset.specification.sonicDirection || null,
    });
  };

  const handleAddObservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!obsFinding.trim()) return;
    const matchedDossier = campaign.platformDossiers.find((d) => d.channelId === obsChannelId);
    const observation: LoomPerformanceObservation = {
      id: `obs_${Date.now().toString(36)}`,
      recordedAt: Date.now(),
      channelId: obsChannelId,
      channelName: matchedDossier?.channelName || obsChannelId,
      recordKind: obsKind,
      metricSummary:
        obsMetric.trim() ||
        (obsKind === 'measured_observation'
          ? 'Manual editorial signal recorded'
          : 'Hypothesis awaiting measurement'),
      qualitativeFinding: obsFinding.trim(),
      approvedForFuturePlanning: false,
    };
    onUpdateCampaign({
      ...campaign,
      observations: [observation, ...campaign.observations],
      updatedAt: Date.now(),
    });
    setObsMetric('');
    setObsFinding('');
  };

  const briefMarkdown = exportIntegratedCampaignBriefMarkdown(
    campaign,
    activeDoctrine,
    audiences
  );
  const manifestMarkdown = exportProductionManifestMarkdown(campaign);
  const jsonLdString = JSON.stringify(exportLoomCampaignJsonLd(campaign, audiences), null, 2);
  const safeSlug = campaign.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'campaign';

  return (
    <div className="space-y-6">
      {/* Governance Header: Draft Build Package vs Approved Build Package */}
      <div
        className={`rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isApprovedPackage && !isStale
            ? 'bg-stone-50 dark:bg-zinc-950 border-stone-300 dark:border-zinc-700'
            : 'bg-stone-50/70 dark:bg-zinc-950/70 border-stone-200 dark:border-zinc-800'
        }`}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-stone-800 dark:text-zinc-200">
            {isApprovedPackage && !isStale ? (
              <>
                <ShieldCheck className="w-4 h-4 text-[#6B3F5E] dark:text-[#B483A4]" aria-hidden="true" />
                <span>Approved Build Package · Revision v{campaign.revision}</span>
              </>
            ) : isApprovedPackage && isStale ? (
              <>
                <RefreshCw className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                <span>Approved Revision v{campaign.revision} · Upstream changes pending Lift</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 text-stone-500 dark:text-zinc-400" aria-hidden="true" />
                <span>Draft Build Package · Provisional specifications</span>
              </>
            )}
          </div>
          <p className="text-xs text-stone-600 dark:text-zinc-400 max-w-2xl">
            {isApprovedPackage && !isStale
              ? 'Sealed via Lift. Versioned production specifications and chamber dispatch are authorized.'
              : isApprovedPackage && isStale
              ? 'Your previous Lift revision remains recorded in Continuum. Rebuild and re-verify via Lift before dispatching updated tasks.'
              : 'Explore the integrated brief and manifest freely. Complete Lift verification to seal a versioned production package and enable production chamber dispatch.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isStale && (
            <button
              type="button"
              onClick={onRebuildDraftPackage}
              className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              Refresh draft manifest
            </button>
          )}
          {(!isApprovedPackage || isStale) && (
            <button
              type="button"
              onClick={onOpenLiftVerification}
              className="h-9 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-stone-800 dark:hover:bg-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {isApprovedPackage ? 'Re-verify via Lift' : 'Approve via Lift'}
            </button>
          )}
        </div>
      </div>

      {/* Stage 4 Internal Sub-Navigation & Grouped Export Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 dark:border-zinc-800 pb-3">
        <div
          role="tablist"
          aria-label="Build package views"
          className="grid grid-cols-3 w-full sm:w-auto sm:inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800"
        >
          {(
            [
              {
                id: 'brief',
                desktopLabel: 'Integrated Brief',
                mobileLabel: 'Brief',
              },
              {
                id: 'manifest',
                desktopLabel: `Asset Manifest (${completedAssets}/${campaign.assetManifest.length})`,
                mobileLabel: `Manifest (${completedAssets}/${campaign.assetManifest.length})`,
              },
              {
                id: 'continuum',
                desktopLabel: `Continuum (v${campaign.revision})`,
                mobileLabel: 'Continuum',
              },
            ] as Array<{ id: PackageSubTab; desktopLabel: string; mobileLabel: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={subTab === tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`px-2 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap text-center truncate ${
                subTab === tab.id
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                  : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
              }`}
            >
              <span className="hidden sm:inline">{tab.desktopLabel}</span>
              <span className="sm:hidden">{tab.mobileLabel}</span>
            </button>
          ))}
        </div>

        {/* Grouped Export Dropdown */}
        <div ref={exportMenuRef} className="relative self-end sm:self-auto shrink-0">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={isExportMenuOpen}
            onClick={() => setIsExportMenuOpen((open) => !open)}
            className="h-9 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copiedKey === 'brief' ? 'Copied brief' : 'Export'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${
                isExportMenuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {isExportMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-10 z-30 min-w-[210px] p-1.5 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg space-y-0.5"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  void handleCopyText('brief', briefMarkdown);
                  setIsExportMenuOpen(false);
                }}
                className="w-full px-3 py-2 rounded-lg text-left text-xs text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-2 whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
                <span>Copy Integrated Brief</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleDownloadFile(`${safeSlug}-build-brief.md`, briefMarkdown, 'text/markdown');
                  setIsExportMenuOpen(false);
                }}
                className="w-full px-3 py-2 rounded-lg text-left text-xs text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-2 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
                <span>Download Brief (.md)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleDownloadFile(`${safeSlug}-manifest.md`, manifestMarkdown, 'text/markdown');
                  setIsExportMenuOpen(false);
                }}
                className="w-full px-3 py-2 rounded-lg text-left text-xs text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-2 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
                <span>Download Manifest (.md)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleDownloadFile(
                    `${safeSlug}-campaign.jsonld`,
                    jsonLdString,
                    'application/ld+json'
                  );
                  setIsExportMenuOpen(false);
                }}
                className="w-full px-3 py-2 rounded-lg text-left text-xs text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center gap-2 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />
                <span>Download JSON-LD (.jsonld)</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* SUB-TAB 1: INTEGRATED CAMPAIGN BUILD BRIEF */}
      {subTab === 'brief' && (
        <div className="space-y-6">
          <div className="space-y-2 min-w-0">
            <div className="text-xs uppercase tracking-[0.1em] text-stone-500 dark:text-zinc-400">
              Canonical Source Campaign Thesis
            </div>
            <p className="font-serif text-lg sm:text-xl text-stone-900 dark:text-zinc-100 leading-relaxed">
              {campaign.sourceCampaign.canonicalThesis}
            </p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-500 dark:text-zinc-400 pt-1 min-w-0">
              <span className="font-mono break-all">{campaign.canonicalRef}</span>
              <span aria-hidden="true">·</span>
              <span>
                {activeDoctrine.brandName} {activeDoctrine.versionLabel}
              </span>
              {stageState.foundationSnapshot && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {getCalibrationModeLabel(stageState.foundationSnapshot.calibrationMode)}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {campaign.assetManifest.length} deduplicated assets ({sharedMasterCount} shared
                masters)
              </span>
            </div>
          </div>

          {/* Semantically Separated Summaries: Adaptive layout when Contributing Associates is empty */}
          {associateDossiers.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-stone-200 dark:border-zinc-800 p-4 space-y-3">
                <div className="text-xs uppercase tracking-[0.1em] font-medium text-stone-500 dark:text-zinc-400">
                  Distribution Platforms ({platformDossiers.length})
                </div>
                {platformDossiers.length === 0 ? (
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    No distribution platforms selected.
                  </p>
                ) : (
                  <div className="divide-y divide-stone-200 dark:divide-zinc-800">
                    {platformDossiers.map((d) => (
                      <div key={d.channelId} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                            {d.channelName}
                          </span>
                          <span className="text-xs text-stone-500 dark:text-zinc-400 capitalize">
                            {d.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-stone-600 dark:text-zinc-400">
                          {d.proposedOpeningHook}
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-zinc-500">
                          {d.deliverableFormats.join(' · ')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-stone-200 dark:border-zinc-800 p-4 space-y-3">
                <div className="text-xs uppercase tracking-[0.1em] font-medium text-stone-500 dark:text-zinc-400">
                  Contributing Associates ({associateDossiers.length})
                </div>
                <div className="divide-y divide-stone-200 dark:divide-zinc-800">
                  {associateDossiers.map((d) => (
                    <div key={d.channelId} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                          {d.channelName}
                        </span>
                        <span className="text-xs text-stone-500 dark:text-zinc-400 capitalize">
                          {d.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 dark:text-zinc-400">
                        {d.proposedOpeningHook}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-zinc-500">
                        {d.deliverableFormats.join(' · ')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-stone-200 dark:border-zinc-800 p-4 sm:p-5 space-y-3.5">
                <div className="text-xs uppercase tracking-[0.1em] font-medium text-stone-500 dark:text-zinc-400">
                  Distribution Platforms ({platformDossiers.length})
                </div>
                {platformDossiers.length === 0 ? (
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    No distribution platforms selected.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {platformDossiers.map((d) => (
                      <div
                        key={d.channelId}
                        className="pt-3 first:pt-0 sm:pt-0 sm:border-t-0 border-t border-stone-200 dark:border-zinc-800 sm:p-3.5 sm:rounded-lg sm:bg-stone-50/70 sm:dark:bg-zinc-950/60 sm:border sm:border-stone-200/80 sm:dark:border-zinc-800 space-y-1"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                            {d.channelName}
                          </span>
                          <span className="text-xs text-stone-500 dark:text-zinc-400 capitalize">
                            {d.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-stone-600 dark:text-zinc-400">
                          {d.proposedOpeningHook}
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-zinc-500">
                          {d.deliverableFormats.join(' · ')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Collapsed single-line empty state for Contributing Associates */}
              <div className="rounded-xl border border-stone-200/80 dark:border-zinc-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-zinc-400">
                <span className="uppercase tracking-[0.1em] font-medium">
                  Contributing Associates (0)
                </span>
                <span>No cross-functional associates attached to this campaign.</span>
              </div>
            </div>
          )}

          {/* Evaluation Framework */}
          <div className="rounded-xl border border-stone-200 dark:border-zinc-800 p-4 space-y-2">
            <div className="text-xs uppercase tracking-[0.1em] font-medium text-stone-500 dark:text-zinc-400">
              Evaluation Criteria &amp; Governance
            </div>
            <ul className="text-xs sm:text-sm text-stone-700 dark:text-zinc-300 space-y-1 list-disc pl-4">
              {campaign.evaluationFramework.primarySuccessSignals.map((sig, i) => (
                <li key={i}>{sig}</li>
              ))}
            </ul>
            <p className="text-xs text-stone-500 dark:text-zinc-400 pt-1">
              {campaign.evaluationFramework.crossChamberLineageNote}
            </p>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: DEDUPLICATED ASSET PRODUCTION MANIFEST & CHAMBER DISPATCH */}
      {subTab === 'manifest' && (
        <div className="space-y-4">
          {dispatchNotice && (
            <div
              role="status"
              className="p-3.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-xs text-amber-950 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <span>{dispatchNotice}</span>
              <button
                type="button"
                onClick={onOpenLiftVerification}
                className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-medium whitespace-nowrap shrink-0"
              >
                Verify via Lift
              </button>
            </div>
          )}

          {/* Hidden shared file input for per-asset reference uploads */}
          <input
            ref={referenceInputRef}
            type="file"
            multiple
            accept={REFERENCE_FILE_ACCEPT}
            onChange={handleReferenceFileSelected}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
          />

          {/* Progress & Action Filter */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="text-xs text-stone-600 dark:text-zinc-400 tabular-nums">
              {completedAssets} of {campaign.assetManifest.length} assets ready · {sharedMasterCount}{' '}
              shared master assets deduplicated across targets
              {totalAttachedReferences > 0 && (
                <span className="text-[#6B3F5E] dark:text-[#B483A4] font-medium">
                  {' '}
                  · {totalAttachedReferences}{' '}
                  {totalAttachedReferences === 1 ? 'reference' : 'references'} queued for Lift
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1 shrink-0">
              {ACTION_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActionFilter(f.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    actionFilter === f.id
                      ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                      : 'text-stone-600 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Manifest Items — Lead with Title, Targets, and Status; Derivative Dimensions inside Spec */}
          <div className="divide-y divide-stone-200 dark:divide-zinc-800 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden bg-white dark:bg-zinc-900">
            {filteredAssets.map((asset) => {
              const isExpanded = expandedAssetId === asset.id;
              const assetReferences = asset.references || [];
              return (
                <div key={asset.id} className="p-4 sm:px-5 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                          {asset.title}
                        </span>
                        <span className="text-xs text-stone-500 dark:text-zinc-400 capitalize">
                          {asset.action}
                        </span>
                        {asset.isSharedMaster && (
                          <span className="text-xs text-[#6B3F5E] dark:text-[#B483A4] font-medium">
                            · Shared master ({asset.derivativeChannelIds.length} targets)
                          </span>
                        )}
                        {assetReferences.length > 0 && (
                          <span className="text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
                            · {assetReferences.length}{' '}
                            {assetReferences.length === 1 ? 'ref' : 'refs'}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-zinc-400">
                        {asset.destinationChannelNames.join(' · ')}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        data-testid={`manifest-add-ref-${asset.id}`}
                        onClick={() => handleTriggerReferenceUpload(asset.id)}
                        title={`Upload reference file for ${asset.title} (gathered automatically by Lift)`}
                        className="h-8 px-2.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 hover:text-stone-900 dark:hover:text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                      >
                        <Paperclip className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Add reference</span>
                      </button>

                      <select
                        aria-label={`Status for ${asset.title}`}
                        value={asset.status}
                        onChange={(e) =>
                          handleUpdateAssetStatus(
                            asset.id,
                            e.target.value as LoomAssetProductionStatus
                          )
                        }
                        className="h-8 px-2.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-stone-800 dark:text-zinc-200"
                      >
                        {ASSET_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => handleDispatchAsset(asset)}
                        className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                          dispatchGate.allowed
                            ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-stone-800 dark:hover:bg-white'
                            : 'border border-stone-300 dark:border-zinc-700 text-stone-500 dark:text-zinc-400 hover:text-stone-800 dark:hover:text-zinc-200'
                        }`}
                      >
                        {dispatchGate.allowed ? (
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Lock className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span className="capitalize">
                          Dispatch to {asset.dispatchChamber.replace(/_/g, ' ')}
                        </span>
                      </button>

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedAssetId(isExpanded ? null : asset.id)}
                        className="text-xs text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 underline underline-offset-4 px-1 whitespace-nowrap"
                      >
                        {isExpanded ? 'Hide spec' : 'Spec'}
                      </button>
                    </div>
                  </div>

                  {assetReferences.length > 0 && (
                    <div
                      aria-label={`Uploaded references for ${asset.title}`}
                      className="flex flex-wrap items-center gap-2 pt-1"
                    >
                      {assetReferences.map((ref) => (
                        <div
                          key={ref.id}
                          className="group inline-flex items-center gap-2 pr-1.5 pl-1.5 py-1 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/80 text-xs text-stone-700 dark:text-zinc-300 max-w-[240px]"
                        >
                          {ref.kind === 'image' && ref.previewDataUrl ? (
                            <img
                              src={ref.previewDataUrl}
                              alt={ref.fileName}
                              referrerPolicy="no-referrer"
                              className="w-6 h-6 rounded object-cover shrink-0 border border-stone-200 dark:border-zinc-700"
                            />
                          ) : (
                            <span className="w-6 h-6 rounded bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 flex items-center justify-center shrink-0 text-stone-500 dark:text-zinc-400">
                              {ref.kind === 'video' ? (
                                <Film className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : ref.kind === 'audio' ? (
                                <Music className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </span>
                          )}
                          <span className="truncate font-medium text-stone-800 dark:text-zinc-200">
                            {ref.fileName}
                          </span>
                          <span className="text-[11px] text-stone-400 dark:text-zinc-500 tabular-nums shrink-0">
                            {formatBytesShort(ref.sizeBytes)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveAssetReference(asset.id, ref.id)}
                            aria-label={`Remove reference ${ref.fileName}`}
                            title="Remove reference"
                            className="w-5 h-5 rounded flex items-center justify-center text-stone-400 hover:text-stone-800 dark:hover:text-zinc-100 hover:bg-stone-200/70 dark:hover:bg-zinc-800 transition-colors shrink-0 cursor-pointer"
                          >
                            <X className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {isExpanded && (
                    <div className="pt-3 border-t border-stone-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-stone-600 dark:text-zinc-400">
                      <div className="sm:col-span-2">
                        <span className="font-medium text-stone-800 dark:text-zinc-200">
                          Dimensions &amp; Derivative Formats:{' '}
                        </span>
                        {asset.specification.dimensionsOrFormat}
                      </div>
                      <div>
                        <span className="font-medium text-stone-800 dark:text-zinc-200">
                          Composition:{' '}
                        </span>
                        {asset.specification.composition}
                      </div>
                      <div>
                        <span className="font-medium text-stone-800 dark:text-zinc-200">
                          Subject:{' '}
                        </span>
                        {asset.specification.subject}
                      </div>
                      <div>
                        <span className="font-medium text-stone-800 dark:text-zinc-200">
                          Typography &amp; Palette:{' '}
                        </span>
                        {asset.specification.typography} · {asset.specification.palette}
                      </div>
                      <div>
                        <span className="font-medium text-stone-800 dark:text-zinc-200">
                          Sonic &amp; Accessibility:{' '}
                        </span>
                        {asset.specification.sonicDirection} ·{' '}
                        {asset.specification.accessibilityRequirements}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: CONTINUUM REVISION HISTORY & OBSERVATIONS */}
      {subTab === 'continuum' && (
        <div className="space-y-6">
          {/* Revision Timeline */}
          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-[0.1em] font-medium text-stone-500 dark:text-zinc-400">
              Immutable Revision History
            </h3>
            {campaign.revisionHistory.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                No Lift-approved revisions sealed yet. Approving via Lift records an immutable
                revision snapshot here.
              </p>
            ) : (
              <div className="divide-y divide-stone-200 dark:divide-zinc-800 border border-stone-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-900">
                {campaign.revisionHistory.map((rev) => (
                  <div
                    key={`${rev.revisionNumber}-${rev.savedAt}`}
                    className="p-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-mono font-medium text-stone-900 dark:text-zinc-100">
                          v{rev.revisionNumber}
                        </span>
                        <span className="text-stone-800 dark:text-zinc-200">{rev.label}</span>
                        {rev.approvedViaLift && (
                          <span className="inline-flex items-center gap-1 text-xs text-[#6B3F5E] dark:text-[#B483A4]">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            Lift verified
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-500 dark:text-zinc-400 line-clamp-2">
                        {rev.thesisSnapshot}
                      </p>
                    </div>
                    <div className="text-xs text-stone-400 dark:text-zinc-500 tabular-nums shrink-0">
                      {rev.channelCount} targets · {rev.manifestProgressPct}% ready
                      {rev.attachedReferenceCount && rev.attachedReferenceCount > 0
                        ? ` · ${rev.attachedReferenceCount} ${
                            rev.attachedReferenceCount === 1 ? 'ref' : 'refs'
                          }`
                        : ''}{' '}
                      · {new Date(rev.savedAt).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Performance Observations */}
          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-[0.1em] font-medium text-stone-500 dark:text-zinc-400">
              Performance Observations &amp; Hypotheses
            </h3>

            <form
              onSubmit={handleAddObservation}
              className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={obsChannelId}
                  onChange={(e) => setObsChannelId(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-stone-900 dark:text-zinc-100"
                >
                  {campaign.platformDossiers.map((d) => (
                    <option key={d.channelId} value={d.channelId}>
                      {d.channelName}
                    </option>
                  ))}
                </select>
                <select
                  value={obsKind}
                  onChange={(e) =>
                    setObsKind(
                      e.target.value as 'measured_observation' | 'generated_recommendation'
                    )
                  }
                  className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-stone-900 dark:text-zinc-100"
                >
                  <option value="measured_observation">Measured observation</option>
                  <option value="generated_recommendation">Testable hypothesis</option>
                </select>
                <input
                  type="text"
                  value={obsMetric}
                  onChange={(e) => setObsMetric(e.target.value)}
                  placeholder="Metric or signal summary"
                  className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-stone-900 dark:text-zinc-100"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  required
                  value={obsFinding}
                  onChange={(e) => setObsFinding(e.target.value)}
                  placeholder="Record qualitative finding or learning..."
                  className="flex-1 h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-stone-900 dark:text-zinc-100"
                />
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Log observation
                </button>
              </div>
            </form>

            {campaign.observations.length > 0 && (
              <div className="divide-y divide-stone-200 dark:divide-zinc-800 border border-stone-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-zinc-900">
                {campaign.observations.map((obs) => (
                  <div key={obs.id} className="p-4 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-zinc-400">
                      <span>
                        <span className="font-medium text-stone-800 dark:text-zinc-200">
                          {obs.channelName}
                        </span>{' '}
                        ·{' '}
                        {obs.recordKind === 'measured_observation'
                          ? 'Measured observation'
                          : 'Generated recommendation'}
                      </span>
                      <span className="tabular-nums">
                        {new Date(obs.recordedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-stone-800 dark:text-zinc-200">
                      {obs.qualitativeFinding}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-zinc-400">{obs.metricSummary}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

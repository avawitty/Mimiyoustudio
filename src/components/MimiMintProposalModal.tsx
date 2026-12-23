import React, { useMemo, useState } from 'react';
import { Check, ExternalLink, FileJson, Printer, ShieldCheck, X, AlertTriangle } from 'lucide-react';
import {
  DEFAULT_MIMI_MINT_SCOPE_MAP,
  type MimiMintAssetKind,
  type MimiMintGrantScope,
  type MimiMintPublicEditionView,
} from '../types/mimiMint';
import { proposeMintEditionApi } from '../services/mimiMintClient';
import { useUser } from '../contexts/UserContext';

const DEFAULT_ISOLATED_OVAL_FRAME_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500" role="img" aria-label="Oval Frame v2">
  <rect x="0" y="0" width="400" height="500" fill="#F7F4ED"/>
  <rect x="18" y="18" width="364" height="464" fill="none" stroke="#141413" stroke-width="1"/>
  <rect x="26" y="26" width="348" height="448" fill="none" stroke="#D8D3CA" stroke-width="0.9"/>
  <ellipse cx="200" cy="240" rx="134" ry="178" fill="none" stroke="#141413" stroke-width="2.2"/>
  <ellipse cx="200" cy="240" rx="124" ry="168" fill="none" stroke="#0D7A53" stroke-width="1.1" stroke-dasharray="4 3"/>
  <ellipse cx="200" cy="240" rx="112" ry="154" fill="#FAF8F5" stroke="#141413" stroke-width="0.8"/>
  <path d="M200 44 C208 56 220 56 226 48 C218 62 218 72 200 76 C182 72 182 62 174 48 C180 56 192 56 200 44 Z" fill="none" stroke="#0D7A53" stroke-width="1.35"/>
  <path d="M200 436 C208 424 220 424 226 432 C218 418 218 408 200 404 C182 408 182 418 174 432 C180 424 192 424 200 436 Z" fill="none" stroke="#0D7A53" stroke-width="1.35"/>
  <text x="200" y="468" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="11" fill="#524E48">Approved Oval Frame · Portrait Kept Private</text>
</svg>`;

const SCOPE_LABELS: Array<{
  scope: MimiMintGrantScope;
  label: string;
  description: string;
  sensitive?: boolean;
}> = [
  {
    scope: 'publicPreview',
    label: 'Public Edition Preview & Embed',
    description: 'Allows the isolated preview on the edition page, certificate, and authorized embeds.',
  },
  {
    scope: 'subscriberComposition',
    label: 'Subscription Studio & Foundry Composition',
    description: 'Included for eligible subscribers without per-asset checkout; qualifies for monthly pool.',
  },
  {
    scope: 'directCommercialUse',
    label: 'Separately Approved Direct License',
    description: 'Permits buyers to purchase scoped expanded-use sandbox licenses.',
  },
  {
    scope: 'externalAIInference',
    label: 'External AI Inference',
    description: 'Default off. Only approved providers may receive this isolated component.',
    sensitive: true,
  },
  {
    scope: 'brandLikeness',
    label: 'Brand Likeness',
    description: 'Default off. Requires separate documented subject and photographer release evidence.',
    sensitive: true,
  },
  {
    scope: 'personalizeTaste',
    label: 'Taste Personalization',
    description: 'Default off. Never enables data sale, research export, public credit, or training.',
    sensitive: true,
  },
  {
    scope: 'audienceResearch',
    label: 'Audience Research',
    description: 'Default off and deferred in pilot. Revocable at any time without erasing prior lawful accounting.',
    sensitive: true,
  },
  {
    scope: 'fineTuning',
    label: 'Model Fine-Tuning',
    description: 'Default off. Excluded from this pilot.',
    sensitive: true,
  },
  {
    scope: 'training',
    label: 'Foundation Model Training',
    description: 'Default off. Excluded from this pilot.',
    sensitive: true,
  },
  {
    scope: 'onwardDistribution',
    label: 'Authorized Fork Onward Distribution',
    description: 'Default off. Permits downstream forks to request reuse rights.',
    sensitive: true,
  },
];

export interface MimiMintProposalSourceContext {
  sourceKind: 'doll_passport' | 'specimen' | 'upload' | 'fork';
  sourceRecordId: string;
  defaultTitle?: string;
  defaultEditionLabel?: string;
  defaultComponentLabel?: string;
  defaultComponentId?: string;
  privatePortraitRef?: string;
  privatePortraitLabel?: string;
  svgMarkup?: string;
}

interface MimiMintProposalModalProps {
  isOpen: boolean;
  onClose: () => void;
  sourceContext?: MimiMintProposalSourceContext | null;
  onIssued?: (edition: MimiMintPublicEditionView) => void;
  onUseInStudio?: (editionId: string, componentRevision: string) => void;
}

export const MimiMintProposalModal: React.FC<MimiMintProposalModalProps> = ({
  isOpen,
  onClose,
  sourceContext,
  onIssued,
  onUseInStudio,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'creator_orchid_studio';
  const defaultHandle = profile?.handle || 'orchid_studio';
  const defaultName = profile?.displayName || 'Orchid Studio';

  const [editionLabel, setEditionLabel] = useState(
    sourceContext?.defaultEditionLabel || 'Orchid Cameo No. 001'
  );
  const [title, setTitle] = useState(
    sourceContext?.defaultTitle || 'Orchid Cameo No. 001 — Oval Frame'
  );
  const [description, setDescription] = useState(
    'Approved archival oval frame isolated from a Doll Passport. The portrait remains strictly private.'
  );
  const [creatorDisplayName, setCreatorDisplayName] = useState(defaultName);
  const [creatorHandle, setCreatorHandle] = useState(defaultHandle);
  const [componentLabel, setComponentLabel] = useState(
    sourceContext?.defaultComponentLabel || 'Oval frame'
  );
  const [componentId, setComponentId] = useState(
    sourceContext?.defaultComponentId || 'oval-frame'
  );
  const [componentRevision, setComponentRevision] = useState('v2');
  const [assetKind, setAssetKind] = useState<MimiMintAssetKind>('doll_passport_component');
  const [svgMarkup, setSvgMarkup] = useState(
    sourceContext?.svgMarkup || DEFAULT_ISOLATED_OVAL_FRAME_SVG
  );
  const [tagsInput, setTagsInput] = useState('oval-frame, doll-passport, cameo');
  const [authorityKind, setAuthorityKind] = useState<
    'original_creator' | 'authorized_representative' | 'fork_with_reuse_license'
  >('original_creator');
  const [authorityNotes, setAuthorityNotes] = useState(
    'Original ornamental frame authored by creator; Doll Passport portrait excluded and kept private.'
  );
  const [subjectRelease, setSubjectRelease] = useState(false);
  const [photographerRelease, setPhotographerRelease] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [scopes, setScopes] = useState<Record<MimiMintGrantScope, boolean>>({
    ...DEFAULT_MIMI_MINT_SCOPE_MAP,
    publicPreview: true,
    subscriberComposition: true,
    directCommercialUse: true,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isolatedPrompt, setIsolatedPrompt] = useState<{
    message: string;
    previewUri?: string;
    findings: string[];
  } | null>(null);
  const [issuedEdition, setIssuedEdition] = useState<MimiMintPublicEditionView | null>(null);

  const previewDataUri = useMemo(() => {
    const clean = svgMarkup.trim();
    if (!clean.startsWith('<svg')) return '';
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(clean)}`;
  }, [svgMarkup]);

  if (!isOpen) return null;

  const toggleScope = (scope: MimiMintGrantScope) => {
    setScopes((prev) => ({ ...prev, [scope]: !prev[scope] }));
  };

  const handleSubmit = async (approveIsolated = false) => {
    if (!termsAccepted) {
      setErrorText('Accept the versioned publication terms before issuing an edition.');
      return;
    }
    setIsSubmitting(true);
    setErrorText(null);
    try {
      const res = await proposeMintEditionApi(
        {
          creatorHandle,
          creatorDisplayName,
          editionLabel,
          title,
          description,
          tags: tagsInput
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          componentId,
          componentRevision,
          componentLabel,
          componentType: componentId,
          assetKind,
          svgMarkup,
          isDerivedReconstruction: assetKind === 'reconstructed_layer',
          contributors: [
            {
              contributorId: uid,
              displayName: creatorDisplayName,
              handle: creatorHandle,
              role: 'Primary Creator',
              shareBps: 10_000,
            },
          ],
          authorityEvidence: {
            rightsHolderId: uid,
            rightsHolderName: creatorDisplayName,
            authorityKind,
            subjectReleaseDocumented: subjectRelease,
            photographerReleaseDocumented: photographerRelease,
            notes: authorityNotes,
            attestedAtIso: new Date().toISOString(),
          },
          requestedScopes: scopes,
          approvedProviders: ['mimi-foundry-renderer', 'gemini-managed'],
          acceptedTermsVersion: 'mimi-mint-terms-2026-12-pilot-v1',
          privateSource: {
            sourceKind: sourceContext?.sourceKind || 'doll_passport',
            sourceRecordId: sourceContext?.sourceRecordId || 'doll_passport_local',
            privatePortraitRef:
              sourceContext?.privatePortraitRef ||
              'private://doll-passport/private-portrait.png',
            privatePortraitLabel:
              sourceContext?.privatePortraitLabel || 'Private portrait (unpublished)',
          },
          isolatedPreviewApproved: approveIsolated,
        },
        uid
      );

      if (res.status === 'requires_isolated_approval') {
        setIsolatedPrompt({
          message: res.message,
          previewUri: res.isolatedPreviewDataUri,
          findings: res.dependencyScan.findings.map((f) => f.detail),
        });
        return;
      }

      if (res.edition) {
        setIsolatedPrompt(null);
        setIssuedEdition(res.edition);
        onIssued?.(res.edition);
      }
    } catch (err: any) {
      setErrorText(err?.message || 'Unable to issue edition.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mimi-mint-proposal-title"
      data-testid="mimi-mint-proposal-modal"
      className="fixed inset-0 z-[260] bg-black/60 backdrop-blur-xs flex items-start sm:items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#F7F4ED] text-[#141413] border border-[#D8D3CA] shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#D8D3CA]">
          <div>
            <div className="text-[11px] font-mono text-[#6E6A63]">
              Mimi Mint Pilot · Free Issuance · $0.00 Opening Earnings
            </div>
            <h2
              id="mimi-mint-proposal-title"
              className="font-serif italic text-2xl sm:text-3xl text-[#141413] mt-0.5"
            >
              Propose a Mint
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Propose a Mint"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#524E48] hover:text-[#141413] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {issuedEdition ? (
          <div className="p-6 space-y-6" data-testid="mimi-mint-issued-confirmation">
            <div className="border border-[#0D7A53]/40 bg-[#0D7A53]/5 p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono text-[#0D7A53]">
                <Check size={15} />
                <span>Edition Issued Free · Opening Earnings $0.00</span>
              </div>
              <h3 className="font-serif italic text-2xl text-[#141413]">
                {issuedEdition.editionLabel}
              </h3>
              <p className="text-sm text-[#524E48]">
                {issuedEdition.certificateCopy} Private portrait and raw source files remain
                unpublished and isolated from all public outputs.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="border border-[#D8D3CA] bg-[#FAF8F5] p-4 flex items-center justify-center">
                {issuedEdition.approvedPreviewDataUri && (
                  <img
                    src={issuedEdition.approvedPreviewDataUri}
                    alt={issuedEdition.componentLabel}
                    referrerPolicy="no-referrer"
                    className="max-h-72 object-contain"
                  />
                )}
              </div>

              <div className="space-y-4">
                <dl className="divide-y divide-[#E5E0D7] text-sm">
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#6E6A63]">Component Revision</dt>
                    <dd className="font-mono tabular-nums text-[#141413]">
                      {issuedEdition.componentId} · {issuedEdition.componentRevision}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#6E6A63]">Creator Credit</dt>
                    <dd className="text-[#141413]">{issuedEdition.creatorCredit}</dd>
                  </div>
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#6E6A63]">Issuance Price</dt>
                    <dd className="font-mono tabular-nums text-[#141413]">$0.00 USD</dd>
                  </div>
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#6E6A63]">Approved Digest</dt>
                    <dd className="font-mono text-xs text-[#524E48] truncate max-w-[200px]">
                      {issuedEdition.approvedByteDigest}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (onUseInStudio) {
                        onUseInStudio(issuedEdition.editionId, issuedEdition.componentRevision);
                        onClose();
                      } else {
                        window.location.href = issuedEdition.useInStudioPath;
                      }
                    }}
                    className="px-4 py-2 bg-[#0D7A53] text-white text-xs font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
                  >
                    Use in Studio
                  </button>
                  <a
                    href={issuedEdition.canonicalEditionPath}
                    className="px-4 py-2 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#141413] hover:text-[#F7F4ED] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <span>Open Edition Page</span>
                    <ExternalLink size={12} />
                  </a>
                  <a
                    href={issuedEdition.embedPath}
                    className="px-4 py-2 border border-[#D8D3CA] text-[#141413] text-xs font-medium hover:border-[#141413] whitespace-nowrap"
                  >
                    Preview Credited Embed
                  </a>
                  <a
                    href={issuedEdition.jsonLdPath}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 border border-[#D8D3CA] text-[#524E48] text-xs inline-flex items-center gap-1 hover:text-[#141413] whitespace-nowrap"
                  >
                    <FileJson size={12} />
                    <span>JSON-LD</span>
                  </a>
                  <a
                    href={issuedEdition.certificatePath}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 border border-[#D8D3CA] text-[#524E48] text-xs inline-flex items-center gap-1 hover:text-[#141413] whitespace-nowrap"
                  >
                    <Printer size={12} />
                    <span>Certificate</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
            {errorText && (
              <div className="p-3 border border-[#8E2A2A] bg-[#8E2A2A]/8 text-xs text-[#8E2A2A]">
                {errorText}
              </div>
            )}

            {isolatedPrompt && (
              <div className="p-4 border border-[#9A3412] bg-[#FAF8F5] space-y-3">
                <div className="flex items-start gap-2 text-xs text-[#9A3412]">
                  <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Private Pixel or Hidden Dependency Blocked</div>
                    <p className="mt-0.5 text-[#524E48]">{isolatedPrompt.message}</p>
                    <ul className="list-disc pl-4 mt-2 space-y-1 text-[#524E48]">
                      {isolatedPrompt.findings.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                {isolatedPrompt.previewUri && (
                  <div className="flex items-center gap-4 pt-2 border-t border-[#E5E0D7]">
                    <img
                      src={isolatedPrompt.previewUri}
                      alt="Isolated sanitized preview"
                      referrerPolicy="no-referrer"
                      className="w-24 h-28 object-contain border border-[#D8D3CA] bg-white p-1"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSubmit(true)}
                      disabled={isSubmitting}
                      className="px-4 py-2 bg-[#0D7A53] text-white text-xs font-medium cursor-pointer"
                    >
                      Approve Isolated Preview & Issue
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left column: Metadata, Asset Selection, Authority */}
              <div className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-[#524E48]">Edition Label</span>
                    <input
                      type="text"
                      value={editionLabel}
                      onChange={(e) => setEditionLabel(e.target.value)}
                      className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm text-[#141413]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-[#524E48]">Asset Type</span>
                    <select
                      value={assetKind}
                      onChange={(e) => setAssetKind(e.target.value as MimiMintAssetKind)}
                      className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm text-[#141413]"
                    >
                      <option value="doll_passport_component">Doll Passport Component (Portrait Private)</option>
                      <option value="specimen_component">Specimen Cabinet Component</option>
                      <option value="whole_image">Whole-Image Asset</option>
                      <option value="reconstructed_layer">Confirmed Reconstructed Layer (Derived)</option>
                      <option value="authorized_fork">Authorized Fork (Requires Reuse Grant)</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-[#524E48]">Component Label</span>
                    <input
                      type="text"
                      value={componentLabel}
                      onChange={(e) => setComponentLabel(e.target.value)}
                      className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-[#524E48]">Stable Component ID</span>
                    <input
                      type="text"
                      value={componentId}
                      onChange={(e) => setComponentId(e.target.value)}
                      className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm font-mono"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-[#524E48]">Component Revision</span>
                    <input
                      type="text"
                      value={componentRevision}
                      onChange={(e) => setComponentRevision(e.target.value)}
                      className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm font-mono"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-[#524E48]">Public Creator Credit</span>
                    <input
                      type="text"
                      value={creatorDisplayName}
                      onChange={(e) => setCreatorDisplayName(e.target.value)}
                      className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-[#524E48]">Creator Handle (100% / 10,000 bps)</span>
                    <input
                      type="text"
                      value={creatorHandle}
                      onChange={(e) => setCreatorHandle(e.target.value)}
                      className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm font-mono"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs text-[#524E48]">Edition Title & Description</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm mb-2"
                  />
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-[#524E48]">Tags (comma-separated)</span>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm"
                  />
                </label>

                <div className="pt-3 border-t border-[#E5E0D7] space-y-2.5">
                  <div className="text-xs font-medium text-[#141413]">
                    Rights & Authority Documentation (Private Record)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={authorityKind}
                      onChange={(e) =>
                        setAuthorityKind(
                          e.target.value as
                            | 'original_creator'
                            | 'authorized_representative'
                            | 'fork_with_reuse_license'
                        )
                      }
                      className="px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-xs"
                    >
                      <option value="original_creator">Original Creator</option>
                      <option value="authorized_representative">Authorized Representative</option>
                      <option value="fork_with_reuse_license">Fork with Reuse License</option>
                    </select>
                    <input
                      type="text"
                      value={authorityNotes}
                      onChange={(e) => setAuthorityNotes(e.target.value)}
                      placeholder="Authority notes"
                      className="px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-[#524E48]">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={subjectRelease}
                        onChange={(e) => setSubjectRelease(e.target.checked)}
                      />
                      <span>Subject release documented</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={photographerRelease}
                        onChange={(e) => setPhotographerRelease(e.target.checked)}
                      />
                      <span>Photographer release documented</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Right column: Exact Approved Preview & Independent Scopes */}
              <div className="lg:col-span-5 space-y-4">
                <div className="border border-[#D8D3CA] bg-[#FAF8F5] p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#524E48]">
                    <span>Exact Approved Preview</span>
                    <span className="font-mono">Private Portrait Excluded</span>
                  </div>
                  <div className="h-52 flex items-center justify-center bg-white border border-[#E5E0D7] p-2">
                    {previewDataUri ? (
                      <img
                        src={previewDataUri}
                        alt="Exact approved component preview"
                        referrerPolicy="no-referrer"
                        className="max-h-full object-contain"
                      />
                    ) : (
                      <span className="text-xs text-[#6E6A63]">No valid SVG preview</span>
                    )}
                  </div>
                  <details className="text-xs text-[#524E48]">
                    <summary className="cursor-pointer hover:text-[#141413]">
                      Inspect or edit isolated SVG component source
                    </summary>
                    <textarea
                      rows={5}
                      value={svgMarkup}
                      onChange={(e) => setSvgMarkup(e.target.value)}
                      className="w-full mt-2 p-2 border border-[#D8D3CA] bg-white font-mono text-[11px]"
                    />
                  </details>
                </div>

                <div className="border border-[#D8D3CA] bg-[#FAF8F5] p-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#141413]">
                    <ShieldCheck size={14} className="text-[#0D7A53]" />
                    <span>Independent Permission Grants (Default Off)</span>
                  </div>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {SCOPE_LABELS.map((item) => (
                      <label
                        key={item.scope}
                        className="flex items-start gap-2 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={scopes[item.scope]}
                          onChange={() => toggleScope(item.scope)}
                          className="mt-0.5"
                        />
                        <span>
                          <span className="font-medium text-[#141413]">{item.label}</span>
                          <span className="block text-[11px] text-[#6E6A63]">
                            {item.description}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Terms & Action Bar */}
            <div className="pt-4 border-t border-[#D8D3CA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <label className="flex items-start gap-2 text-xs text-[#524E48] cursor-pointer max-w-xl">
                <input
                  type="checkbox"
                  data-testid="mimi-mint-terms-checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I accept versioned publication terms (
                  <span className="font-mono">mimi-mint-terms-2026-12-pilot-v1</span>). Minting is
                  free ($0.00) with zero opening earnings; private portraits and taste data remain
                  unpublished.
                </span>
              </label>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border border-[#D8D3CA] text-xs text-[#524E48] hover:text-[#141413] cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="mimi-mint-issue-btn"
                  disabled={isSubmitting || !termsAccepted}
                  onClick={() => void handleSubmit(false)}
                  className="px-5 py-2 bg-[#0D7A53] text-white text-xs font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {isSubmitting ? 'Scanning & Issuing…' : 'Issue Free Edition'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

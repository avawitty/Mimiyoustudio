import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_CHARACTER_ADAPTATION_PERMISSIONS,
  DEFAULT_MIMI_MINT_SCOPE_MAP,
  MIMI_MINT_LAUNCH_CATEGORIES,
  type MimiMintAssetKind,
  type MimiMintCategory,
  type MimiMintCharacterAdaptationPermissions,
  type MimiMintGrantScope,
  type MimiMintKind,
  type MimiMintPublicEditionView,
} from '../types/mimiMint';
import { proposeMintEditionApi } from '../services/mimiMintClient';
import { useUser } from '../contexts/UserContext';
import type { DollRecord, SpecimenRecord } from '../types';

const DEFAULT_ISOLATED_OVAL_FRAME_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500" role="img" aria-label="Archival Oval Frame">
  <rect x="0" y="0" width="400" height="500" fill="#F7F4ED"/>
  <rect x="18" y="18" width="364" height="464" fill="none" stroke="#141413" stroke-width="1"/>
  <rect x="26" y="26" width="348" height="448" fill="none" stroke="#D8D3CA" stroke-width="0.9"/>
  <ellipse cx="200" cy="240" rx="134" ry="178" fill="none" stroke="#141413" stroke-width="2.2"/>
  <ellipse cx="200" cy="240" rx="124" ry="168" fill="none" stroke="#0D7A53" stroke-width="1.1" stroke-dasharray="4 3"/>
  <ellipse cx="200" cy="240" rx="112" ry="154" fill="#FAF8F5" stroke="#141413" stroke-width="0.8"/>
  <path d="M200 44 C208 56 220 56 226 48 C218 62 218 72 200 76 C182 72 182 62 174 48 C180 56 192 56 200 44 Z" fill="none" stroke="#0D7A53" stroke-width="1.35"/>
  <path d="M200 436 C208 424 220 424 226 432 C218 418 218 408 200 404 C182 408 182 418 174 432 C180 424 192 424 200 436 Z" fill="none" stroke="#0D7A53" stroke-width="1.35"/>
</svg>`;

const MINT_KIND_OPTIONS: ReadonlyArray<{
  id: MimiMintKind;
  label: string;
  summary: string;
}> = [
  { id: 'object', label: 'Object', summary: 'A frame, ribbon, texture, motif, or illustration.' },
  { id: 'character', label: 'Character', summary: 'An original doll or persona others may feature with credit.' },
  { id: 'composition', label: 'Composition', summary: 'A layered study combining original or authorized parts.' },
  { id: 'collection', label: 'Collection', summary: 'A curated set intended to travel together.' },
];

const EXTRA_SCOPES: Array<{
  scope: MimiMintGrantScope;
  label: string;
  description: string;
}> = [
  {
    scope: 'brandLikeness',
    label: 'Brand & likeness use',
    description: 'Default off. Requires documented subject and photographer release.',
  },
  {
    scope: 'personalizeTaste',
    label: 'Private taste calibration',
    description: 'Default off. Never enables resale, research export, or model training.',
  },
  {
    scope: 'audienceResearch',
    label: 'Audience research',
    description: 'Default off and revocable at any time.',
  },
  {
    scope: 'fineTuning',
    label: 'Model fine-tuning',
    description: 'Default off. Excluded from standard circulation.',
  },
  {
    scope: 'training',
    label: 'Foundation model training',
    description: 'Default off. Excluded from standard circulation.',
  },
  {
    scope: 'onwardDistribution',
    label: 'Authorized derivative forks',
    description: 'Default off. Lets approved reinterpretations request onward reuse.',
  },
];

const STEP_TITLES = [
  'I. What have you brought us?',
  'II. Give it a little identity',
  'III. How may it be used?',
  'IV. Ready for circulation?',
] as const;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildWrappedRasterSvg(label: string, dataUri: string): string {
  const safeLabel = escapeXmlAttr(label || 'Uploaded Mint Artwork');
  const safeHref = escapeXmlAttr(dataUri);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600" role="img" aria-label="${safeLabel}">
  <rect x="0" y="0" width="600" height="600" fill="#F7F4ED"/>
  <rect x="20" y="20" width="560" height="560" fill="none" stroke="#D8D3CA" stroke-width="1"/>
  <image href="${safeHref}" x="48" y="48" width="504" height="504" preserveAspectRatio="xMidYMid meet"/>
</svg>`;
}

function svgToDataUri(svgMarkup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
}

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
  dolls?: DollRecord[];
  specimens?: SpecimenRecord[];
  onIssued?: (edition: MimiMintPublicEditionView) => void;
  onUseInStudio?: (editionId: string, componentRevision: string) => void;
}

export const MimiMintProposalModal: React.FC<MimiMintProposalModalProps> = ({
  isOpen,
  onClose,
  sourceContext,
  dolls = [],
  specimens = [],
  onIssued,
  onUseInStudio,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'creator_orchid_studio';
  const defaultHandle = profile?.handle || 'orchid_studio';
  const defaultName = profile?.displayName || 'Orchid Studio';

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);

  // Step I state
  const [mintKind, setMintKind] = useState<MimiMintKind>(
    sourceContext?.sourceKind === 'doll_passport' ? 'character' : 'object'
  );
  const [sourceKind, setSourceKind] = useState<'doll_passport' | 'specimen' | 'upload' | 'fork'>(
    sourceContext?.sourceKind || 'upload'
  );
  const [sourceRecordId, setSourceRecordId] = useState<string>(
    sourceContext?.sourceRecordId || 'isolated_sample'
  );
  const [sourceLabel, setSourceLabel] = useState<string>(
    sourceContext?.privatePortraitLabel || 'Archival oval frame'
  );
  const [svgMarkup, setSvgMarkup] = useState<string>(
    sourceContext?.svgMarkup || DEFAULT_ISOLATED_OVAL_FRAME_SVG
  );
  const [previewDataUri, setPreviewDataUri] = useState<string>(
    svgToDataUri(sourceContext?.svgMarkup || DEFAULT_ISOLATED_OVAL_FRAME_SVG)
  );
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Step II state
  const [editionLabel, setEditionLabel] = useState(
    sourceContext?.defaultEditionLabel || ''
  );
  const [description, setDescription] = useState(
    'An original reusable piece kept pristine in the Mint archive.'
  );
  const [creatorHandle, setCreatorHandle] = useState(defaultHandle);
  const [creatorDisplayName, setCreatorDisplayName] = useState(defaultName);
  const [category, setCategory] = useState<MimiMintCategory>(
    sourceContext?.sourceKind === 'doll_passport' ? 'dolls' : 'frames'
  );
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [licensePriceUsd, setLicensePriceUsd] = useState<string>('25');
  const [signatureTraits, setSignatureTraits] = useState<string>('');
  const [characterRoleSummary, setCharacterRoleSummary] = useState<string>(
    'Original character study'
  );

  // Step III state
  const [scopes, setScopes] = useState<Record<MimiMintGrantScope, boolean>>({
    ...DEFAULT_MIMI_MINT_SCOPE_MAP,
    publicPreview: true,
    subscriberComposition: true,
    directCommercialUse: true,
  });
  const [showMorePermissions, setShowMorePermissions] = useState(false);
  const [adaptation, setAdaptation] = useState<MimiMintCharacterAdaptationPermissions>({
    ...DEFAULT_CHARACTER_ADAPTATION_PERMISSIONS,
  });
  const [humanLikenessRelease, setHumanLikenessRelease] = useState(false);
  const [depictsRealPerson, setDepictsRealPerson] = useState(false);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isolatedWarning, setIsolatedWarning] = useState<{
    message: string;
    findingsCount: number;
    isolatedPreviewDataUri?: string;
  } | null>(null);
  const [submittedEdition, setSubmittedEdition] = useState<MimiMintPublicEditionView | null>(null);

  const launchCategories = useMemo(
    () =>
      showAllCategories
        ? MIMI_MINT_LAUNCH_CATEGORIES
        : MIMI_MINT_LAUNCH_CATEGORIES.filter((c) => c.launchDefault),
    [showAllCategories]
  );

  const parsedPriceMinor = useMemo<number | null>(() => {
    if (!scopes.directCommercialUse) return null;
    const trimmed = licensePriceUsd.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n < 1 || n > 50000) return null;
    return Math.round(n * 100);
  }, [licensePriceUsd, scopes.directCommercialUse]);

  if (!isOpen) return null;

  const handleFileUpload = (file: File | null) => {
    if (!file) return;
    setUploadError(null);
    const maxBytes = 4 * 1024 * 1024;
    if (file.size > maxBytes) {
      setUploadError('Please choose an image or SVG under 4 MB.');
      return;
    }
    const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        if (!text.includes('<svg')) {
          setUploadError('That SVG file could not be read cleanly.');
          return;
        }
        setSvgMarkup(text);
        setPreviewDataUri(svgToDataUri(text));
        setSourceKind('upload');
        setSourceRecordId(`upload_${slugify(cleanName || 'svg')}`);
        setSourceLabel(file.name);
        if (!editionLabel.trim()) setEditionLabel(cleanName || 'Untitled Mint');
      };
      reader.readAsText(file);
      return;
    }
    if (!['image/png', 'image/webp', 'image/jpeg'].includes(file.type)) {
      setUploadError('Supported formats: PNG, SVG, WebP, or JPG.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUri = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUri.startsWith('data:image/')) {
        setUploadError('Image could not be loaded.');
        return;
      }
      setSvgMarkup(buildWrappedRasterSvg(cleanName || 'Uploaded Mint', dataUri));
      setPreviewDataUri(dataUri);
      setSourceKind('upload');
      setSourceRecordId(`upload_${slugify(cleanName || 'image')}`);
      setSourceLabel(file.name);
      if (!editionLabel.trim()) setEditionLabel(cleanName || 'Untitled Mint');
    };
    reader.readAsDataURL(file);
  };

  const handleSelectDoll = (doll: DollRecord) => {
    const thumb =
      (doll as any).portraitDataUrl ||
      (doll as any).avatarUrl ||
      (doll as any).imageUrl ||
      '';
    const dollName = (doll as any).displayName || (doll as any).name || 'Doll Character';
    setMintKind('character');
    setCategory('dolls');
    setSourceKind('doll_passport');
    setSourceRecordId(doll.id);
    setSourceLabel(dollName);
    if (thumb && thumb.startsWith('data:image/')) {
      setSvgMarkup(buildWrappedRasterSvg(dollName, thumb));
      setPreviewDataUri(thumb);
    } else {
      setSvgMarkup(DEFAULT_ISOLATED_OVAL_FRAME_SVG);
      setPreviewDataUri(svgToDataUri(DEFAULT_ISOLATED_OVAL_FRAME_SVG));
    }
    if (!editionLabel.trim()) setEditionLabel(dollName);
  };

  const handleSelectSpecimen = (spec: SpecimenRecord) => {
    const thumb =
      (spec as any).imageUrl ||
      (spec as any).dataUrl ||
      (spec as any).previewUrl ||
      '';
    const specTitle = (spec as any).title || (spec as any).name || 'Pocket Specimen';
    setSourceKind('specimen');
    setSourceRecordId(spec.id);
    setSourceLabel(specTitle);
    if (thumb && thumb.startsWith('data:image/')) {
      setSvgMarkup(buildWrappedRasterSvg(specTitle, thumb));
      setPreviewDataUri(thumb);
    } else {
      setSvgMarkup(DEFAULT_ISOLATED_OVAL_FRAME_SVG);
      setPreviewDataUri(svgToDataUri(DEFAULT_ISOLATED_OVAL_FRAME_SVG));
    }
    if (!editionLabel.trim()) setEditionLabel(specTitle);
  };

  const handleSubmit = async (isolatedPreviewApproved = false) => {
    setSubmitting(true);
    setSubmitError(null);
    setIsolatedWarning(null);

    const finalLabel = editionLabel.trim() || sourceLabel || 'Untitled Mint';
    const finalComponentId = slugify(sourceContext?.defaultComponentId || finalLabel) || 'mint-piece';

    try {
      const result = await proposeMintEditionApi(
        {
          creatorHandle: creatorHandle.trim() || defaultHandle,
          creatorDisplayName: creatorDisplayName.trim() || defaultName,
          editionLabel: finalLabel,
          title: finalLabel,
          description: description.trim() || 'An original reusable piece submitted to Mimi.',
          tags: [category, mintKind],
          componentId: finalComponentId,
          componentRevision: 'v1',
          componentLabel: finalLabel,
          componentType: category,
          assetKind:
            sourceKind === 'doll_passport'
              ? 'doll_passport_component'
              : sourceKind === 'specimen'
                ? 'specimen_component'
                : 'whole_image',
          mintKind,
          category,
          reviewState: 'pending_review',
          directLicensePriceMinor: parsedPriceMinor,
          characterIdentity:
            mintKind === 'character'
              ? {
                  dollId: sourceKind === 'doll_passport' ? sourceRecordId : finalComponentId,
                  characterName: finalLabel,
                  canonicalTraits: signatureTraits
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean)
                    .slice(0, 8),
                  restrictedRepresentations: characterRoleSummary.trim()
                    ? [characterRoleSummary.trim()]
                    : [],
                  adaptationPermissions: adaptation,
                  appearanceCount: 0,
                  authorizedAppearances: [],
                  humanLikenessSeparateRelease: depictsRealPerson ? humanLikenessRelease : false,
                }
              : undefined,
          svgMarkup,
          contributors: [
            {
              contributorId: uid,
              displayName: creatorDisplayName.trim() || defaultName,
              handle: creatorHandle.trim() || defaultHandle,
              role: 'Primary Creator',
              shareBps: 10000,
            },
          ],
          authorityEvidence: {
            rightsHolderId: uid,
            rightsHolderName: creatorDisplayName.trim() || defaultName,
            authorityKind: 'original_creator',
            subjectReleaseDocumented: depictsRealPerson ? humanLikenessRelease : false,
            photographerReleaseDocumented: false,
            attestedAtIso: new Date().toISOString(),
          },
          requestedScopes: scopes,
          approvedProviders: scopes.externalAIInference
            ? ['mimi-foundry-renderer', 'gemini-managed']
            : ['mimi-foundry-renderer'],
          acceptedTermsVersion: 'mimi-mint-pilot-v1',
          privateSource: {
            sourceKind,
            sourceRecordId,
            privatePortraitRef: sourceContext?.privatePortraitRef,
            privatePortraitLabel: sourceContext?.privatePortraitLabel || sourceLabel,
          },
          isolatedPreviewApproved,
        },
        uid
      );

      if (result.status === 'requires_isolated_approval') {
        setIsolatedWarning({
          message: result.message,
          findingsCount: result.dependencyScan.findings.length,
          isolatedPreviewDataUri: result.isolatedPreviewDataUri,
        });
        return;
      }

      if (result.edition) {
        setSubmittedEdition(result.edition);
        onIssued?.(result.edition);
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Submission could not be completed.');
    } finally {
      setSubmitting(false);
    }
  };

  const canAdvanceFromStep1 =
    Boolean(editionLabel.trim()) &&
    (!scopes.directCommercialUse ||
      !licensePriceUsd.trim() ||
      parsedPriceMinor !== null);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/55 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Submit a Mint"
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#F7F4ED] text-[#141413] border border-[#141413] shadow-[0_24px_64px_-24px_rgba(20,20,19,0.45)]"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#D8D3CA] px-6 py-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#524E48]">
              Submit a Mint
            </p>
            <h2 className="font-serif text-2xl leading-tight mt-1">
              {submittedEdition ? 'Received for review' : STEP_TITLES[step]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#524E48] hover:text-[#141413] border border-transparent hover:border-[#D8D3CA]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quiet 4-step indicator */}
        {!submittedEdition && (
          <div className="grid grid-cols-4 border-b border-[#D8D3CA] bg-[#FAF8F5]">
            {STEP_TITLES.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => idx <= step && setStep(idx as 0 | 1 | 2 | 3)}
                className={`px-3 py-2.5 text-left font-mono text-[10px] uppercase tracking-[0.12em] border-r last:border-r-0 border-[#D8D3CA] transition-colors ${
                  idx === step
                    ? 'bg-[#F7F4ED] text-[#0D7A53] font-medium'
                    : idx < step
                      ? 'text-[#141413] hover:bg-[#F7F4ED]'
                      : 'text-[#8B857B] cursor-default'
                }`}
              >
                {idx + 1} / 4
              </button>
            ))}
          </div>
        )}

        <div className="p-6 space-y-6">
          {/* SUCCESS STATE */}
          {submittedEdition && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row gap-5 items-start">
                {(submittedEdition.approvedPreviewDataUri || previewDataUri)?.trim() && (
                  <img
                    src={(submittedEdition.approvedPreviewDataUri || previewDataUri).trim()}
                    alt={submittedEdition.editionLabel}
                    className="w-36 h-44 object-contain border border-[#D8D3CA] bg-[#FAF8F5] shrink-0"
                  />
                )}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[#0D7A53]">
                    <Check className="w-4 h-4" />
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em]">
                      In review · {submittedEdition.mintKind || mintKind}
                    </span>
                  </div>
                  <h3 className="font-serif text-2xl">{submittedEdition.editionLabel}</h3>
                  <p className="text-sm text-[#524E48] leading-relaxed">
                    Submission is free and you keep your original. Once approved, it appears in
                    the Mint collection with your credit and embedded provenance attached.
                  </p>
                  {submittedEdition.assetUrn && (
                    <p className="font-mono text-[11px] text-[#524E48] break-all">
                      {submittedEdition.assetUrn}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-[#D8D3CA] pt-4">
                {onUseInStudio && (
                  <button
                    type="button"
                    onClick={() =>
                      onUseInStudio(submittedEdition.editionId, submittedEdition.componentRevision)
                    }
                    className="px-4 py-2 bg-[#141413] text-[#F7F4ED] font-mono text-[11px] uppercase tracking-[0.12em] hover:bg-[#0D7A53] transition-colors"
                  >
                    Open in Studio
                  </button>
                )}
                {submittedEdition.canonicalEditionPath && (
                  <a
                    href={submittedEdition.canonicalEditionPath}
                    className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#141413] font-mono text-[11px] uppercase tracking-[0.12em] hover:bg-[#FAF8F5]"
                  >
                    View Edition <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#524E48] hover:text-[#141413]"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {/* STEP I */}
          {!submittedEdition && step === 0 && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 gap-3">
                {MINT_KIND_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setMintKind(opt.id);
                      if (opt.id === 'character') setCategory('dolls');
                    }}
                    className={`p-3.5 text-left border transition-colors ${
                      mintKind === opt.id
                        ? 'border-[#0D7A53] bg-[#FAF8F5]'
                        : 'border-[#D8D3CA] hover:border-[#141413]'
                    }`}
                  >
                    <p className="font-serif text-lg leading-none">{opt.label}</p>
                    <p className="text-xs text-[#524E48] mt-1.5">{opt.summary}</p>
                  </button>
                ))}
              </div>

              <div className="grid md:grid-cols-[1fr_200px] gap-5 items-start">
                <div className="space-y-4">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#524E48] mb-2">
                      Choose a piece
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".svg,.png,.webp,.jpg,.jpeg,image/svg+xml,image/png,image/webp,image/jpeg"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#141413] bg-[#FAF8F5] font-mono text-[11px] uppercase tracking-[0.12em] hover:bg-[#141413] hover:text-[#F7F4ED] transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload from device
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSvgMarkup(DEFAULT_ISOLATED_OVAL_FRAME_SVG);
                          setPreviewDataUri(svgToDataUri(DEFAULT_ISOLATED_OVAL_FRAME_SVG));
                          setSourceKind('upload');
                          setSourceRecordId('isolated_oval_frame');
                          setSourceLabel('Archival oval frame');
                          if (!editionLabel.trim()) setEditionLabel('Botanical Oval Frame');
                        }}
                        className="px-3.5 py-2 border border-[#D8D3CA] font-mono text-[11px] uppercase tracking-[0.12em] hover:border-[#141413]"
                      >
                        Use sample frame
                      </button>
                    </div>
                    {uploadError && (
                      <p className="text-xs text-[#9E2A2B] mt-2">{uploadError}</p>
                    )}
                  </div>

                  {dolls.length > 0 && (
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#524E48] mb-2">
                        From your Doll Cabinet
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {dolls.slice(0, 6).map((doll) => {
                          const name =
                            (doll as any).displayName || (doll as any).name || 'Untitled Doll';
                          return (
                            <button
                              key={doll.id}
                              type="button"
                              onClick={() => handleSelectDoll(doll)}
                              className={`px-3 py-1.5 border font-mono text-[10px] uppercase tracking-[0.1em] ${
                                sourceRecordId === doll.id
                                  ? 'border-[#0D7A53] text-[#0D7A53]'
                                  : 'border-[#D8D3CA] hover:border-[#141413]'
                              }`}
                            >
                              {name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {specimens.length > 0 && (
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#524E48] mb-2">
                        From your Pocket
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {specimens.slice(0, 6).map((spec) => {
                          const name =
                            (spec as any).title || (spec as any).name || 'Specimen';
                          return (
                            <button
                              key={spec.id}
                              type="button"
                              onClick={() => handleSelectSpecimen(spec)}
                              className={`px-3 py-1.5 border font-mono text-[10px] uppercase tracking-[0.1em] ${
                                sourceRecordId === spec.id
                                  ? 'border-[#0D7A53] text-[#0D7A53]'
                                  : 'border-[#D8D3CA] hover:border-[#141413]'
                              }`}
                            >
                              {name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="border border-[#D8D3CA] bg-[#FAF8F5] p-3 text-center">
                  {previewDataUri?.trim() && (
                    <img
                      src={previewDataUri.trim()}
                      alt={sourceLabel}
                      className="w-full h-44 object-contain"
                    />
                  )}
                  <p className="font-mono text-[10px] text-[#524E48] mt-2 truncate">
                    {sourceLabel}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* STEP II */}
          {!submittedEdition && step === 1 && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                    Name
                  </span>
                  <input
                    type="text"
                    value={editionLabel}
                    onChange={(e) => setEditionLabel(e.target.value)}
                    placeholder="e.g. Velvet Ribbon No. 04"
                    className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm focus:border-[#0D7A53] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                    Creator handle
                  </span>
                  <input
                    type="text"
                    value={creatorHandle}
                    onChange={(e) => setCreatorHandle(e.target.value)}
                    placeholder="orchid_studio"
                    className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm font-mono focus:border-[#0D7A53] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                  Description
                </span>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm focus:border-[#0D7A53] focus:outline-none"
                />
              </label>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                    Category
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAllCategories((v) => !v)}
                    className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#0D7A53] hover:underline"
                  >
                    {showAllCategories ? 'Launch categories' : 'More categories'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {launchCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`px-3 py-1.5 border font-mono text-[10px] uppercase tracking-[0.1em] ${
                        category === cat.id
                          ? 'border-[#0D7A53] bg-[#0D7A53] text-[#F7F4ED]'
                          : 'border-[#D8D3CA] hover:border-[#141413]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-1">
                <label className="block space-y-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                    Commercial license price (USD)
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="50000"
                    step="1"
                    value={licensePriceUsd}
                    onChange={(e) => setLicensePriceUsd(e.target.value)}
                    placeholder="25"
                    className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm font-mono tabular-nums focus:border-[#0D7A53] focus:outline-none"
                  />
                  <span className="block text-[11px] text-[#524E48]">
                    Charged via Stripe when a studio licenses this piece commercially. Leave blank to decide later.
                  </span>
                </label>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                    Display credit name
                  </span>
                  <input
                    type="text"
                    value={creatorDisplayName}
                    onChange={(e) => setCreatorDisplayName(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm focus:border-[#0D7A53] focus:outline-none"
                  />
                </label>
              </div>

              {mintKind === 'character' && (
                <div className="grid sm:grid-cols-2 gap-4 border-t border-[#D8D3CA] pt-4">
                  <label className="block space-y-1.5">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                      Character role
                    </span>
                    <input
                      type="text"
                      value={characterRoleSummary}
                      onChange={(e) => setCharacterRoleSummary(e.target.value)}
                      placeholder="e.g. Archival botanical muse"
                      className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm focus:border-[#0D7A53] focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                      Signature traits to keep
                    </span>
                    <input
                      type="text"
                      value={signatureTraits}
                      onChange={(e) => setSignatureTraits(e.target.value)}
                      placeholder="Porcelain ribbon, emerald brooch"
                      className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-sm focus:border-[#0D7A53] focus:outline-none"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* STEP III */}
          {!submittedEdition && step === 2 && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                {[
                  {
                    scope: 'publicPreview' as const,
                    label: 'Display in the Mint collection',
                    desc: 'Shows the isolated preview and lineage page publicly.',
                  },
                  {
                    scope: 'subscriberComposition' as const,
                    label: 'Included in subscriber creations',
                    desc: 'Members may use this piece inside their magazines and editions.',
                  },
                  {
                    scope: 'directCommercialUse' as const,
                    label: 'Available for commercial licensing',
                    desc: 'Lets studios buy a non-exclusive license at your set Stripe price.',
                  },
                  {
                    scope: 'externalAIInference' as const,
                    label: 'Allow AI-assisted creation',
                    desc: 'Lets approved Studio tools include this piece when composing new scenes.',
                  },
                ].map((item) => (
                  <label
                    key={item.scope}
                    className="flex items-start gap-3 p-3 border border-[#D8D3CA] bg-[#FAF8F5] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(scopes[item.scope])}
                      onChange={(e) =>
                        setScopes((prev) => ({ ...prev, [item.scope]: e.target.checked }))
                      }
                      className="mt-1 accent-[#0D7A53]"
                    />
                    <div>
                      <p className="text-sm font-medium">{item.label}</p>
                      <p className="text-xs text-[#524E48]">{item.desc}</p>
                    </div>
                  </label>
                ))}
              </div>

              {mintKind === 'character' && (
                <div className="border-t border-[#D8D3CA] pt-4 space-y-3">
                  <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#524E48]">
                    Character appearance permissions (opt-in, default off)
                  </p>
                  <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                    {(
                      [
                        ['restyle', 'Allow visual restyling'],
                        ['wardrobe', 'Allow wardrobe changes'],
                        ['environment', 'Place in new settings'],
                        ['differentMedium', 'Interpret in another medium'],
                        ['stories', 'Feature in original stories'],
                        ['collaborations', 'Pair with other characters'],
                        ['dialogue', 'Give spoken dialogue'],
                        ['retainSpecifiedTraits', 'Retain signature traits'],
                        ['publishedEditorials', 'Feature in published magazines'],
                        ['commercialCampaigns', 'Allow commercial campaigns'],
                        ['animation', 'Allow animated appearances'],
                        ['includeInAppearanceHistory', 'Log in authorized appearances'],
                      ] as Array<[keyof MimiMintCharacterAdaptationPermissions, string]>
                    ).map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2 py-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(adaptation[key])}
                          onChange={(e) =>
                            setAdaptation((prev) => ({ ...prev, [key]: e.target.checked }))
                          }
                          className="accent-[#0D7A53]"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>

                  <div className="border border-[#D8D3CA] bg-[#FAF8F5] p-3 space-y-2 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={depictsRealPerson}
                        onChange={(e) => setDepictsRealPerson(e.target.checked)}
                        className="accent-[#0D7A53]"
                      />
                      <span>This character depicts a real person’s likeness</span>
                    </label>
                    {depictsRealPerson && (
                      <label className="flex items-center gap-2 pl-5 cursor-pointer text-[#524E48]">
                        <input
                          type="checkbox"
                          checked={humanLikenessRelease}
                          onChange={(e) => setHumanLikenessRelease(e.target.checked)}
                          className="accent-[#0D7A53]"
                        />
                        <span>I hold a documented likeness release for the uses selected above</span>
                      </label>
                    )}
                  </div>
                </div>
              )}

              <div className="border-t border-[#D8D3CA] pt-3">
                <button
                  type="button"
                  onClick={() => setShowMorePermissions((v) => !v)}
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48] hover:text-[#141413]"
                >
                  {showMorePermissions ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  More permissions (all default off)
                </button>
                {showMorePermissions && (
                  <div className="mt-3 space-y-2">
                    {EXTRA_SCOPES.map((item) => (
                      <label
                        key={item.scope}
                        className="flex items-start gap-3 py-1.5 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(scopes[item.scope])}
                          onChange={(e) =>
                            setScopes((prev) => ({ ...prev, [item.scope]: e.target.checked }))
                          }
                          className="mt-0.5 accent-[#0D7A53]"
                        />
                        <span>
                          <strong className="font-medium">{item.label}</strong> —{' '}
                          <span className="text-[#524E48]">{item.description}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP IV */}
          {!submittedEdition && step === 3 && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row gap-5 items-start">
                {(isolatedWarning?.isolatedPreviewDataUri || previewDataUri)?.trim() && (
                  <img
                    src={(isolatedWarning?.isolatedPreviewDataUri || previewDataUri).trim()}
                    alt={editionLabel || sourceLabel}
                    className="w-36 h-44 object-contain border border-[#D8D3CA] bg-[#FAF8F5] shrink-0"
                  />
                )}
                <div className="space-y-2 flex-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53]">
                    {mintKind} · {category}
                  </p>
                  <h3 className="font-serif text-2xl">{editionLabel || sourceLabel}</h3>
                  <p className="text-xs text-[#524E48] leading-relaxed">{description}</p>
                  <p className="font-mono text-[11px] text-[#524E48]">
                    By {creatorDisplayName || defaultName} (@{creatorHandle || defaultHandle})
                    {parsedPriceMinor !== null
                      ? ` · Commercial license $${(parsedPriceMinor / 100).toFixed(2)}`
                      : ' · Commercial price unset'}
                  </p>
                </div>
              </div>

              <div className="border border-[#D8D3CA] bg-[#FAF8F5] p-4 space-y-1.5 text-sm text-[#524E48]">
                <p className="text-[#141413] font-medium">
                  Submission is free. You retain your ownership. Your work is reviewed before publication.
                </p>
                <p className="text-xs">
                  Approved SVGs carry embedded Mimi provenance linking back to this edition. Embedded
                  provenance records authorship and authorized lineage; it does not alone establish
                  legal ownership or infringement.
                </p>
              </div>

              {isolatedWarning && (
                <div className="border border-[#9E6B24] bg-[#FDF7EC] p-4 text-xs space-y-2">
                  <div className="flex items-center gap-2 text-[#7A4F10] font-medium">
                    <AlertTriangle className="w-4 h-4" />
                    Isolated preview review needed ({isolatedWarning.findingsCount} finding
                    {isolatedWarning.findingsCount === 1 ? '' : 's'})
                  </div>
                  <p className="text-[#524E48]">{isolatedWarning.message}</p>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSubmit(true)}
                    className="px-3.5 py-1.5 bg-[#141413] text-[#F7F4ED] font-mono text-[10px] uppercase tracking-[0.12em]"
                  >
                    Approve isolated preview & submit
                  </button>
                </div>
              )}

              {submitError && (
                <p className="text-xs text-[#9E2A2B] border border-[#9E2A2B]/30 bg-[#FAF0F0] p-3">
                  {submitError}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer controls */}
        {!submittedEdition && (
          <div className="flex items-center justify-between border-t border-[#D8D3CA] px-6 py-4 bg-[#FAF8F5]">
            <button
              type="button"
              onClick={() => (step === 0 ? onClose() : setStep((s) => (s - 1) as 0 | 1 | 2 | 3))}
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#524E48] hover:text-[#141413]"
            >
              {step > 0 && <ArrowLeft className="w-3.5 h-3.5" />}
              {step === 0 ? 'Cancel' : 'Back'}
            </button>

            {step < 3 ? (
              <button
                type="button"
                disabled={step === 1 && !canAdvanceFromStep1}
                onClick={() => setStep((s) => (s + 1) as 0 | 1 | 2 | 3)}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#141413] text-[#F7F4ED] font-mono text-[11px] uppercase tracking-[0.12em] hover:bg-[#0D7A53] disabled:opacity-40 transition-colors"
              >
                Continue <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(false)}
                className="px-5 py-2 bg-[#0D7A53] text-[#F7F4ED] font-mono text-[11px] uppercase tracking-[0.12em] hover:bg-[#0A6242] disabled:opacity-50 transition-colors"
              >
                {submitting ? 'Submitting...' : 'Submit for Review'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

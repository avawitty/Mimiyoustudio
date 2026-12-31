import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Copy,
  Download,
  Film,
  Frame,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { DollRecord, ZineMetadata } from '../types';
import {
  type BuildablePromptModule,
  type CanonReferencePlate,
  type MimiCanonSlotDefinition,
  type ProsceniumFramingId,
  PROSCENIUM_FRAMING_OPTIONS,
  compileBuildableCanonPrompt,
  getDefaultFramingForSlot,
  getDefaultPromptSelections,
  getProsceniumFramingOption,
} from '../data/mimiCanonSlots';
import {
  type MimiCanonMintRecord,
  buildCanonMintCertificateSvg,
  getNextCanonEditionNumber,
  loadCanonMintLedger,
  mintCanonSpinOffEdition,
} from '../services/canonMintLedger';
import { fetchCompleteDolls, saveCompleteDoll } from '../services/workspaceRecords';
import {
  attachUploadedImageToDollPassport,
  buildAutoDollRecordFromMention,
  formatAutoDollDisplayName,
  normalizeDollMentionKey,
} from '../utils/dollPassport';
import { normalizeUploadedImageFile } from '../utils/imageNormalization';
import {
  generateZineImage,
  imageUrlToBase64,
  translateVisualAssetWithProvider,
} from '../services/geminiService';
import { getDirectFallbackMediaUrl, resolveCdnMediaUrl } from '../services/mediaCdn';
import {
  type ProsceniumFrameFit,
  ProsceniumPlateFrame,
} from './ProsceniumPlateFrame';

interface CanonSpinOffMintModalProps {
  isOpen: boolean;
  slot: MimiCanonSlotDefinition | null;
  edition?: ZineMetadata | null;
  initialReferenceId?: string | null;
  initialFramingId?: ProsceniumFramingId | null;
  initialFit?: ProsceniumFrameFit;
  initialTab?: 'build' | 'mint';
  uid: string;
  creatorHandle: string;
  onClose: () => void;
  onFramingChange?: (framingId: ProsceniumFramingId, fit: ProsceniumFrameFit) => void;
  onSendToStudio?: (payload: {
    edition?: ZineMetadata | null;
    compiledPrompt: string;
    referenceImageUrl: string;
    slotTitle: string;
    framingId: ProsceniumFramingId;
    foundryPresetId?: 'foundry_bifocal_ivory' | 'foundry_bifocal_obsidian';
  }) => void;
  onMintComplete?: (record: MimiCanonMintRecord) => void;
}

export const CanonSpinOffMintModal: React.FC<CanonSpinOffMintModalProps> = ({
  isOpen,
  slot,
  edition,
  initialReferenceId,
  initialFramingId,
  initialFit = 'cover',
  initialTab = 'build',
  uid,
  creatorHandle,
  onClose,
  onFramingChange,
  onSendToStudio,
  onMintComplete,
}) => {
  const [activeTab, setActiveTab] = useState<'build' | 'mint'>(initialTab);
  const [selectedReferenceId, setSelectedReferenceId] = useState<string>('');
  const [framingId, setFramingId] = useState<ProsceniumFramingId>('full_bleed');
  const [frameFit, setFrameFit] = useState<ProsceniumFrameFit>(initialFit);
  const [showFilmPreview, setShowFilmPreview] = useState(false);

  const [selections, setSelections] = useState<Record<BuildablePromptModule['id'], string>>({
    subject: '',
    surface: '',
    lighting: '',
    artifact: '',
  });
  const [dollTag, setDollTag] = useState('*Mimi');
  const [customTwist, setCustomTwist] = useState('');
  const [manualPrompt, setManualPrompt] = useState('');
  const [hasManualPrompt, setHasManualPrompt] = useState(false);

  const [dolls, setDolls] = useState<DollRecord[]>([]);
  const [selectedDollId, setSelectedDollId] = useState<string>('custom');
  const [autoAddUploadToPassport, setAutoAddUploadToPassport] = useState(true);
  const [passportNotice, setPassportNotice] = useState<string | null>(null);
  const [isMintingAutoDoll, setIsMintingAutoDoll] = useState(false);

  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Minting state
  const [editionTitle, setEditionTitle] = useState('');
  const [inscription, setInscription] = useState('');
  const [isMinting, setIsMinting] = useState(false);
  const [mintedRecord, setMintedRecord] = useState<MimiCanonMintRecord | null>(null);
  const [slotLedger, setSlotLedger] = useState<MimiCanonMintRecord[]>([]);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  // Hydrate slot defaults whenever modal opens or slot changes
  useEffect(() => {
    if (!isOpen || !slot) return;
    setActiveTab(initialTab);
    setShowFilmPreview(false);
    const defaultRef =
      slot.referencePlates.find((p) => p.id === initialReferenceId) || slot.referencePlates[0];
    setSelectedReferenceId(defaultRef?.id || '');
    setFramingId(initialFramingId || getDefaultFramingForSlot(slot));
    setFrameFit(initialFit || 'cover');
    setSelections(getDefaultPromptSelections(slot));
    setCustomTwist('');
    setHasManualPrompt(false);
    setManualPrompt('');
    setGeneratedImageUrl(null);
    setUploadedImageUrl(null);
    setGenerationError(null);
    setMintedRecord(null);
    setEditionTitle(`${slot.title} — Study`);
    setInscription('');
    setSlotLedger(loadCanonMintLedger().filter((r) => r.slotSlug === slot.editionSlug));
  }, [isOpen, slot, initialReferenceId, initialFramingId, initialFit, initialTab]);

  // Load saved Dolls for Passport binding
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetchCompleteDolls(uid)
      .then((list) => {
        if (!active) return;
        setDolls(list);
      })
      .catch(() => {
        if (active) setDolls([]);
      });
    return () => {
      active = false;
    };
  }, [isOpen, uid]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activeReference: CanonReferencePlate | null = useMemo(() => {
    if (!slot) return null;
    return (
      slot.referencePlates.find((r) => r.id === selectedReferenceId) ||
      slot.referencePlates[0] ||
      null
    );
  }, [slot, selectedReferenceId]);

  const activeFraming = useMemo(() => getProsceniumFramingOption(framingId), [framingId]);

  const compiledPrompt = useMemo(() => {
    if (!slot) return '';
    return compileBuildableCanonPrompt({
      slot,
      selections,
      dollTag,
      selectedReference: activeReference,
      framingId,
      customTwist,
    });
  }, [slot, selections, dollTag, activeReference, framingId, customTwist]);

  const livePrompt = hasManualPrompt ? manualPrompt : compiledPrompt;

  const activePreviewUrl =
    generatedImageUrl || uploadedImageUrl || activeReference?.assetUrl || slot?.primaryCoverUrl || '';

  const activeResultOrigin: MimiCanonMintRecord['resultOrigin'] = generatedImageUrl
    ? 'gemini_spinoff'
    : uploadedImageUrl
    ? 'uploaded_spinoff'
    : 'canon_reference_edition';

  const nextEditionNumber = useMemo(() => {
    if (!slot) return 1;
    return getNextCanonEditionNumber(slot.editionSlug, loadCanonMintLedger());
  }, [slot, slotLedger, mintedRecord]);

  const canCreateAutoDollFromTag = useMemo(() => {
    const clean = dollTag.trim().replace(/^[*@]+/, '');
    if (clean.length < 2) return false;
    const key = normalizeDollMentionKey(clean);
    if (!key || key === 'mimi') return false;
    return !dolls.some(
      (d) =>
        normalizeDollMentionKey(d.name) === key ||
        normalizeDollMentionKey(d.starTag || '') === key ||
        (d.aliases || []).some((a) => normalizeDollMentionKey(a) === key)
    );
  }, [dollTag, dolls]);

  if (!isOpen || !slot) return null;

  const handleChangeFraming = (nextId: ProsceniumFramingId) => {
    setFramingId(nextId);
    setHasManualPrompt(false);
    onFramingChange?.(nextId, frameFit);
  };

  const handleToggleFit = () => {
    const nextFit: ProsceniumFrameFit = frameFit === 'cover' ? 'contain' : 'cover';
    setFrameFit(nextFit);
    onFramingChange?.(framingId, nextFit);
  };

  const handleSelectDoll = (dollId: string) => {
    setSelectedDollId(dollId);
    if (dollId === 'custom') {
      setDollTag('*Mimi');
      setHasManualPrompt(false);
      return;
    }
    const found = dolls.find((d) => d.id === dollId);
    if (found) {
      const nextTag = found.starTag || `*${found.name.replace(/\s+/g, '')}`;
      setDollTag(nextTag);
      setHasManualPrompt(false);
    }
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(livePrompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    let finalDataUrl = '';
    let finalFileName = file.name;
    try {
      const normalized = await normalizeUploadedImageFile(file, {
        maxEdge: 1280,
        quality: 0.86,
        maxBytes: 420_000,
      });
      finalDataUrl = normalized.dataUrl;
      finalFileName = normalized.fileName || file.name;
    } catch {
      finalDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
    }
    if (!finalDataUrl) return;

    setUploadedImageUrl(finalDataUrl);
    setGeneratedImageUrl(null);
    setShowFilmPreview(false);
    setGenerationError(null);

    if (autoAddUploadToPassport) {
      try {
        const targetDoll =
          (selectedDollId !== 'custom' ? dolls.find((d) => d.id === selectedDollId) : null) ||
          dolls[0] ||
          null;
        const cleanTagHandle = dollTag.trim().replace(/^[*@]+/, '');
        const tagMatchesExisting =
          !cleanTagHandle ||
          cleanTagHandle.toLowerCase() === 'mimi' ||
          dolls.some(
            (d) =>
              normalizeDollMentionKey(d.name) === normalizeDollMentionKey(cleanTagHandle) ||
              normalizeDollMentionKey(d.starTag || '') === normalizeDollMentionKey(cleanTagHandle)
          );
        const autoMention =
          selectedDollId === 'custom' && cleanTagHandle && !tagMatchesExisting
            ? {
                rawToken: dollTag.trim(),
                handle: cleanTagHandle,
                displayName: formatAutoDollDisplayName(cleanTagHandle),
                starTag: `*${cleanTagHandle}`,
                contextExcerpt: `${slot?.title || 'Omni Loop'} onboarding plate upload`,
              }
            : undefined;

        const attached = attachUploadedImageToDollPassport({
          dataUrl: finalDataUrl,
          fileName: finalFileName,
          uid,
          targetDoll,
          slotLabel: slot?.title || 'Omni Loop Plate',
          editionSlug: slot?.editionSlug,
          editionTitle: slot?.title,
          autoMention,
        });
        const updated = await saveCompleteDoll(uid, attached.doll);
        setDolls(updated);
        setSelectedDollId(attached.doll.id);
        setDollTag(attached.doll.starTag || `*${attached.doll.name.replace(/\s+/g, '')}`);
        setPassportNotice(
          attached.createdNewDoll
            ? `Auto-Doll "${attached.doll.name}" created & saved to Doll Passport.`
            : `Uploaded image saved to ${attached.doll.name} Doll Passport.`
        );
      } catch {
        setPassportNotice(null);
      }
    }
  };

  const handleCreateAutoDollFromTag = async () => {
    const clean = dollTag.trim().replace(/^[*@]+/, '');
    if (!clean || isMintingAutoDoll) return;
    setIsMintingAutoDoll(true);
    try {
      const newDoll = buildAutoDollRecordFromMention({
        mention: {
          rawToken: dollTag.trim(),
          handle: clean,
          displayName: formatAutoDollDisplayName(clean),
          starTag: `*${clean}`,
          contextExcerpt: `${slot?.title || 'Omni Loop'} Supermodel Superintelligence casting vessel`,
        },
        uid,
        portraitDataUrl: uploadedImageUrl || undefined,
        editionSlug: slot?.editionSlug,
        editionTitle: slot?.title,
      });
      const updated = await saveCompleteDoll(uid, newDoll);
      setDolls(updated);
      setSelectedDollId(newDoll.id);
      setDollTag(newDoll.starTag || `*${clean}`);
      setPassportNotice(`Auto-Doll "${newDoll.name}" minted into your Doll Passport.`);
    } finally {
      setIsMintingAutoDoll(false);
    }
  };

  const handleGenerateSpinOff = async () => {
    if (isGenerating || !livePrompt.trim()) return;
    setIsGenerating(true);
    setGenerationError(null);
    setShowFilmPreview(false);
    try {
      const sourceRefUrl = uploadedImageUrl || activeReference?.assetUrl || slot.primaryCoverUrl;
      let referenceBase64: string | null = null;
      try {
        referenceBase64 = sourceRefUrl.startsWith('data:')
          ? sourceRefUrl
          : await imageUrlToBase64(sourceRefUrl);
      } catch {
        referenceBase64 = null;
      }

      if (referenceBase64) {
        const result = await translateVisualAssetWithProvider({
          prompt: livePrompt,
          aspectRatio: activeFraming.generationAspectRatio,
          size: '1K',
          translationMode: 'translation',
          allowFallbackToInterpretation: true,
          referenceImages: [
            {
              objectId: activeReference?.id || slot.editionSlug,
              handle: dollTag,
              title: activeReference?.label || slot.title,
              role: 'style_and_composition_reference',
              imageInput: referenceBase64,
              allowGeneration: true,
            },
          ],
        });
        setGeneratedImageUrl(result.imageUrl);
      } else {
        const url = await generateZineImage(
          livePrompt,
          activeFraming.generationAspectRatio,
          '1K',
          false
        );
        setGeneratedImageUrl(url);
      }
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Could not synthesize a spin-off plate right now.';
      setGenerationError(message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleMintCanonPart = async () => {
    if (isMinting) return;
    setIsMinting(true);
    try {
      const record = await mintCanonSpinOffEdition({
        slotSlug: slot.editionSlug,
        slotCode: slot.slotCode,
        slotTitle: slot.title,
        canonPrefix: slot.canonPrefix,
        title: editionTitle.trim() || `${slot.title} — Study`,
        inscription,
        creatorHandle,
        creatorUid: uid,
        dollTag,
        framingId,
        selectedReferenceId: activeReference?.id || slot.editionSlug,
        selectedReferenceLabel: activeReference?.label || slot.title,
        selectedReferenceUrl: activeReference?.assetUrl || slot.primaryCoverUrl,
        resultImageUrl: activePreviewUrl,
        resultOrigin: activeResultOrigin,
        compiledPrompt: livePrompt,
        recipeSelections: { ...selections, prosceniumFraming: framingId },
        customTwist,
        persistToPocket: true,
      });
      setMintedRecord(record);
      setSlotLedger(loadCanonMintLedger().filter((r) => r.slotSlug === slot.editionSlug));
      onMintComplete?.(record);
    } finally {
      setIsMinting(false);
    }
  };

  const handleDownloadCertificate = (record: MimiCanonMintRecord) => {
    const svg = buildCanonMintCertificateSvg(record);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${record.canonPrefix.toLowerCase()}-ed${String(record.editionNumber).padStart(3, '0')}-certificate.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyProvenanceReceipt = async (record: MimiCanonMintRecord) => {
    const receipt = [
      `MIMI CANON LEDGER · ${record.accessionCode}`,
      `Title: ${record.title}`,
      `Slot: ${record.slotCode} · ${record.slotTitle}`,
      `Proscenium Framing: ${record.framingLabel} (${record.aspectRatio})`,
      `Curator: @${record.creatorHandle} · Vessel: ${record.dollTag}`,
      `Reference Lineage: ${record.selectedReferenceLabel}`,
      record.inscription ? `Inscription: “${record.inscription}”` : null,
      `SHA-256 Provenance: ${record.provenanceHash}`,
      `Minted: ${record.mintedAtIso}`,
      `Prompt: ${record.compiledPrompt}`,
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(receipt);
      setCopiedReceipt(true);
      window.setTimeout(() => setCopiedReceipt(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${slot.title} Reference Sheet, Proscenium Framing, Prompt Builder, and Canon Mint`}
      data-testid="canon-spinoff-mint-modal"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-6xl max-h-[94vh] rounded-[22px] bg-white text-[#141413] border border-[#E5E0D8] shadow-2xl flex flex-col overflow-hidden my-auto">
        {/* Modal Masthead */}
        <header className="px-5 sm:px-7 py-4 border-b border-[#ECE7DF] flex flex-wrap items-center justify-between gap-4 bg-[#FAF8F5]">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#6E6A63] tabular-nums">
              <span className="text-[#0D7A53] font-semibold">
                {slot.slotCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{slot.episodeCode}</span>
              <span aria-hidden="true">·</span>
              <span>{activeFraming.label} ({activeFraming.ratioLabel})</span>
            </div>
            <h3 className="font-serif italic text-2xl sm:text-3xl text-[#141413] leading-tight">
              {slot.title}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center rounded-full border border-[#E5E0D8] bg-white p-1">
              <button
                type="button"
                data-testid="canon-modal-tab-build"
                onClick={() => setActiveTab('build')}
                className={`px-3.5 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'build'
                    ? 'bg-[#141413] text-white font-semibold'
                    : 'text-[#6E6A63] hover:text-[#141413]'
                }`}
              >
                Build &amp; Spin Off
              </button>
              <button
                type="button"
                data-testid="canon-modal-tab-mint"
                onClick={() => setActiveTab('mint')}
                className={`px-3.5 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'mint'
                    ? 'bg-[#0D7A53] text-white font-semibold'
                    : 'text-[#6E6A63] hover:text-[#141413]'
                }`}
              >
                Mint Your Part
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close canon workshop"
              className="w-9 h-9 rounded-full border border-[#E5E0D8] bg-white hover:border-[#141413] flex items-center justify-center text-[#141413] transition-colors cursor-pointer shrink-0"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Main 2-Column Museum Split */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-nous-border">
          {/* LEFT COLUMN: Active Proscenium Framed Plate, Reference Sheet Switcher & Film Toggle */}
          <div className="lg:col-span-5 p-5 sm:p-6 space-y-5 bg-nous-base/60">
            {/* Stage Frame Header */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                <span>
                  {showFilmPreview
                    ? 'Motion Reference Film'
                    : generatedImageUrl
                    ? 'Synthesized Spin-Off Plate'
                    : uploadedImageUrl
                    ? 'Curator Uploaded Plate'
                    : 'Proscenium Stage Preview'}
                </span>

                <div className="flex items-center gap-2.5">
                  {(generatedImageUrl || uploadedImageUrl) && !showFilmPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setGeneratedImageUrl(null);
                        setUploadedImageUrl(null);
                      }}
                      className="text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Show Ref
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="canon-modal-fit-toggle"
                    onClick={handleToggleFit}
                    className="inline-flex items-center gap-1 text-nous-subtle hover:text-nous-text cursor-pointer whitespace-nowrap"
                    title={frameFit === 'cover' ? 'Show full uncropped sheet' : 'Fill frame edge-to-edge'}
                  >
                    {frameFit === 'cover' ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
                    <span>{frameFit === 'cover' ? 'Fit Sheet' : 'Fill Frame'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFilmPreview((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-nous-text hover:text-[#0D7A53] cursor-pointer whitespace-nowrap"
                  >
                    {showFilmPreview ? <ImageIcon size={11} /> : <Film size={11} />}
                    <span>{showFilmPreview ? 'View Plate' : 'Film Ref'}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-[14px] border border-[#E5E0D8] overflow-hidden shadow-xs">
                <ProsceniumPlateFrame
                  framingId={framingId}
                  fit={frameFit}
                  imageUrl={showFilmPreview ? undefined : activePreviewUrl}
                  videoUrl={showFilmPreview ? slot.featuredFilm.assetUrl : undefined}
                  alt={activeReference?.label || slot.title}
                  slotCode={slot.slotCode}
                  captionCode={`${slot.canonPrefix} · ${activeFraming.shortLabel.toUpperCase()}`}
                  objectPositionClass={slot.coverObjectPosition}
                />
              </div>

              <div className="space-y-1">
                <div className="font-serif italic text-base text-nous-text">
                  {showFilmPreview
                    ? slot.featuredFilm.label
                    : generatedImageUrl
                    ? `${editionTitle || slot.title} — Your Spin-Off`
                    : uploadedImageUrl
                    ? 'Your Uploaded Spin-Off / Reference'
                    : activeReference?.label}
                </div>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  {showFilmPreview ? slot.featuredFilm.caption : activeReference?.caption}
                </p>
              </div>
            </div>

            {/* General Reference Sheet Selector */}
            <div className="space-y-2.5 pt-4 border-t border-nous-border">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle tabular-nums">
                <span>General Reference Sheet</span>
                <span>{String(slot.referencePlates.length).padStart(2, '0')} Plates</span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {slot.referencePlates.map((plate) => {
                  const isActive =
                    !showFilmPreview &&
                    !generatedImageUrl &&
                    !uploadedImageUrl &&
                    activeReference?.id === plate.id;
                  return (
                    <button
                      key={plate.id}
                      type="button"
                      data-testid={`canon-ref-thumb-${plate.id}`}
                      onClick={() => {
                        setSelectedReferenceId(plate.id);
                        setShowFilmPreview(false);
                        setGeneratedImageUrl(null);
                        setUploadedImageUrl(null);
                        setHasManualPrompt(false);
                      }}
                      className={`group text-left rounded-[10px] border transition-colors cursor-pointer overflow-hidden bg-white ${
                        isActive
                          ? 'border-[#0D7A53] ring-1 ring-[#0D7A53]'
                          : 'border-[#E5E0D8] hover:border-[#141413]'
                      }`}
                    >
                      <div className="aspect-square bg-[#141413] overflow-hidden">
                        {resolveCdnMediaUrl(plate.assetUrl, { width: 280, quality: 76 }) && (
                          <img
                            src={resolveCdnMediaUrl(plate.assetUrl, { width: 280, quality: 76 }) || undefined}
                            alt={plate.label}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const img = e.currentTarget;
                              const raw = getDirectFallbackMediaUrl(plate.assetUrl);
                              if (raw && img.dataset.cdnFallback !== '1') {
                                img.dataset.cdnFallback = '1';
                                img.src = raw;
                              }
                            }}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-150"
                          />
                        )}
                      </div>
                      <div className="px-1.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.12em] text-nous-subtle truncate">
                        {plate.label}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Upload Personal Reference / Result */}
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <input
                  ref={uploadInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  className="px-4 py-2 rounded-full border border-[#E5E0D8] bg-white hover:border-[#141413] font-mono text-[10px] uppercase tracking-[0.14em] text-[#141413] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Upload size={12} />
                  <span>Upload Your Own Plate / Ref</span>
                </button>
              </div>
            </div>

            {/* Minted Canon Contributions for This Slot */}
            {slotLedger.length > 0 && (
              <div className="space-y-2.5 pt-4 border-t border-nous-border">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle tabular-nums">
                  <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                    Minted In This Slot
                  </span>
                  <span>{String(slotLedger.length).padStart(2, '0')} Editions</span>
                </div>
                <div className="space-y-2">
                  {slotLedger.slice(0, 3).map((rec) => (
                    <div
                      key={rec.id}
                      className="p-2.5 border border-nous-border bg-nous-surface flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {resolveCdnMediaUrl(rec.resultImageUrl, { width: 160, quality: 76 }) && (
                          <img
                            src={resolveCdnMediaUrl(rec.resultImageUrl, { width: 160, quality: 76 }) || undefined}
                            alt={rec.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const img = e.currentTarget;
                              const raw = getDirectFallbackMediaUrl(rec.resultImageUrl);
                              if (raw && img.dataset.cdnFallback !== '1') {
                                img.dataset.cdnFallback = '1';
                                img.src = raw;
                              }
                            }}
                            className="w-10 h-10 object-cover border border-nous-border shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-300 tabular-nums">
                            {rec.accessionCode} · @{rec.creatorHandle}
                          </div>
                          <div className="font-serif italic text-sm text-nous-text truncate">
                            {rec.title}
                          </div>
                          {rec.framingLabel && (
                            <div className="font-mono text-[8.5px] text-nous-subtle truncate">
                              {rec.framingLabel} ({rec.aspectRatio})
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownloadCertificate(rec)}
                        className="px-2.5 py-1.5 border border-nous-border hover:border-nous-text font-mono text-[9px] uppercase tracking-[0.14em] text-nous-text cursor-pointer shrink-0"
                        title="Download Archival Certificate"
                      >
                        Cert ↓
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Proscenium Framing + Buildable Prompt Workshop OR Mint Your Part */}
          <div className="lg:col-span-7 p-5 sm:p-7 space-y-6">
            {activeTab === 'build' ? (
              <>
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
                    Proscenium Framing &amp; Modular Prompt Builder
                  </div>
                  <p className="font-sans text-xs sm:text-sm text-nous-subtle leading-relaxed">
                    {slot.aestheticSummary}
                  </p>
                </div>

                {/* Integrated Proscenium Framing Selector */}
                <div
                  data-testid="canon-proscenium-framing-selector"
                  className="space-y-2.5 pb-5 border-b border-nous-border"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-text font-semibold inline-flex items-center gap-1.5">
                      <Frame size={11} className="text-[#0D7A53] dark:text-emerald-300" />
                      <span>Proscenium Framing &amp; Exhibition Register</span>
                    </span>
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle tabular-nums">
                      Output Ratio {activeFraming.generationAspectRatio}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {PROSCENIUM_FRAMING_OPTIONS.map((opt) => {
                      const selected = framingId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`canon-framing-opt-${opt.id}`}
                          onClick={() => handleChangeFraming(opt.id)}
                          className={`px-3 py-2.5 rounded-[12px] text-left border transition-colors cursor-pointer flex flex-col justify-between gap-1 ${
                            selected
                              ? 'border-[#0D7A53] bg-[#0D7A53]/10 text-[#141413]'
                              : 'border-[#E5E0D8] bg-[#FAF8F5] text-[#6E6A63] hover:border-[#141413] hover:text-[#141413]'
                          }`}
                        >
                          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] leading-tight">
                            {opt.shortLabel}
                          </span>
                          <span className="font-mono text-[8.5px] uppercase tracking-[0.14em] opacity-75 tabular-nums">
                            {opt.ratioLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="font-sans text-[11.5px] text-nous-subtle leading-snug">
                    {activeFraming.description}
                  </p>
                </div>

                {/* Doll Passport Binding & Vessel Token */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pb-4 border-b border-nous-border">
                  <label className="space-y-1.5 block">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
                      Doll Passport Vessel
                    </span>
                    <select
                      value={selectedDollId}
                      onChange={(e) => handleSelectDoll(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 border border-nous-border bg-nous-base text-xs font-sans text-nous-text focus:outline-none focus:border-[#0D7A53]"
                    >
                      <option value="custom">Custom Vessel Tag ({dollTag})</option>
                      {dolls.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.starTag || `*${d.name}`})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5 block">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
                      Subject Token in Prompt
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={dollTag}
                        onChange={(e) => {
                          setSelectedDollId('custom');
                          setDollTag(e.target.value);
                          setHasManualPrompt(false);
                          setPassportNotice(null);
                        }}
                        placeholder="*MimiSupermodel"
                        className="w-full min-h-[42px] px-3 py-2 border border-nous-border bg-nous-base text-xs font-mono text-nous-text focus:outline-none focus:border-[#0D7A53]"
                      />
                      {canCreateAutoDollFromTag && (
                        <button
                          type="button"
                          disabled={isMintingAutoDoll}
                          onClick={() => void handleCreateAutoDollFromTag()}
                          className="min-h-[42px] px-3 border border-[#0D7A53] bg-[#0D7A53]/10 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#0D7A53] hover:text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          {isMintingAutoDoll ? 'Saving…' : '+ Auto-Doll'}
                        </button>
                      )}
                    </div>
                  </label>
                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <label className="inline-flex items-center gap-2 font-sans text-[11.5px] text-nous-subtle cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={autoAddUploadToPassport}
                        onChange={(e) => setAutoAddUploadToPassport(e.target.checked)}
                        className="accent-[#0D7A53] w-3.5 h-3.5 cursor-pointer"
                      />
                      <span>Auto-add uploaded plate images to Doll Passport (private by default)</span>
                    </label>
                    {passportNotice && (
                      <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300">
                        {passportNotice}
                      </span>
                    )}
                  </div>
                </div>

                {/* Modular Prompt Recipe Selectors */}
                <div className="space-y-4">
                  {slot.promptModules.map((mod) => (
                    <div key={mod.id} className="space-y-2">
                      <div className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
                        {mod.label}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {mod.options.map((opt) => {
                          const selected = selections[mod.id] === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              data-testid={`canon-module-${mod.id}-${opt.id}`}
                              onClick={() => {
                                setSelections((prev) => ({ ...prev, [mod.id]: opt.id }));
                                setHasManualPrompt(false);
                              }}
                              className={`px-3.5 py-2.5 rounded-[12px] text-left border font-sans text-xs transition-colors cursor-pointer ${
                                selected
                                  ? 'border-[#0D7A53] bg-[#0D7A53]/10 text-[#141413] font-medium'
                                  : 'border-[#E5E0D8] bg-[#FAF8F5] text-[#524E48] hover:border-[#141413] hover:text-[#141413]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Curator Spin-Off Twist */}
                <label className="space-y-1.5 block">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
                    Your Personal Spin-Off Direction (Optional)
                  </span>
                  <input
                    type="text"
                    data-testid="canon-custom-twist-input"
                    value={customTwist}
                    onChange={(e) => {
                      setCustomTwist(e.target.value);
                      setHasManualPrompt(false);
                    }}
                    placeholder="e.g., vintage tortoiseshell glasses, cobalt silk ribbon, Tokyo rain window…"
                    className="w-full min-h-[42px] px-3 py-2 border border-nous-border bg-nous-base text-xs font-sans text-nous-text focus:outline-none focus:border-[#0D7A53]"
                  />
                </label>

                {/* Live Compiled Buildable Prompt */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-text font-semibold">
                      Compiled Buildable Prompt
                    </span>
                    {hasManualPrompt && (
                      <button
                        type="button"
                        onClick={() => setHasManualPrompt(false)}
                        className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw size={11} />
                        <span>Reset to Builder</span>
                      </button>
                    )}
                  </div>
                  <textarea
                    data-testid="canon-compiled-prompt-textarea"
                    rows={5}
                    value={livePrompt}
                    onChange={(e) => {
                      setManualPrompt(e.target.value);
                      setHasManualPrompt(true);
                    }}
                    className="w-full p-3.5 border border-nous-border bg-nous-base font-serif text-sm text-nous-text leading-relaxed focus:outline-none focus:border-[#0D7A53]"
                  />
                </div>

                {generationError && (
                  <div className="p-3.5 border border-[#8B1E24]/40 bg-[#8B1E24]/5 font-sans text-xs text-[#8B1E24] dark:text-red-300 leading-relaxed">
                    {generationError} You can also copy this prompt, run it in Studio or Darkroom, or upload your finished plate on the left to mint it into the Mimi Canon.
                  </div>
                )}

                {/* Primary Spin-Off Actions */}
                <div className="pt-3 border-t border-[#ECE7DF] flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    data-testid="canon-generate-spinoff-btn"
                    disabled={isGenerating}
                    onClick={() => void handleGenerateSpinOff()}
                    className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#0D7A53] hover:bg-[#0A6242] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {isGenerating ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Sparkles size={13} />
                    )}
                    <span>
                      {isGenerating
                        ? 'Synthesizing Spin-Off…'
                        : `Generate ${activeFraming.ratioLabel} Spin-Off`}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="canon-copy-prompt-btn"
                    onClick={() => void handleCopyPrompt()}
                    className="min-h-[42px] px-4 py-2.5 rounded-full border border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#141413] text-[#141413] font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedPrompt ? (
                      <Check size={12} className="text-[#0D7A53]" />
                    ) : (
                      <Copy size={12} />
                    )}
                    <span>{copiedPrompt ? 'Prompt Copied' : 'Copy Prompt'}</span>
                  </button>

                  {onSendToStudio && (
                    <button
                      type="button"
                      onClick={() => {
                        onSendToStudio({
                          edition,
                          compiledPrompt: livePrompt,
                          referenceImageUrl: activePreviewUrl,
                          slotTitle: slot.title,
                          framingId,
                          foundryPresetId: activeFraming.foundryPresetId,
                        });
                        onClose();
                      }}
                      className="min-h-[42px] px-4 py-2.5 rounded-full border border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#141413] text-[#141413] font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Open in Studio</span>
                      <ArrowRight size={12} />
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="canon-proceed-to-mint-btn"
                    onClick={() => setActiveTab('mint')}
                    className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#141413] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap ml-auto"
                  >
                    <Award size={13} />
                    <span>Mint Your Part →</span>
                  </button>
                </div>
              </>
            ) : (
              /* MINT YOUR PART IN MIMI TAB */
              <div className="space-y-6">
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-300 font-semibold">
                    Mimi Canon Ledger · Become Part of the Edition
                  </div>
                  <h4 className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-snug">
                    Mint Your Spin-Off Into {slot.title}
                  </h4>
                  <p className="font-sans text-xs sm:text-sm text-nous-subtle leading-relaxed">
                    Register your Proscenium framing, buildable prompt, reference lineage, and plate into the Mimi Canon Ledger. Minting stamps a deterministic SHA-256 accession certificate, archives the plate to your Pocket cabinet, and issues a downloadable museum proof themed to your chosen framing register.
                  </p>
                </div>

                {/* Live Accession Proof Preview */}
                <div className="p-5 rounded-[16px] border border-[#E5E0D8] bg-[#FAF8F5] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-nous-border font-mono text-[10px] uppercase tracking-[0.18em] tabular-nums">
                    <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                      {mintedRecord
                        ? mintedRecord.accessionCode
                        : `${slot.canonPrefix} · ED.${String(nextEditionNumber).padStart(3, '0')}`}
                    </span>
                    <span className="text-nous-subtle">
                      Curator @{creatorHandle} · {dollTag}
                    </span>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                        Canon Slot
                      </dt>
                      <dd className="font-serif italic text-base text-nous-text mt-0.5">
                        {slot.slotCode} · {slot.title}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                        Proscenium Framing
                      </dt>
                      <dd className="font-sans text-nous-text mt-0.5">
                        {activeFraming.label} ({activeFraming.ratioLabel})
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                        Reference Lineage
                      </dt>
                      <dd className="font-sans text-nous-text mt-0.5">
                        {activeReference?.label || slot.title}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                        Provenance Stamp
                      </dt>
                      <dd className="font-mono text-[11px] text-nous-text mt-0.5 tabular-nums">
                        {mintedRecord
                          ? `SHA-256 ${mintedRecord.shortFingerprint}`
                          : 'Computed upon Minting (SHA-256)'}
                      </dd>
                    </div>
                  </dl>
                </div>

                {!mintedRecord ? (
                  <div className="space-y-4">
                    <label className="space-y-1.5 block">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
                        Edition Title
                      </span>
                      <input
                        type="text"
                        data-testid="canon-mint-title-input"
                        value={editionTitle}
                        onChange={(e) => setEditionTitle(e.target.value)}
                        placeholder={`${slot.title} — Your Study`}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-[12px] border border-[#E5E0D8] bg-[#FAF8F5] text-sm font-serif italic text-[#141413] focus:outline-none focus:border-[#0D7A53]"
                      />
                    </label>

                    <label className="space-y-1.5 block">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63] block">
                        Curator Inscription / Canon Note (Optional)
                      </span>
                      <textarea
                        rows={3}
                        data-testid="canon-mint-inscription-input"
                        value={inscription}
                        onChange={(e) => setInscription(e.target.value)}
                        placeholder="Add a brief dedication or curatorial note sealed into your provenance certificate…"
                        className="w-full p-3.5 rounded-[12px] border border-[#E5E0D8] bg-[#FAF8F5] text-xs font-sans text-[#141413] leading-relaxed focus:outline-none focus:border-[#0D7A53]"
                      />
                    </label>

                    <div className="pt-2 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        data-testid="canon-confirm-mint-btn"
                        disabled={isMinting}
                        onClick={() => void handleMintCanonPart()}
                        className="min-h-[44px] px-5 py-3 rounded-full bg-[#0D7A53] hover:bg-[#0A6242] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {isMinting ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Award size={13} />
                        )}
                        <span>{isMinting ? 'Sealing Provenance…' : 'Mint Into Mimi Canon'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('build')}
                        className="min-h-[44px] px-4 py-2.5 rounded-full border border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#141413] text-[#141413] font-mono text-[10px] uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap"
                      >
                        ← Back to Prompt Builder
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    data-testid="canon-mint-success-card"
                    className="p-5 rounded-[16px] border border-[#0D7A53] bg-[#0D7A53]/5 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] font-semibold inline-flex items-center gap-1.5">
                        <Check size={13} />
                        <span>Minted &amp; Archived to Pocket</span>
                      </span>
                      <span className="font-mono text-[10px] text-[#6E6A63] tabular-nums">
                        {mintedRecord.accessionCode}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="font-serif italic text-xl text-[#141413]">
                        {mintedRecord.title}
                      </div>
                      <div className="font-mono text-[10px] text-[#6E6A63]">
                        {mintedRecord.framingLabel} ({mintedRecord.aspectRatio}) · SHA-256: {mintedRecord.provenanceHash}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-2">
                      <button
                        type="button"
                        data-testid="canon-download-cert-btn"
                        onClick={() => handleDownloadCertificate(mintedRecord)}
                        className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#141413] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                      >
                        <Download size={12} />
                        <span>Download Certificate (SVG)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopyProvenanceReceipt(mintedRecord)}
                        className="min-h-[44px] px-4 py-2.5 rounded-full border border-[#E5E0D8] bg-white hover:border-[#141413] text-[#141413] font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        {copiedReceipt ? (
                          <Check size={12} className="text-[#0D7A53]" />
                        ) : (
                          <Copy size={12} />
                        )}
                        <span>{copiedReceipt ? 'Receipt Copied' : 'Copy Provenance Receipt'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMintedRecord(null);
                          setActiveTab('build');
                        }}
                        className="min-h-[44px] px-4 py-2.5 rounded-full border border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#141413] text-[#6E6A63] hover:text-[#141413] font-mono text-[10px] uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap"
                      >
                        Create Another Spin-Off
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

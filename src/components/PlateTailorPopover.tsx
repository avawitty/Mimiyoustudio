import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  Check,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import {
  DollRecord,
  PlatePromptVersion,
  PlateReference,
  SpecimenRecord,
  ToneTag,
  TreatmentRecipe,
} from '../types';
import { getLocalDolls, getLocalSpecimens } from '../services/localArchive';
import {
  buildPlateReferenceFromDoll,
  buildPlateReferenceFromSpecimen,
  buildPlateRefinementSuggestions,
  RefinementSuggestionSource,
} from '../utils/plateRefinementSuggestions';
import { PromptVersionHistoryDropdown } from './PromptVersionHistoryDropdown';

export interface PlateWriteUpDraft {
  headline?: string;
  subhead?: string;
  bodyCopy?: string;
  bodyCopyLabel?: string;
}

export interface PlateTailorActionPayload {
  prompt: string;
  headline?: string;
  subhead?: string;
  bodyCopy?: string;
  references?: PlateReference[];
  treatmentValue?: string;
}

interface PlateTailorPopoverProps {
  isOpen: boolean;
  anchorEl: HTMLElement | null;
  uid?: string;
  zineTone?: ToneTag | string | null;
  plateTitle: string;
  plateTestKey: string;
  hasExistingImage: boolean;
  isRendering: boolean;
  activeRefCount: number;
  activeTreatmentName?: string | null;
  activeTreatment?: TreatmentRecipe | null;
  availableTreatments?: TreatmentRecipe[];
  selectedTreatmentValue?: string;
  inheritedTreatmentLabel?: string | null;
  onTreatmentChange?: (value: string) => void;
  references?: PlateReference[];
  onReferencesChange?: (next: PlateReference[]) => void;
  draftPrompt: string;
  onDraftPromptChange: (next: string) => void;
  writeUp?: PlateWriteUpDraft;
  canEditWriteUp: boolean;
  versions: PlatePromptVersion[];
  onSelectVersion: (version: PlatePromptVersion, includeWriteUp: boolean) => void;
  onSnapshotCurrent: () => void;
  onSaveDraft: (payload: PlateTailorActionPayload) => void;
  onRenderWithPrompt: (payload: PlateTailorActionPayload) => void;
  onOpenFullStudio?: () => void;
  onClose: () => void;
}

const SOURCE_LABELS: Record<RefinementSuggestionSource, string> = {
  writeup: 'Write-up',
  prompt: 'Prompt gap',
  reference: 'Ref',
  treatment: 'Look',
};

const SOURCE_CLASSES: Record<RefinementSuggestionSource, string> = {
  writeup: 'text-[#0D7A53] dark:text-emerald-400',
  prompt: 'text-zinc-500 dark:text-zinc-400',
  reference: 'text-amber-700 dark:text-amber-400',
  treatment: 'text-indigo-700 dark:text-indigo-400',
};

function resolveSpecimenThumb(specimen: SpecimenRecord): string | null {
  const url =
    specimen.imageUrl ||
    specimen.assetDataUrl ||
    specimen.dataUrl ||
    specimen.previewSvgUrl ||
    '';
  return url.trim() ? url.trim() : null;
}

function resolveDollThumb(doll: DollRecord): string | null {
  const url = doll.canonicalPortraitUrl || doll.baseDollUrl || '';
  return url.trim() ? url.trim() : null;
}

export const PlateTailorPopover: React.FC<PlateTailorPopoverProps> = ({
  isOpen,
  anchorEl,
  uid = 'ghost_user',
  zineTone,
  plateTitle,
  plateTestKey,
  hasExistingImage,
  isRendering,
  activeRefCount,
  activeTreatmentName,
  activeTreatment = null,
  availableTreatments = [],
  selectedTreatmentValue = '__inherit__',
  inheritedTreatmentLabel,
  onTreatmentChange,
  references = [],
  onReferencesChange,
  draftPrompt,
  onDraftPromptChange,
  writeUp,
  canEditWriteUp,
  versions,
  onSelectVersion,
  onSnapshotCurrent,
  onSaveDraft,
  onRenderWithPrompt,
  onOpenFullStudio,
  onClose,
}) => {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<'prompt' | 'references' | 'writeup'>('prompt');
  const [refSubTab, setRefSubTab] = useState<'specimens' | 'dolls' | 'treatments'>('specimens');
  const [refSearch, setRefSearch] = useState('');
  const [specimens, setSpecimens] = useState<SpecimenRecord[]>([]);
  const [dolls, setDolls] = useState<DollRecord[]>([]);
  const [suggestionSeed, setSuggestionSeed] = useState(0);
  const [headline, setHeadline] = useState(writeUp?.headline || '');
  const [subhead, setSubhead] = useState(writeUp?.subhead || '');
  const [bodyCopy, setBodyCopy] = useState(writeUp?.bodyCopy || '');
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    setHeadline(writeUp?.headline || '');
    setSubhead(writeUp?.subhead || '');
    setBodyCopy(writeUp?.bodyCopy || '');
  }, [writeUp?.headline, writeUp?.subhead, writeUp?.bodyCopy, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setActiveTab('prompt');
      setRefSearch('');
      setSavedFeedback(false);
      return;
    }
    try {
      setSpecimens(getLocalSpecimens(uid));
    } catch {
      setSpecimens([]);
    }
    try {
      setDolls(getLocalDolls(uid));
    } catch {
      setDolls([]);
    }
  }, [isOpen, uid]);

  const computePosition = () => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popWidth = Math.min(540, vw - 24);
    const popHeight = popoverRef.current?.offsetHeight || 500;

    if (!anchorEl || vw < 640) {
      setPosition({
        top: Math.max(16, Math.round((vh - Math.min(popHeight, vh - 32)) / 2)),
        left: Math.max(12, Math.round((vw - popWidth) / 2)),
      });
      return;
    }

    const rect = anchorEl.getBoundingClientRect();
    let left = rect.right - popWidth;
    if (left < 16) left = Math.min(rect.left, vw - popWidth - 16);
    left = Math.max(16, Math.min(left, vw - popWidth - 16));

    // Prefer below trigger; flip above if tight on bottom
    let top = rect.bottom + 10;
    if (top + popHeight > vh - 16) {
      const aboveTop = rect.top - popHeight - 10;
      top = aboveTop >= 16 ? aboveTop : Math.max(16, vh - popHeight - 16);
    }

    setPosition({ top: Math.round(top), left: Math.round(left) });
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    computePosition();
    const handleReflow = () => computePosition();
    window.addEventListener('resize', handleReflow);
    window.addEventListener('scroll', handleReflow, true);
    return () => {
      window.removeEventListener('resize', handleReflow);
      window.removeEventListener('scroll', handleReflow, true);
    };
  }, [isOpen, anchorEl, activeTab, refSubTab, references.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        (!anchorEl || !anchorEl.contains(target))
      ) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen, anchorEl, onClose]);

  const effectiveWriteUp = useMemo(
    () => ({
      headline: canEditWriteUp ? headline : writeUp?.headline || '',
      subhead: canEditWriteUp ? subhead : writeUp?.subhead || '',
      bodyCopy: canEditWriteUp ? bodyCopy : writeUp?.bodyCopy || '',
    }),
    [canEditWriteUp, headline, subhead, bodyCopy, writeUp?.headline, writeUp?.subhead, writeUp?.bodyCopy]
  );

  const dynamicSuggestions = useMemo(() => {
    const all = buildPlateRefinementSuggestions({
      prompt: draftPrompt,
      headline: effectiveWriteUp.headline,
      subhead: effectiveWriteUp.subhead,
      bodyCopy: effectiveWriteUp.bodyCopy,
      zineTone,
      references,
      activeTreatment,
      maxSuggestions: 9,
    });
    if (suggestionSeed === 0 || all.length <= 5) {
      return all.slice(0, 6);
    }
    const offset = suggestionSeed % all.length;
    return [...all.slice(offset), ...all.slice(0, offset)].slice(0, 6);
  }, [
    draftPrompt,
    effectiveWriteUp.headline,
    effectiveWriteUp.subhead,
    effectiveWriteUp.bodyCopy,
    zineTone,
    references,
    activeTreatment,
    suggestionSeed,
  ]);

  const attachedIds = useMemo(
    () => new Set(references.map((r) => r.specimenId)),
    [references]
  );

  const normalizedQuery = refSearch.trim().toLowerCase();

  const filteredSpecimens = useMemo(() => {
    if (!normalizedQuery) return specimens;
    return specimens.filter((s) =>
      [s.title, s.starTag, s.category, s.description, s.notes, ...(s.tags || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [specimens, normalizedQuery]);

  const filteredDolls = useMemo(() => {
    if (!normalizedQuery) return dolls;
    return dolls.filter((d) =>
      [d.name, d.starTag, ...(d.aliases || []), ...(d.appearanceTraits || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [dolls, normalizedQuery]);

  const filteredTreatments = useMemo(() => {
    if (!normalizedQuery) return availableTreatments;
    return availableTreatments.filter((t) =>
      [t.name, t.title, t.starTag, t.description, t.editorialCommentary]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [availableTreatments, normalizedQuery]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleAppendDirective = (directive: string) => {
    const trimmed = draftPrompt.trim();
    if (!trimmed) {
      onDraftPromptChange(directive);
      return;
    }
    if (trimmed.toLowerCase().includes(directive.toLowerCase())) return;
    const separator = trimmed.endsWith('.') || trimmed.endsWith(',') ? ' ' : ', ';
    onDraftPromptChange(`${trimmed}${separator}${directive}`);
  };

  const handleInsertHandle = (handle: string) => {
    const clean = handle.trim();
    if (!clean) return;
    const trimmed = draftPrompt.trim();
    if (!trimmed) {
      onDraftPromptChange(clean);
      return;
    }
    if (trimmed.toLowerCase().includes(clean.toLowerCase())) return;
    onDraftPromptChange(`${trimmed} ${clean}`);
  };

  const handleToggleSpecimen = (specimen: SpecimenRecord) => {
    if (!onReferencesChange) return;
    if (attachedIds.has(specimen.id)) {
      onReferencesChange(references.filter((r) => r.specimenId !== specimen.id));
    } else {
      onReferencesChange([...references, buildPlateReferenceFromSpecimen(specimen)]);
    }
  };

  const handleToggleDoll = (doll: DollRecord) => {
    if (!onReferencesChange) return;
    if (attachedIds.has(doll.id)) {
      onReferencesChange(references.filter((r) => r.specimenId !== doll.id));
    } else {
      onReferencesChange([...references, buildPlateReferenceFromDoll(doll)]);
    }
  };

  const handleRemoveReference = (specimenId: string) => {
    if (!onReferencesChange) return;
    onReferencesChange(references.filter((r) => r.specimenId !== specimenId));
  };

  const handleSelectVersion = (version: PlatePromptVersion, includeWriteUp: boolean) => {
    if (includeWriteUp) {
      if (version.headline !== undefined) setHeadline(version.headline);
      if (version.subhead !== undefined) setSubhead(version.subhead);
      if (version.bodyCopy !== undefined) setBodyCopy(version.bodyCopy);
    }
    onSelectVersion(version, includeWriteUp);
  };

  const buildPayload = (): PlateTailorActionPayload => ({
    prompt: draftPrompt.trim(),
    references,
    treatmentValue: selectedTreatmentValue,
    ...(canEditWriteUp
      ? {
          headline: headline.trim(),
          subhead: subhead.trim(),
          bodyCopy: bodyCopy.trim(),
        }
      : {}),
  });

  const handleSave = () => {
    if (!draftPrompt.trim()) return;
    onSaveDraft(buildPayload());
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handleRender = () => {
    if (!draftPrompt.trim()) return;
    onRenderWithPrompt(buildPayload());
    onClose();
  };

  const boundRefCount = references.length > 0 ? references.length : activeRefCount;

  return createPortal(
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={`Tailor ${plateTitle}`}
      data-testid={`plate-tailor-popover-${plateTestKey}`}
      style={{
        position: 'fixed',
        top: position?.top ?? 80,
        left: position?.left ?? 24,
        width: 'min(540px, calc(100vw - 24px))',
      }}
      className="no-print z-[70] rounded-2xl border border-black/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-zinc-950 text-[#141413] dark:text-zinc-100 shadow-2xl overflow-visible animate-in fade-in zoom-in-95 duration-150"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-3 border-b border-black/10 dark:border-white/10">
        <div className="min-w-0 space-y-0.5">
          <h3 className="font-serif text-base font-medium text-[#141413] dark:text-zinc-50 truncate">
            {plateTitle}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-sans text-zinc-500 dark:text-zinc-400">
            <span>
              {boundRefCount > 0
                ? `${boundRefCount} Reference${boundRefCount === 1 ? '' : 's'} Linked`
                : 'Text-Directed'}
            </span>
            {activeTreatmentName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0D7A53] dark:text-emerald-400 truncate max-w-[200px]">
                  {activeTreatmentName}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <PromptVersionHistoryDropdown
            versions={versions}
            currentPrompt={draftPrompt}
            onSelectVersion={handleSelectVersion}
            onSnapshotCurrent={onSnapshotCurrent}
            align="right"
            testId={`popover-prompt-history-${plateTestKey}`}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plate tailor"
            className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Segmented Tabs: Prompt | References | Write-Up */}
      <div className="px-4 pt-3">
        <div
          className={`grid gap-1 p-1 rounded-lg bg-black/[0.05] dark:bg-white/[0.06] ${
            canEditWriteUp ? 'grid-cols-3' : 'grid-cols-2'
          }`}
        >
          <button
            type="button"
            data-testid={`plate-tailor-tab-prompt-${plateTestKey}`}
            onClick={() => setActiveTab('prompt')}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'prompt'
                ? 'bg-white dark:bg-zinc-900 text-[#141413] dark:text-white shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            <ImageIcon size={12} />
            <span>Prompt</span>
          </button>

          <button
            type="button"
            data-testid={`plate-tailor-tab-references-${plateTestKey}`}
            onClick={() => setActiveTab('references')}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'references'
                ? 'bg-white dark:bg-zinc-900 text-[#141413] dark:text-white shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            <Layers size={12} />
            <span>References</span>
            {references.length > 0 && (
              <span className="font-mono text-[10px] tabular-nums text-[#0D7A53] dark:text-emerald-400">
                {references.length}
              </span>
            )}
          </button>

          {canEditWriteUp && (
            <button
              type="button"
              data-testid={`plate-tailor-tab-writeup-${plateTestKey}`}
              onClick={() => setActiveTab('writeup')}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'writeup'
                  ? 'bg-white dark:bg-zinc-900 text-[#141413] dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <FileText size={12} />
              <span>Write-Up</span>
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3.5 max-h-[58vh] overflow-y-auto">
        {activeTab === 'prompt' && (
          <>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <label
                  htmlFor={`plate-tailor-prompt-${plateTestKey}`}
                  className="font-sans font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Pre-Render Image Prompt
                </label>
                <span className="font-mono text-[11px] tabular-nums">
                  {draftPrompt.trim().length} chars
                </span>
              </div>
              <textarea
                id={`plate-tailor-prompt-${plateTestKey}`}
                data-testid={`visualizer-prompt-textarea-${plateTestKey}`}
                rows={4}
                value={draftPrompt}
                onChange={(e) => onDraftPromptChange(e.target.value)}
                placeholder="Describe subject, composition, lighting, materials, and atmosphere..."
                className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 px-3 py-2.5 font-serif text-sm leading-relaxed text-[#141413] dark:text-zinc-100 focus:outline-none focus:border-[#0D7A53]"
              />
            </div>

            {/* Active Linked Reference Tags (quick handle insertion) */}
            {references.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-sans text-zinc-500 dark:text-zinc-400">
                    Linked references (click to cite in prompt)
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('references')}
                    className="text-[11px] font-sans text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Manage
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {references.map((ref) => (
                    <span
                      key={ref.specimenId}
                      className="inline-flex items-center gap-1 rounded-md border border-black/12 dark:border-white/12 bg-white dark:bg-zinc-900 pl-2 pr-1 py-0.5 text-[11px] font-mono text-zinc-800 dark:text-zinc-200"
                    >
                      <button
                        type="button"
                        onClick={() => handleInsertHandle(ref.handle)}
                        title={`Insert ${ref.handle} into prompt`}
                        className="hover:text-[#0D7A53] dark:hover:text-emerald-400 cursor-pointer"
                      >
                        {ref.handle}
                      </button>
                      {onReferencesChange && (
                        <button
                          type="button"
                          onClick={() => handleRemoveReference(ref.specimenId)}
                          aria-label={`Remove ${ref.displayName || ref.handle}`}
                          className="p-0.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                        >
                          <X size={10} />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Dynamic Auto-Populated Refinement Suggestions */}
            <div className="space-y-2 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-sans font-medium text-zinc-600 dark:text-zinc-300">
                  Suggested refinements from prompt &amp; write-up
                </span>
                <button
                  type="button"
                  data-testid={`plate-tailor-refresh-suggestions-${plateTestKey}`}
                  onClick={() => setSuggestionSeed((s) => s + 1)}
                  className="inline-flex items-center gap-1 text-[11px] font-sans text-zinc-500 hover:text-[#0D7A53] dark:text-zinc-400 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                  title="Cycle refinement suggestions based on your prompt and copy"
                >
                  <RefreshCw size={10} />
                  <span>Refresh</span>
                </button>
              </div>
              <div
                data-testid={`plate-tailor-suggestions-${plateTestKey}`}
                className="grid grid-cols-1 sm:grid-cols-2 gap-1.5"
              >
                {dynamicSuggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleAppendDirective(item.directive)}
                    title={`${item.reason}\nAdds: “${item.directive}”`}
                    className="group flex items-start justify-between gap-2 text-left px-2.5 py-2 rounded-lg border border-black/12 dark:border-white/12 bg-white dark:bg-zinc-900 hover:border-[#0D7A53] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <span className="block text-[11.5px] font-sans font-medium text-[#141413] dark:text-zinc-100 truncate">
                        + {item.label}
                      </span>
                      <span className="block text-[10.5px] font-sans text-zinc-500 dark:text-zinc-400 line-clamp-1">
                        {item.reason}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 text-[9.5px] font-mono uppercase tracking-wider pt-0.5 ${SOURCE_CLASSES[item.source]}`}
                    >
                      {SOURCE_LABELS[item.source]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Subtle inline link to attach assets if none linked yet */}
            {references.length === 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-sans text-zinc-500 dark:text-zinc-400">
                <span>Anchor this plate with:</span>
                <button
                  type="button"
                  onClick={() => {
                    setRefSubTab('specimens');
                    setActiveTab('references');
                  }}
                  className="text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Specimens
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setRefSubTab('dolls');
                    setActiveTab('references');
                  }}
                  className="text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Doll Passports
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setRefSubTab('treatments');
                    setActiveTab('references');
                  }}
                  className="text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Image Treatments
                </button>
              </div>
            )}
          </>
        )}

        {activeTab === 'references' && (
          <div className="space-y-3">
            {/* Active bound references strip */}
            {references.length > 0 && (
              <div className="space-y-1.5 pb-2.5 border-b border-black/10 dark:border-white/10">
                <span className="block text-[11px] font-sans font-medium text-zinc-600 dark:text-zinc-300">
                  Attached to this plate ({references.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {references.map((ref) => {
                    const thumb = ref.thumbnailUrl?.trim() ? ref.thumbnailUrl.trim() : null;
                    return (
                      <div
                        key={ref.specimenId}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#0D7A53]/35 bg-[#E6F7F0]/60 dark:bg-[#0D7A53]/15 pl-1 pr-1.5 py-1 text-[11px] max-w-full"
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={ref.displayName || ref.handle}
                            className="w-5 h-5 rounded object-cover shrink-0 border border-black/10"
                          />
                        ) : (
                          <span className="w-5 h-5 rounded bg-black/5 dark:bg-white/10 flex items-center justify-center shrink-0">
                            {ref.kind === 'character' ? (
                              <UserRound size={11} className="text-[#0D7A53]" />
                            ) : (
                              <Archive size={11} className="text-[#0D7A53]" />
                            )}
                          </span>
                        )}
                        <span className="font-sans font-medium text-[#141413] dark:text-zinc-100 truncate max-w-[120px]">
                          {ref.displayName || ref.handle}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            handleInsertHandle(ref.handle);
                            setActiveTab('prompt');
                          }}
                          title={`Insert ${ref.handle} into prompt`}
                          className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer shrink-0"
                        >
                          +{ref.handle}
                        </button>
                        {onReferencesChange && (
                          <button
                            type="button"
                            onClick={() => handleRemoveReference(ref.specimenId)}
                            aria-label={`Detach ${ref.displayName || ref.handle}`}
                            className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer shrink-0"
                          >
                            <X size={11} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sub-filter tabs + Search */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 rounded-md border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 p-0.5">
                <button
                  type="button"
                  data-testid={`plate-tailor-reftab-specimens-${plateTestKey}`}
                  onClick={() => setRefSubTab('specimens')}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-sans font-medium transition-colors cursor-pointer ${
                    refSubTab === 'specimens'
                      ? 'bg-[#141413] text-white dark:bg-[#FAF8F5] dark:text-[#141413]'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <Archive size={11} />
                  <span>Specimens</span>
                </button>
                <button
                  type="button"
                  data-testid={`plate-tailor-reftab-dolls-${plateTestKey}`}
                  onClick={() => setRefSubTab('dolls')}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-sans font-medium transition-colors cursor-pointer ${
                    refSubTab === 'dolls'
                      ? 'bg-[#141413] text-white dark:bg-[#FAF8F5] dark:text-[#141413]'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <UserRound size={11} />
                  <span>Dolls</span>
                </button>
                <button
                  type="button"
                  data-testid={`plate-tailor-reftab-treatments-${plateTestKey}`}
                  onClick={() => setRefSubTab('treatments')}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-sans font-medium transition-colors cursor-pointer ${
                    refSubTab === 'treatments'
                      ? 'bg-[#141413] text-white dark:bg-[#FAF8F5] dark:text-[#141413]'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <Palette size={11} />
                  <span>Treatments</span>
                </button>
              </div>

              <div className="relative flex-1 min-w-[150px]">
                <Search
                  size={12}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                />
                <input
                  type="text"
                  value={refSearch}
                  onChange={(e) => setRefSearch(e.target.value)}
                  placeholder={`Filter ${refSubTab}...`}
                  className="w-full rounded-md border border-black/12 dark:border-white/12 bg-white dark:bg-zinc-900 pl-7 pr-2.5 py-1 text-xs font-sans text-[#141413] dark:text-zinc-100 focus:outline-none focus:border-[#0D7A53]"
                />
              </div>
            </div>

            {/* Sub-panel list */}
            {refSubTab === 'specimens' && (
              <div className="space-y-1.5">
                {filteredSpecimens.length === 0 ? (
                  <p className="py-6 text-center text-xs font-sans text-zinc-500 dark:text-zinc-400 border border-dashed border-black/15 dark:border-white/15 rounded-lg">
                    {specimens.length === 0
                      ? 'No items in your Specimen Cabinet yet. Save objects, garments, or textures to reference them here.'
                      : 'No specimens match your filter.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-1.5">
                    {filteredSpecimens.slice(0, 24).map((specimen) => {
                      const isLinked = attachedIds.has(specimen.id);
                      const thumb = resolveSpecimenThumb(specimen);
                      const builtRef = buildPlateReferenceFromSpecimen(specimen);
                      return (
                        <div
                          key={specimen.id}
                          className={`flex items-center justify-between gap-2.5 p-2 rounded-lg border transition-colors ${
                            isLinked
                              ? 'border-[#0D7A53] bg-[#E6F7F0]/45 dark:bg-[#0D7A53]/15'
                              : 'border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 hover:border-black/25 dark:hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={specimen.title}
                                className="w-10 h-10 rounded-md object-cover shrink-0 border border-black/10"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-md bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center shrink-0">
                                <Archive size={14} className="text-zinc-400" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-serif font-medium text-[#141413] dark:text-zinc-100 truncate">
                                  {specimen.title}
                                </span>
                                <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 shrink-0">
                                  {builtRef.handle}
                                </span>
                              </div>
                              <p className="text-[10.5px] font-sans text-zinc-500 dark:text-zinc-400 truncate">
                                {specimen.category || 'Specimen'}
                                {specimen.description ? ` · ${specimen.description}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (!isLinked && onReferencesChange) {
                                  onReferencesChange([...references, builtRef]);
                                }
                                handleInsertHandle(builtRef.handle);
                              }}
                              title={`Insert ${builtRef.handle} into prompt`}
                              className="px-2 py-1 rounded border border-black/12 dark:border-white/12 text-[10.5px] font-mono text-zinc-600 dark:text-zinc-300 hover:border-[#0D7A53] hover:text-[#0D7A53] cursor-pointer"
                            >
                              +Tag
                            </button>
                            <button
                              type="button"
                              disabled={!onReferencesChange}
                              onClick={() => handleToggleSpecimen(specimen)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-sans font-medium transition-colors cursor-pointer disabled:opacity-45 ${
                                isLinked
                                  ? 'bg-[#0D7A53] text-white'
                                  : 'bg-[#141413] text-white dark:bg-[#FAF8F5] dark:text-[#141413]'
                              }`}
                            >
                              {isLinked ? <Check size={11} /> : <Plus size={11} />}
                              <span>{isLinked ? 'Linked' : 'Attach'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {refSubTab === 'dolls' && (
              <div className="space-y-1.5">
                {filteredDolls.length === 0 ? (
                  <p className="py-6 text-center text-xs font-sans text-zinc-500 dark:text-zinc-400 border border-dashed border-black/15 dark:border-white/15 rounded-lg">
                    {dolls.length === 0
                      ? 'No Doll Passports saved yet. Create a character passport to preserve likeness across plates.'
                      : 'No Doll Passports match your filter.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-1.5">
                    {filteredDolls.slice(0, 24).map((doll) => {
                      const isLinked = attachedIds.has(doll.id);
                      const thumb = resolveDollThumb(doll);
                      const builtRef = buildPlateReferenceFromDoll(doll);
                      const traitsPreview = Array.isArray(doll.appearanceTraits)
                        ? doll.appearanceTraits.slice(0, 3).join(', ')
                        : '';
                      return (
                        <div
                          key={doll.id}
                          className={`flex items-center justify-between gap-2.5 p-2 rounded-lg border transition-colors ${
                            isLinked
                              ? 'border-[#0D7A53] bg-[#E6F7F0]/45 dark:bg-[#0D7A53]/15'
                              : 'border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 hover:border-black/25 dark:hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={doll.name}
                                className="w-10 h-10 rounded-md object-cover shrink-0 border border-black/10"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-md bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center shrink-0">
                                <UserRound size={14} className="text-zinc-400" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-serif font-medium text-[#141413] dark:text-zinc-100 truncate">
                                  {doll.name}
                                </span>
                                <span className="text-[10px] font-mono text-amber-700 dark:text-amber-400 shrink-0">
                                  {builtRef.handle}
                                </span>
                              </div>
                              <p className="text-[10.5px] font-sans text-zinc-500 dark:text-zinc-400 truncate">
                                {traitsPreview || 'Doll Passport likeness & continuity'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (!isLinked && onReferencesChange) {
                                  onReferencesChange([...references, builtRef]);
                                }
                                handleInsertHandle(builtRef.handle);
                              }}
                              title={`Insert ${builtRef.handle} into prompt`}
                              className="px-2 py-1 rounded border border-black/12 dark:border-white/12 text-[10.5px] font-mono text-zinc-600 dark:text-zinc-300 hover:border-[#0D7A53] hover:text-[#0D7A53] cursor-pointer"
                            >
                              +@Tag
                            </button>
                            <button
                              type="button"
                              disabled={!onReferencesChange}
                              onClick={() => handleToggleDoll(doll)}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-sans font-medium transition-colors cursor-pointer disabled:opacity-45 ${
                                isLinked
                                  ? 'bg-[#0D7A53] text-white'
                                  : 'bg-[#141413] text-white dark:bg-[#FAF8F5] dark:text-[#141413]'
                              }`}
                            >
                              {isLinked ? <Check size={11} /> : <Plus size={11} />}
                              <span>{isLinked ? 'Linked' : 'Attach'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {refSubTab === 'treatments' && (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => onTreatmentChange?.('__inherit__')}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    selectedTreatmentValue === '__inherit__'
                      ? 'border-[#0D7A53] bg-[#E6F7F0]/50 dark:bg-[#0D7A53]/15'
                      : 'border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 hover:border-black/25'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-xs font-sans font-medium text-[#141413] dark:text-zinc-100">
                      Inherit Edition Look
                    </span>
                    <span className="block text-[10.5px] font-sans text-zinc-500 dark:text-zinc-400 truncate">
                      {inheritedTreatmentLabel || 'Follows edition or account default treatment'}
                    </span>
                  </div>
                  {selectedTreatmentValue === '__inherit__' && (
                    <Check size={14} className="text-[#0D7A53] shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onTreatmentChange?.('__untreated__')}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    selectedTreatmentValue === '__untreated__'
                      ? 'border-[#0D7A53] bg-[#E6F7F0]/50 dark:bg-[#0D7A53]/15'
                      : 'border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 hover:border-black/25'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-xs font-sans font-medium text-[#141413] dark:text-zinc-100">
                      Untreated (Raw Plate)
                    </span>
                    <span className="block text-[10.5px] font-sans text-zinc-500 dark:text-zinc-400">
                      Bypass post-render image treatment pass for this plate
                    </span>
                  </div>
                  {selectedTreatmentValue === '__untreated__' && (
                    <Check size={14} className="text-[#0D7A53] shrink-0" />
                  )}
                </button>

                <div className="grid grid-cols-1 gap-1.5 pt-1">
                  {filteredTreatments.map((treatment) => {
                    const isSelected = selectedTreatmentValue === treatment.id;
                    const palette = Array.isArray(treatment.palette)
                      ? treatment.palette.slice(0, 4)
                      : [];
                    return (
                      <button
                        key={treatment.id}
                        type="button"
                        onClick={() => onTreatmentChange?.(treatment.id)}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#0D7A53] bg-[#E6F7F0]/50 dark:bg-[#0D7A53]/15'
                            : 'border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 hover:border-black/25'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-serif font-medium text-[#141413] dark:text-zinc-100 truncate">
                              {treatment.name}
                            </span>
                            {palette.length > 0 && (
                              <span className="inline-flex items-center gap-0.5 shrink-0">
                                {palette.map((hex, i) => (
                                  <span
                                    key={`${treatment.id}-${hex}-${i}`}
                                    className="w-2.5 h-2.5 rounded-full border border-black/15"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </span>
                            )}
                          </div>
                          {treatment.description && (
                            <span className="block text-[10.5px] font-sans text-zinc-500 dark:text-zinc-400 line-clamp-1">
                              {treatment.description}
                            </span>
                          )}
                        </div>
                        {isSelected && <Check size={14} className="text-[#0D7A53] shrink-0" />}
                      </button>
                    );
                  })}
                  {filteredTreatments.length === 0 && (
                    <p className="py-4 text-center text-xs font-sans text-zinc-500 dark:text-zinc-400">
                      No image treatments match your filter.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'writeup' && (
          <div className="space-y-3">
            <div className="space-y-1">
              <label
                htmlFor={`plate-tailor-headline-${plateTestKey}`}
                className="block text-xs font-sans font-medium text-zinc-800 dark:text-zinc-200"
              >
                Headline
              </label>
              <input
                id={`plate-tailor-headline-${plateTestKey}`}
                data-testid={`plate-tailor-headline-input-${plateTestKey}`}
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 px-3 py-2 font-serif text-sm text-[#141413] dark:text-zinc-100 focus:outline-none focus:border-[#0D7A53]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`plate-tailor-subhead-${plateTestKey}`}
                className="block text-xs font-sans font-medium text-zinc-800 dark:text-zinc-200"
              >
                Subhead / Deck
              </label>
              <input
                id={`plate-tailor-subhead-${plateTestKey}`}
                data-testid={`plate-tailor-subhead-input-${plateTestKey}`}
                type="text"
                value={subhead}
                onChange={(e) => setSubhead(e.target.value)}
                placeholder="Optional subhead or epigraph..."
                className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 px-3 py-2 font-serif italic text-sm text-[#141413] dark:text-zinc-100 focus:outline-none focus:border-[#0D7A53]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`plate-tailor-body-${plateTestKey}`}
                className="block text-xs font-sans font-medium text-zinc-800 dark:text-zinc-200"
              >
                {writeUp?.bodyCopyLabel || 'Plate Write-Up'}
              </label>
              <textarea
                id={`plate-tailor-body-${plateTestKey}`}
                data-testid={`plate-tailor-body-textarea-${plateTestKey}`}
                rows={4}
                value={bodyCopy}
                onChange={(e) => setBodyCopy(e.target.value)}
                placeholder="Refine the editorial narrative for this plate..."
                className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 px-3 py-2 font-serif text-sm leading-relaxed text-[#141413] dark:text-zinc-100 focus:outline-none focus:border-[#0D7A53]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setSuggestionSeed(0);
                setActiveTab('prompt');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-sans font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <Sparkles size={12} />
              <span>Suggest prompt cues from this copy →</span>
            </button>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-black/10 dark:border-white/10 bg-[#F4F0E8]/80 dark:bg-zinc-900/80 rounded-b-2xl">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid={`visualizer-prompt-generate-btn-${plateTestKey}`}
            disabled={isRendering || !draftPrompt.trim()}
            onClick={handleRender}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#141413] dark:bg-[#FAF8F5] hover:bg-[#0D7A53] dark:hover:bg-[#34D399] text-white dark:text-[#141413] text-xs font-sans font-semibold transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            {isRendering ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            <span>{hasExistingImage ? 'Re-render Plate' : 'Render Plate'}</span>
          </button>

          <button
            type="button"
            data-testid={`visualizer-prompt-save-btn-${plateTestKey}`}
            disabled={!draftPrompt.trim()}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-950 hover:border-[#0D7A53] text-xs font-sans font-medium text-zinc-900 dark:text-zinc-100 transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            {savedFeedback ? (
              <>
                <Check size={12} className="text-[#0D7A53]" />
                <span>Saved</span>
              </>
            ) : (
              <span>Save Draft</span>
            )}
          </button>
        </div>

        {onOpenFullStudio && (
          <button
            type="button"
            data-testid={`plate-tailor-open-full-studio-${plateTestKey}`}
            onClick={() => {
              onClose();
              onOpenFullStudio();
            }}
            className="inline-flex items-center gap-1 text-xs font-sans font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
          >
            <span>Full Studio</span>
            <ExternalLink size={11} />
          </button>
        )}
      </div>
    </div>,
    document.body
  );
};

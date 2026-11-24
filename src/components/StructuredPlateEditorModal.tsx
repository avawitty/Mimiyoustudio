import React, { useState, useMemo } from 'react';
import {
  ZinePage,
  PlateReference,
  PlateReferenceUsage,
  PlateReferenceStrength,
  RegenerationScope,
  NoveltyThreshold,
  PlateTextRevision,
  PlateImageCandidate,
  Specimen,
  TreatmentRecipe,
} from '../types';
import {
  searchSpecimensForMention,
  searchScryTagsForMention,
  ScryTagOption,
} from '../utils/referenceCompiler';
import {
  getLocalSpecimens,
  getLocalAnchors,
  getLocalTreatmentRecipes,
  getLocalDolls,
} from '../services/localArchive';
import {
  buildStarTagCatalog,
  resolveStarTagsForScene,
  StarTagCatalogItem,
} from '../utils/starTagLedger';
import { CANONICAL_TREATMENT_SETS } from '../utils/editorialIntelligence';
import { buildAuthenticatedAiHeaders } from '../services/commerceClient';
import { readIsolatedGeminiByokKey } from '../services/geminiService';
import { useUser } from '../contexts/UserContext';
import {
  Edit3,
  Save,
  X,
  Sparkles,
  Check,
  AtSign,
  Hash,
  Asterisk,
  ShieldCheck,
  Image as ImageIcon,
  FileText,
  Sliders,
  Loader2,
  RotateCcw,
} from 'lucide-react';

interface StructuredPlateEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  page: ZinePage;
  pageIndex: number;
  zineId?: string;
  zineTitle?: string;
  zineSeedPrompt?: string;
  onSavePage: (updatedPage: ZinePage, revisionNote: string) => void;
}

const LAYOUT_OPTIONS: { id: ZinePage['layoutType']; label: string; desc: string }[] = [
  { id: 'editorial-spread', label: 'Editorial Spread', desc: 'Asymmetric 50/50 visual and prose' },
  { id: 'full-bleed-image', label: 'Full Bleed Plate', desc: 'Dominant hero plate with caption' },
  { id: 'minimal-script', label: 'Minimal Epigraph', desc: 'Generous margins with single centered thought' },
  { id: 'two-column-text', label: 'Two-Column Prose', desc: 'Academic definition and textual analysis' },
  { id: 'split-image-text', label: 'Split Horizon', desc: 'Stacked plate and horizontal reflection' },
  { id: 'museum-label', label: 'Museum Tombstone', desc: 'Accession card with structured plaque' },
];

export const StructuredPlateEditorModal: React.FC<StructuredPlateEditorModalProps> = ({
  isOpen,
  onClose,
  page,
  pageIndex,
  zineId = 'zine_active',
  zineTitle = 'THE THRESHOLD OF OBSOLESCENCE',
  zineSeedPrompt = '',
  onSavePage,
}) => {
  const { user, profile } = useUser();
  const activeUid = user?.uid || profile?.uid || 'ghost_user';
  const [headline, setHeadline] = useState(page.headline || 'THE THRESHOLD OF OBSOLESCENCE');
  const [subhead, setSubhead] = useState(page.subhead || '');
  const [bodyCopy, setBodyCopy] = useState(page.bodyCopy || '');
  const [platePrompt, setPlatePrompt] = useState(
    page.imagePrompt ||
      'Examine the tension between brutalist stone permanence and ephemeral digital presence. Reference @Mimi_001 and @LimestoneMonolith against #BrutalistThreshold *honed-travertine.'
  );
  const [originalMediaUrl, setOriginalMediaUrl] = useState(page.originalMediaUrl || '');
  const [layoutType, setLayoutType] = useState<ZinePage['layoutType']>(
    page.layoutType || 'editorial-spread'
  );
  const [primarySubstrate, setPrimarySubstrate] = useState(page.tactileLedger?.primarySubstrate || '');
  const [hardwareOrFinishes, setHardwareOrFinishes] = useState(page.tactileLedger?.hardwareOrFinishes || '');
  const [treatmentOverride, setTreatmentOverride] = useState<TreatmentRecipe | null>(
    page.treatmentOverride || null
  );

  // @ Specimen References & # Scry Tags
  const [references, setReferences] = useState<PlateReference[]>(() => {
    if (page.references && page.references.length > 0) return page.references;
    return [
      {
        specimenId: 'doll_001_mimi',
        handle: 'Mimi_001',
        displayName: 'Mimi_001 Doll',
        kind: 'character',
        sourceChamber: 'cabinet',
        usage: ['text'],
        strength: 'balanced',
      },
      {
        specimenId: 'spec_limestone_monolith',
        handle: 'LimestoneMonolith',
        displayName: 'Honed Roman Limestone Monolith',
        kind: 'object',
        sourceChamber: 'cabinet',
        usage: ['text', 'style'],
        strength: 'subtle',
      },
    ];
  });
  const [scryTags, setScryTags] = useState<string[]>(['BrutalistThreshold']);

  // Mention Autocomplete Popup State (@ Specimen, # Scry, * Name-Tag Ledger)
  const [mentionTrigger, setMentionTrigger] = useState<'@' | '#' | '*' | null>(null);
  const [mentionQuery, setMentionQuery] = useState('');
  const [chamberFilter, setChamberFilter] = useState<'all' | 'cabinet' | 'wardrobe' | 'pocket'>('all');
  const [expandedRefId, setExpandedRefId] = useState<string | null>(null);

  // Regeneration Controls (matching reference screenshot IMG_5058)
  const [scope, setScope] = useState<RegenerationScope>('plate');
  const [novelty, setNovelty] = useState<NoveltyThreshold>('medium');
  const [preserveApprovedQuotes, setPreserveApprovedQuotes] = useState<boolean>(true);

  // Candidate State (Candidate-First Flow: Edit -> Generate Candidate -> Compare & Approve)
  const [isGeneratingText, setIsGeneratingText] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [textCandidate, setTextCandidate] = useState<PlateTextRevision | null>(null);
  const [imageCandidate, setImageCandidate] = useState<PlateImageCandidate | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const matchingSpecimens = useMemo(
    () => searchSpecimensForMention(mentionQuery, activeUid, chamberFilter),
    [mentionQuery, activeUid, chamberFilter]
  );

  const matchingScryTags = useMemo(
    () => searchScryTagsForMention(mentionQuery, activeUid),
    [mentionQuery, activeUid]
  );

  const availableTreatments = useMemo(() => {
    const saved = getLocalTreatmentRecipes(activeUid).filter(
      (r) => r.status !== 'archived'
    );
    const custom = saved.filter(
      (r) => !CANONICAL_TREATMENT_SETS.some((c) => c.id === r.id)
    );
    return [...custom, ...CANONICAL_TREATMENT_SETS];
  }, [isOpen, activeUid]);

  const starTagCatalog = useMemo(
    () =>
      buildStarTagCatalog({
        specimens: getLocalSpecimens(activeUid),
        anchors: getLocalAnchors(activeUid),
        recipes: getLocalTreatmentRecipes(activeUid),
        dolls: getLocalDolls(activeUid),
      }),
    [isOpen, activeUid]
  );

  const matchingStarItems = useMemo(() => {
    const q = mentionQuery.replace(/^\*+/, '').toLowerCase();
    return starTagCatalog.filter(
      (item) =>
        !q ||
        item.starTag.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [starTagCatalog, mentionQuery]);

  const resolvedStarScene = useMemo(
    () => resolveStarTagsForScene(platePrompt, starTagCatalog),
    [platePrompt, starTagCatalog]
  );

  if (!isOpen) return null;

  const handlePromptChange = (val: string) => {
    setPlatePrompt(val);
    // Detect trailing @word, #word, or *word for floating mention popup
    const atMatch = val.match(/(?:^|\s)@([a-zA-Z0-9_-]*)$/);
    const hashMatch = val.match(/(?:^|\s)#([a-zA-Z0-9_-]*)$/);
    const starMatch = val.match(/(?:^|\s)\*([a-zA-Z0-9_-]*)$/);
    if (atMatch) {
      setMentionTrigger('@');
      setMentionQuery(atMatch[1] || '');
    } else if (hashMatch) {
      setMentionTrigger('#');
      setMentionQuery(hashMatch[1] || '');
    } else if (starMatch) {
      setMentionTrigger('*');
      setMentionQuery(starMatch[1] || '');
    } else if (mentionTrigger) {
      setMentionTrigger(null);
      setMentionQuery('');
    }
  };

  const handleSelectStarItem = (item: StarTagCatalogItem) => {
    const updatedPrompt = platePrompt.match(/(?:^|\s)\*([a-zA-Z0-9_-]*)$/)
      ? platePrompt.replace(/\*([a-zA-Z0-9_-]*)$/, `${item.starTag} `)
      : `${platePrompt.trim()} ${item.starTag} `;
    setPlatePrompt(updatedPrompt);
    setMentionTrigger(null);
    setMentionQuery('');
  };

  const handleSelectSpecimen = (spec: Specimen) => {
    // Replace trailing @query in prompt if present, or append @Handle
    const updatedPrompt = platePrompt.match(/(?:^|\s)@([a-zA-Z0-9_-]*)$/)
      ? platePrompt.replace(/@([a-zA-Z0-9_-]*)$/, `@${spec.handle} `)
      : `${platePrompt.trim()} @${spec.handle} `;
    setPlatePrompt(updatedPrompt);

    if (!references.some((r) => r.handle.toLowerCase() === spec.handle.toLowerCase())) {
      setReferences((prev) => [
        ...prev,
        {
          specimenId: spec.id,
          handle: spec.handle,
          displayName: spec.displayName,
          kind: spec.kind,
          sourceChamber: spec.sourceChamber,
          thumbnailUrl: spec.referenceImages?.[0]?.url,
          usage: spec.kind === 'garment' ? ['text', 'image', 'style'] : ['text', 'style'],
          strength: 'balanced',
        },
      ]);
    }
    setMentionTrigger(null);
    setMentionQuery('');
  };

  const handleSelectScryTag = (tagOpt: ScryTagOption) => {
    const updatedPrompt = platePrompt.match(/(?:^|\s)#([a-zA-Z0-9_-]*)$/)
      ? platePrompt.replace(/#([a-zA-Z0-9_-]*)$/, `#${tagOpt.tag} `)
      : `${platePrompt.trim()} #${tagOpt.tag} `;
    setPlatePrompt(updatedPrompt);

    if (!scryTags.includes(tagOpt.tag)) {
      setScryTags((prev) => [...prev, tagOpt.tag]);
    }
    setMentionTrigger(null);
    setMentionQuery('');
  };

  const handleToggleRefUsage = (specimenId: string, usageType: PlateReferenceUsage) => {
    setReferences((prev) =>
      prev.map((r) => {
        if (r.specimenId !== specimenId) return r;
        const exists = r.usage.includes(usageType);
        const nextUsage: PlateReferenceUsage[] = exists
          ? r.usage.filter((u) => u !== usageType)
          : [...r.usage, usageType];
        return {
          ...r,
          usage: nextUsage.length > 0 ? nextUsage : ['text'],
        };
      })
    );
  };

  const handleCycleRefStrength = (specimenId: string) => {
    const order: PlateReferenceStrength[] = ['subtle', 'balanced', 'strong'];
    setReferences((prev) =>
      prev.map((r) => {
        if (r.specimenId !== specimenId) return r;
        const nextIdx = (order.indexOf(r.strength) + 1) % order.length;
        return { ...r, strength: order[nextIdx] };
      })
    );
  };

  const handleRemoveRef = (specimenId: string) => {
    setReferences((prev) => prev.filter((r) => r.specimenId !== specimenId));
  };

  const handleRemoveScryTag = (tag: string) => {
    setScryTags((prev) => prev.filter((t) => t !== tag));
  };

  // Action 1: Save Prompt Only (Does NOT regenerate text or image)
  const handleSavePromptOnly = () => {
    const updated: ZinePage = {
      ...page,
      headline: headline.trim(),
      subhead: subhead.trim(),
      bodyCopy: bodyCopy.trim(),
      imagePrompt: platePrompt.trim(),
      originalMediaUrl: originalMediaUrl.trim() || page.originalMediaUrl,
      layoutType,
      references,
      treatmentOverride,
      textRevisions: page.textRevisions || [],
      imageCandidates: page.imageCandidates || [],
      tactileLedger: primarySubstrate.trim() || hardwareOrFinishes.trim() ? {
        primarySubstrate: primarySubstrate.trim() || page.tactileLedger?.primarySubstrate || 'Uncoated porcelain stock 300gsm',
        hardwareOrFinishes: hardwareOrFinishes.trim() || page.tactileLedger?.hardwareOrFinishes || 'Stepped reveal joinery',
        sensoryProperties: page.tactileLedger?.sensoryProperties || ['porous tactile surface', 'monastic quietude']
      } : page.tactileLedger,
    };
    onSavePage(
      updated,
      `Saved Plate 0${pageIndex + 1} Prompt & @References (${references.map((r) => `@${r.handle}`).join(', ') || 'none'})`
    );
    onClose();
  };

  // Action 2: Regenerate Text Only (Keeps existing approved image untouched!)
  const handleRegenerateTextOnly = async () => {
    setIsGeneratingText(true);
    setStatusMessage(null);
    try {
      const customApiKey = readIsolatedGeminiByokKey();
      const resp = await fetch(
        `/api/zines/${encodeURIComponent(zineId)}/plates/plate_0${pageIndex + 1}/regenerate-text`,
        {
          method: 'POST',
          headers: await buildAuthenticatedAiHeaders(customApiKey),
          body: JSON.stringify({
            prompt: resolvedStarScene.enrichedPrompt,
            references,
            scryTags,
            scope,
            novelty,
            preserveApprovedQuotes,
            currentPage: { headline, subhead, bodyCopy },
            zineTitle,
            zineSeedPrompt,
            ...(customApiKey ? { customApiKey } : {}),
          }),
        }
      );
      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(errBody?.error || 'Failed to generate candidate text revision.');
      }
      const candidate: PlateTextRevision = await resp.json();
      setTextCandidate(candidate);
      setStatusMessage(
        'Generated candidate text revision. Existing approved plate image was preserved unchanged.'
      );
    } catch (err: any) {
      setStatusMessage(err?.message || 'Error generating text candidate.');
    } finally {
      setIsGeneratingText(false);
    }
  };

  // Approve Candidate Text Revision
  const handleApproveTextCandidate = () => {
    if (!textCandidate) return;
    const approvedRev: PlateTextRevision = {
      ...textCandidate,
      status: 'approved',
    };
    const nextHeadline = approvedRev.generatedTitle || headline;
    const nextSubhead = approvedRev.generatedSubhead || subhead;
    const nextBody = approvedRev.generatedBody || bodyCopy;

    setHeadline(nextHeadline);
    setSubhead(nextSubhead);
    setBodyCopy(nextBody);
    setTextCandidate(null);

    const updated: ZinePage = {
      ...page,
      headline: nextHeadline,
      subhead: nextSubhead,
      bodyCopy: nextBody,
      imagePrompt: platePrompt.trim(),
      // Crucial guarantee: preserve approved image untouched during text regeneration
      originalMediaUrl: originalMediaUrl || page.originalMediaUrl,
      layoutType,
      references,
      treatmentOverride,
      textRevisions: [approvedRev, ...(page.textRevisions || [])],
    };
    onSavePage(
      updated,
      `Approved Plate 0${pageIndex + 1} Text Revision [${scope.toUpperCase()} · ${novelty}]`
    );
    setStatusMessage('Approved text revision applied to plate.');
  };

  // Action 3: Regenerate Image Candidate
  const handleRegenerateImageCandidate = async () => {
    setIsGeneratingImage(true);
    setStatusMessage(null);
    try {
      const customApiKey = readIsolatedGeminiByokKey();
      const resp = await fetch(
        `/api/zines/${encodeURIComponent(zineId)}/plates/plate_0${pageIndex + 1}/regenerate-image`,
        {
          method: 'POST',
          headers: await buildAuthenticatedAiHeaders(customApiKey),
          body: JSON.stringify({
            prompt: resolvedStarScene.enrichedPrompt,
            references,
            scryTags,
            aspectRatio: '3:4',
            headline,
          }),
        }
      );
      if (!resp.ok) {
        throw new Error('Failed to generate image candidate.');
      }
      const candidate: PlateImageCandidate = await resp.json();
      setImageCandidate(candidate);
      setStatusMessage(
        'Generated image candidate. Compare below and approve to replace the current plate artwork.'
      );
    } catch (err: any) {
      setStatusMessage(err?.message || 'Error generating image candidate.');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleApproveImageCandidate = () => {
    if (!imageCandidate) return;
    const approvedImg: PlateImageCandidate = {
      ...imageCandidate,
      status: 'approved',
    };
    setOriginalMediaUrl(approvedImg.imageUrl);
    setImageCandidate(null);
    const updated: ZinePage = {
      ...page,
      headline: headline.trim(),
      subhead: subhead.trim(),
      bodyCopy: bodyCopy.trim(),
      imagePrompt: platePrompt.trim(),
      originalMediaUrl: approvedImg.imageUrl,
      layoutType,
      references,
      treatmentOverride,
      imageCandidates: [approvedImg, ...(page.imageCandidates || [])],
    };
    onSavePage(updated, `Approved Plate 0${pageIndex + 1} Image Candidate`);
    setStatusMessage('Approved image candidate applied to plate.');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="structured-editor-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-3xl bg-[#F4F0E8] text-[#141414] rounded-2xl p-6 sm:p-8 shadow-2xl border border-black/15 space-y-6 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Plate Editor"
          className="absolute top-5 right-5 w-8 h-8 rounded-full border border-black/15 flex items-center justify-center text-zinc-600 hover:text-black hover:border-black/40 transition-colors"
        >
          <X size={15} />
        </button>

        {/* Header matching IMG_5058 */}
        <div className="space-y-1.5 border-b border-black/15 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <h2
              id="structured-editor-title"
              className="font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.16em] text-[#141413]"
            >
              PLATE 0{pageIndex + 1} — {headline || 'THE THRESHOLD OF OBSOLESCENCE'}
            </h2>
            <span className="font-mono text-[11px] text-zinc-600">
              Existing approved image will remain unchanged during text regeneration.
            </span>
          </div>
        </div>

        {/* Plate Prompt with @Specimen, #Scry & *Name-Tag Autocomplete */}
        <div className="space-y-2 relative">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="plate-direction-textarea"
              className="block font-sans text-xs font-semibold text-zinc-800"
            >
              Plate Prompt (<code className="font-mono text-[#0D7A53]">*</code> for Specimen Boxes / Markers / Asset Themes, <code className="font-mono text-[#0D7A53]">@</code> for Specimen, <code className="font-mono text-[#0D7A53]">#</code> for Scry)
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMentionTrigger(mentionTrigger === '*' ? null : '*');
                  setMentionQuery('');
                }}
                className="px-2.5 py-1 rounded-md border border-[#109E6C]/45 bg-[#E6F7F0] hover:bg-white font-mono text-[10px] font-bold text-[#0D7A53] flex items-center gap-1 transition-colors"
              >
                <Asterisk size={11} className="text-[#0D7A53]" />
                <span>+ *Tag (Specimen / Marker / Theme)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMentionTrigger(mentionTrigger === '@' ? null : '@');
                  setMentionQuery('');
                }}
                className="px-2.5 py-1 rounded-md border border-black/15 bg-white/80 hover:bg-white font-mono text-[10px] font-semibold text-zinc-800 flex items-center gap-1 transition-colors"
              >
                <AtSign size={11} className="text-[#0D7A53]" />
                <span>+ @Specimen</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMentionTrigger(mentionTrigger === '#' ? null : '#');
                  setMentionQuery('');
                }}
                className="px-2.5 py-1 rounded-md border border-black/15 bg-white/80 hover:bg-white font-mono text-[10px] font-semibold text-zinc-800 flex items-center gap-1 transition-colors"
              >
                <Hash size={11} className="text-[#0D7A53]" />
                <span>+ #Scry</span>
              </button>
            </div>
          </div>

          <textarea
            id="plate-direction-textarea"
            rows={3}
            value={platePrompt}
            onChange={(e) => handlePromptChange(e.target.value)}
            placeholder="Examine the tension between brutalist stone permanence and ephemeral digital presence. Reference *honed-travertine, *imperial-green, @Mimi_001 and @LimestoneMonolith against #BrutalistThreshold."
            className="w-full px-4 py-3 rounded-xl bg-[#FAF8F5] border border-black/20 font-serif text-base text-zinc-900 focus:outline-none focus:border-[#141413] leading-relaxed"
          />

          {/* Floating * Name-Tag Specimen Box / Semantic Marker / Asset Theme Autocomplete Popup */}
          {mentionTrigger === '*' && (
            <div
              role="listbox"
              aria-label="*Name-Tag Specimen Box & Semantic Marker Autocomplete"
              className="z-30 mt-1 w-full rounded-2xl bg-[#FAF8F5] border border-[#109E6C]/50 shadow-xl p-3 space-y-2.5 animate-in fade-in duration-150"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#0D7A53] flex items-center gap-1.5">
                  <ShieldCheck size={12} />
                  <span>*NAME-TAG CRYPTOGRAPHIC LEDGER INDEX ({matchingStarItems.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMentionTrigger(null)}
                  aria-label="Close *Tag Mention Popup"
                  className="p-1 text-zinc-500 hover:text-black"
                >
                  <X size={12} />
                </button>
              </div>

              <input
                type="text"
                value={mentionQuery}
                onChange={(e) => setMentionQuery(e.target.value)}
                placeholder="Filter by *name-tag (e.g. *honed-travertine, *imperial-green, *mimi-brand-mark)..."
                className="w-full px-3 py-1.5 rounded-lg bg-white border border-black/15 font-mono text-xs text-zinc-800 focus:outline-none"
              />

              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {matchingStarItems.map((item) => (
                  <button
                    key={`${item.kind}_${item.id}`}
                    type="button"
                    onClick={() => handleSelectStarItem(item)}
                    className="w-full p-2 rounded-xl bg-white hover:bg-[#E6F7F0] border border-black/10 hover:border-[#109E6C] flex items-center justify-between gap-3 text-left transition-all"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-9 h-9 rounded-lg object-cover border border-black/10 shrink-0 bg-zinc-900"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-[#0D7A53]">
                            {item.starTag}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-black/5 font-mono text-[8px] uppercase tracking-wider text-zinc-700">
                            {item.kind === 'specimen' ? 'specimen box' : item.kind.replace('_', ' ')}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#E6F7F0] font-mono text-[8px] uppercase tracking-wider text-[#0D7A53]">
                            {item.ledger.ledgerId}
                          </span>
                        </div>
                        <p className="font-serif italic text-xs text-zinc-600 truncate">
                          {item.title} — {item.description}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] shrink-0">
                      Add * →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Floating @ Specimen Mention Autocomplete Popup */}
          {mentionTrigger === '@' && (
            <div
              role="listbox"
              aria-label="Specimen Reference Autocomplete"
              className="z-30 mt-1 w-full rounded-2xl bg-[#FAF8F5] border border-black/20 shadow-xl p-3 space-y-2.5 animate-in fade-in duration-150"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#0D7A53]">
                  @ SPECIMEN REFERENCE INDEX ({matchingSpecimens.length})
                </span>
                <div className="flex items-center gap-1">
                  {(['all', 'cabinet', 'wardrobe', 'pocket'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setChamberFilter(ch)}
                      className={`px-2 py-0.5 rounded font-mono text-[9px] uppercase tracking-wider ${
                        chamberFilter === ch
                          ? 'bg-[#141413] text-white'
                          : 'bg-black/5 text-zinc-600 hover:text-black'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setMentionTrigger(null)}
                    aria-label="Close Mention Popup"
                    className="ml-1 p-1 text-zinc-500 hover:text-black"
                  >
                    <X size={12} />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={mentionQuery}
                onChange={(e) => setMentionQuery(e.target.value)}
                placeholder="Filter by @handle, wardrobe garment, pocket plate, or cabinet specimen..."
                className="w-full px-3 py-1.5 rounded-lg bg-white border border-black/15 font-mono text-xs text-zinc-800 focus:outline-none"
              />

              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {matchingSpecimens.map((spec) => (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => handleSelectSpecimen(spec)}
                    className="w-full p-2 rounded-xl bg-white hover:bg-[#E6F7F0] border border-black/10 hover:border-[#109E6C] flex items-center justify-between gap-3 text-left transition-all"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {spec.referenceImages?.[0]?.url && (
                        <img
                          src={spec.referenceImages[0].url}
                          alt={spec.displayName}
                          className="w-9 h-9 rounded-lg object-cover border border-black/10 shrink-0 bg-zinc-100"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-[#141413]">
                            @{spec.handle}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-black/5 font-mono text-[8px] uppercase tracking-wider text-zinc-700">
                            {spec.sourceChamber}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#E6F7F0] font-mono text-[8px] uppercase tracking-wider text-[#0D7A53]">
                            {spec.kind}
                          </span>
                        </div>
                        <p className="font-serif italic text-xs text-zinc-600 truncate">
                          {spec.displayName} — {spec.summary}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] shrink-0">
                      Bind →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Floating # Scry Tag Autocomplete Popup */}
          {mentionTrigger === '#' && (
            <div
              role="listbox"
              aria-label="Scry Tag Autocomplete"
              className="z-30 mt-1 w-full rounded-2xl bg-[#FAF8F5] border border-black/20 shadow-xl p-3 space-y-2 animate-in fade-in duration-150"
            >
              <div className="flex items-center justify-between border-b border-black/10 pb-1.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#0D7A53]">
                  # SCRY THEMATIC LINEAGES ({matchingScryTags.length})
                </span>
                <button
                  type="button"
                  onClick={() => setMentionTrigger(null)}
                  className="p-1 text-zinc-500 hover:text-black"
                >
                  <X size={12} />
                </button>
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {matchingScryTags.map((tg) => (
                  <button
                    key={tg.id}
                    type="button"
                    onClick={() => handleSelectScryTag(tg)}
                    className="w-full p-2 rounded-xl bg-white hover:bg-[#E6F7F0] border border-black/10 flex items-center justify-between text-left"
                  >
                    <div>
                      <span className="font-mono text-xs font-bold text-[#141413]">
                        #{tg.tag}
                      </span>
                      <span className="ml-2 font-mono text-[9px] uppercase text-zinc-500">
                        {tg.category}
                      </span>
                      <p className="font-serif italic text-xs text-zinc-600">
                        {tg.description}
                      </p>
                    </div>
                    <span className="font-mono text-[9px] uppercase text-[#0D7A53]">
                      Add #
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* @ Specimen Cabinet, # Scry & * Name-Tag Ledger References Chips */}
        <div className="space-y-2">
          <span className="block font-sans text-xs font-semibold text-zinc-800">
            * Name-Tag Cryptographic Ledger · @ Specimen Cabinet · # Scry References
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {resolvedStarScene.matchedItems.map((item) => (
              <div
                key={`star_${item.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E6F7F0] border border-[#109E6C]/45 text-xs font-mono text-[#0D7A53]"
              >
                <ShieldCheck size={11} />
                <span className="font-bold">{item.starTag}</span>
                <span className="text-zinc-600 text-[10px]">
                  ({item.ledger.ledgerId})
                </span>
              </div>
            ))}
            {references.map((ref) => {
              const isExpanded = expandedRefId === ref.specimenId;
              return (
                <div
                  key={ref.specimenId}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E5DEC9] border border-black/15 text-xs font-mono text-[#141413]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedRefId(isExpanded ? null : ref.specimenId)
                    }
                    title="Click to adjust usage (text/image/style) & influence strength"
                    className="flex items-center gap-1 hover:underline"
                  >
                    <span className="font-bold">@{ref.handle}</span>
                    <span className="text-zinc-600 text-[11px]">
                      ({ref.usage.join('/')} · {ref.strength})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveRef(ref.specimenId)}
                    aria-label={`Remove @${ref.handle}`}
                    className="ml-1 text-zinc-600 hover:text-black"
                  >
                    ×
                  </button>
                </div>
              );
            })}

            {scryTags.map((tag) => (
              <div
                key={tag}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E5DEC9] border border-black/15 text-xs font-mono text-[#141413]"
              >
                <span className="font-bold">#{tag}</span>
                <span className="text-zinc-600 text-[11px]">(Scry theme)</span>
                <button
                  type="button"
                  onClick={() => handleRemoveScryTag(tag)}
                  aria-label={`Remove #${tag}`}
                  className="ml-1 text-zinc-600 hover:text-black"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          {/* Per-Reference Usage & Influence Strength Drawer when a chip is clicked */}
          {expandedRefId &&
            references
              .filter((r) => r.specimenId === expandedRefId)
              .map((ref) => (
                <div
                  key={ref.specimenId}
                  className="p-3 rounded-xl bg-white/90 border border-black/15 flex flex-wrap items-center justify-between gap-3 text-xs font-mono"
                >
                  <div className="flex items-center gap-2">
                    <Sliders size={12} className="text-[#0D7A53]" />
                    <span className="font-bold">@{ref.handle}</span>
                    <span className="text-[10px] uppercase text-zinc-500">
                      [{ref.sourceChamber || 'cabinet'} · {ref.kind || 'specimen'}]
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] uppercase text-zinc-500">Usage:</span>
                    {(['text', 'image', 'style'] as PlateReferenceUsage[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => handleToggleRefUsage(ref.specimenId, u)}
                        className={`px-2 py-0.5 rounded border text-[10px] uppercase ${
                          ref.usage.includes(u)
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-transparent text-zinc-600 border-black/15'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                    <span className="text-[10px] uppercase text-zinc-500 ml-2">
                      Strength:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCycleRefStrength(ref.specimenId)}
                      className="px-2.5 py-0.5 rounded bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/40 text-[10px] uppercase font-bold"
                    >
                      {ref.strength} ↻
                    </button>
                  </div>
                </div>
              ))}
        </div>

        {/* Regeneration Scope & Novelty Threshold (2-column grid matching IMG_5058) */}
        <div className="grid sm:grid-cols-2 gap-4 pt-1">
          {/* Regeneration Scope */}
          <div className="p-4 rounded-xl border border-black/15 bg-[#FAF8F5]/70 space-y-2.5">
            <span className="block font-sans text-xs font-semibold text-zinc-800">
              Regeneration Scope
            </span>
            <label className="flex items-center gap-2.5 text-xs font-sans text-zinc-800 cursor-pointer">
              <input
                type="radio"
                name="regen-scope"
                checked={scope === 'plate'}
                onChange={() => setScope('plate')}
                className="accent-[#141413]"
              />
              <span>Entire plate text</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs font-sans text-zinc-800 cursor-pointer">
              <input
                type="radio"
                name="regen-scope"
                checked={scope === 'insights'}
                onChange={() => setScope('insights')}
                className="accent-[#141413]"
              />
              <span>Semiotic observations only</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs font-sans text-zinc-800 cursor-pointer">
              <input
                type="radio"
                name="regen-scope"
                checked={scope === 'references'}
                onChange={() => setScope('references')}
                className="accent-[#141413]"
              />
              <span>Cultural references only</span>
            </label>
          </div>

          {/* Novelty Threshold & Preserve Quotations */}
          <div className="p-4 rounded-xl border border-black/15 bg-[#FAF8F5]/70 space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <span className="block font-sans text-xs font-semibold text-zinc-800">
                Novelty Threshold
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'low', label: 'Conservative' },
                    { id: 'medium', label: 'Balanced' },
                    { id: 'high', label: 'High' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNovelty(opt.id)}
                    className={`py-1.5 px-2 rounded-lg border font-sans text-xs font-medium transition-all ${
                      novelty === opt.id
                        ? 'bg-[#E5DEC9] border-[#141413] text-[#141413] font-semibold shadow-2xs'
                        : 'bg-white/80 border-black/15 text-zinc-700 hover:border-black/40'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-sans text-zinc-800 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={preserveApprovedQuotes}
                onChange={(e) => setPreserveApprovedQuotes(e.target.checked)}
                className="accent-[#141413] rounded"
              />
              <span>Preserve approved quotations and citations</span>
            </label>
          </div>
        </div>

        {/* Plate-Level Nano Banana Treatment Override (Visible Top-Level Control) */}
        <div className="p-4 rounded-xl border border-black/15 bg-[#FAF8F5]/70 space-y-1.5">
          <label
            htmlFor="plate-treatment-override-select"
            className="block font-mono text-[9.5px] font-semibold uppercase tracking-wider text-zinc-700"
          >
            PLATE TREATMENT OVERRIDE (PRECEDENCE ABOVE ZINE LOOK)
          </label>
          <select
            id="plate-treatment-override-select"
            data-testid="plate-treatment-override-select"
            value={treatmentOverride?.id || ''}
            onChange={(e) => {
              const id = e.target.value;
              setTreatmentOverride(
                id ? availableTreatments.find((t) => t.id === id) || null : null
              );
            }}
            className="w-full px-3 py-2 rounded-lg bg-white border border-black/15 font-mono text-xs text-zinc-900"
          >
            <option value="">Inherit Zine Treatment / Account Default</option>
            {availableTreatments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} {t.version ? `(v${t.version})` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Candidate Comparison Drawer (Appears when a Text or Image Candidate is generated) */}
        {textCandidate && (
          <div className="p-5 rounded-2xl bg-white border-2 border-[#109E6C] space-y-4 shadow-lg animate-in fade-in duration-150">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F0] text-[#0D7A53] font-mono text-[9px] font-bold uppercase tracking-widest">
                  CANDIDATE TEXT REVISION ({textCandidate.scope.toUpperCase()} · {textCandidate.novelty.toUpperCase()})
                </span>
                <span className="font-mono text-[10px] text-zinc-500">
                  Approved plate image preserved untouched
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTextCandidate(null)}
                  className="px-3 py-1 rounded-lg border border-black/15 text-zinc-600 hover:text-black font-mono text-[10px] uppercase"
                >
                  Discard Candidate
                </button>
                <button
                  type="button"
                  onClick={handleApproveTextCandidate}
                  className="px-4 py-1.5 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                >
                  <Check size={12} />
                  <span>Approve Text Revision</span>
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-zinc-50 border border-black/10 space-y-1.5">
                <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500 block">
                  CURRENT APPROVED PROSE
                </span>
                <h4 className="font-serif italic text-base font-bold text-zinc-800">
                  {headline}
                </h4>
                <p className="font-serif italic text-xs text-zinc-600 leading-relaxed">
                  {bodyCopy}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#E6F7F0]/45 border border-[#109E6C]/40 space-y-1.5">
                <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] font-bold block">
                  NEW CANDIDATE SYNTHESIS
                </span>
                <h4 className="font-serif italic text-base font-bold text-[#141413]">
                  {textCandidate.generatedTitle}
                </h4>
                <p className="font-serif italic text-xs text-[#141413] leading-relaxed">
                  {textCandidate.generatedBody}
                </p>
              </div>
            </div>

            {textCandidate.citations.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="font-mono text-[9px] uppercase text-zinc-500">
                  Resolved Provenance:
                </span>
                {textCandidate.citations.map((c) => (
                  <span
                    key={c.id}
                    className="px-2 py-0.5 rounded bg-[#F4F0E8] border border-black/10 font-mono text-[9px] text-zinc-700"
                  >
                    {c.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {imageCandidate && (
          <div className="p-5 rounded-2xl bg-white border-2 border-[#109E6C] space-y-4 shadow-lg animate-in fade-in duration-150">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-3">
              <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F0] text-[#0D7A53] font-mono text-[9px] font-bold uppercase tracking-widest">
                CANDIDATE IMAGE RENDER ({imageCandidate.aspectRatio})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setImageCandidate(null)}
                  className="px-3 py-1 rounded-lg border border-black/15 text-zinc-600 hover:text-black font-mono text-[10px] uppercase"
                >
                  Discard Candidate
                </button>
                <button
                  type="button"
                  onClick={handleApproveImageCandidate}
                  className="px-4 py-1.5 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                >
                  <Check size={12} />
                  <span>Approve Image Candidate</span>
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 items-center">
              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase text-zinc-500 block">
                  CURRENT APPROVED IMAGE
                </span>
                {originalMediaUrl ? (
                  <img
                    src={originalMediaUrl}
                    alt="Current Plate"
                    className="w-full h-44 object-cover rounded-xl border border-black/10"
                  />
                ) : (
                  <div className="w-full h-44 rounded-xl bg-zinc-100 border border-black/10 flex items-center justify-center font-mono text-xs text-zinc-400">
                    No prior image
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase text-[#0D7A53] font-bold block">
                  NEW CANDIDATE IMAGE
                </span>
                <img
                  src={imageCandidate.imageUrl}
                  alt="Candidate Plate"
                  className="w-full h-44 object-cover rounded-xl border border-[#109E6C]"
                />
              </div>
            </div>
          </div>
        )}

        {/* Direct Manual Copy & Layout Controls (Collapsible / Clean) */}
        <details className="group rounded-xl border border-black/15 bg-white/60 p-3.5">
          <summary className="cursor-pointer font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-700 flex items-center justify-between">
            <span>Direct Copy, Headline & Layout Overrides</span>
            <span className="text-zinc-500 group-open:rotate-180 transition-transform">▼</span>
          </summary>
          <div className="pt-4 space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[9px] uppercase tracking-wider text-zinc-600 mb-1">
                  HEADLINE
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-black/15 font-serif italic text-base text-zinc-900"
                />
              </div>
              <div>
                <label className="block font-mono text-[9px] uppercase tracking-wider text-zinc-600 mb-1">
                  SUBHEAD
                </label>
                <input
                  type="text"
                  value={subhead}
                  onChange={(e) => setSubhead(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-black/15 font-mono text-xs text-zinc-900"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[9px] uppercase tracking-wider text-zinc-600 mb-1">
                APPROVED PLATE BODY COPY
              </label>
              <textarea
                rows={3}
                value={bodyCopy}
                onChange={(e) => setBodyCopy(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white border border-black/15 font-serif italic text-sm text-zinc-900"
              />
            </div>

            {/* Tactile Substrates & Hardware Ledger Inputs */}
            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block font-mono text-[9px] uppercase tracking-wider text-zinc-600 mb-1">
                  TACTILE SUBSTRATE
                </label>
                <input
                  type="text"
                  value={primarySubstrate}
                  onChange={(e) => setPrimarySubstrate(e.target.value)}
                  placeholder="e.g. Uncoated porcelain stock 300gsm"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-black/15 font-serif text-xs text-zinc-900"
                />
              </div>
              <div>
                <label className="block font-mono text-[9px] uppercase tracking-wider text-zinc-600 mb-1">
                  HARDWARE & FINISHES
                </label>
                <input
                  type="text"
                  value={hardwareOrFinishes}
                  onChange={(e) => setHardwareOrFinishes(e.target.value)}
                  placeholder="e.g. Cast bronze stepped reveal joints"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-black/15 font-serif text-xs text-zinc-900"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[9px] uppercase tracking-wider text-zinc-600 mb-1.5">
                LAYOUT ARCHITECTURE
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {LAYOUT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLayoutType(opt.id)}
                    className={`p-2 rounded-lg border text-left ${
                      layoutType === opt.id
                        ? 'border-[#109E6C] bg-[#E6F7F0] text-[#0D7A53]'
                        : 'border-black/10 bg-white text-zinc-700'
                    }`}
                  >
                    <span className="block font-sans text-[11px] font-semibold">
                      {opt.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </details>

        {statusMessage && (
          <p role="status" className="font-mono text-xs text-[#0D7A53]">
            {statusMessage}
          </p>
        )}

        {/* Primary Action Bar matching IMG_5058 */}
        <div className="pt-2 flex flex-wrap items-center gap-3 border-t border-black/15">
          <button
            type="button"
            onClick={handleSavePromptOnly}
            className="px-4 py-2.5 rounded-lg border border-black/25 bg-[#FAF8F5] hover:bg-white text-[#141413] font-sans text-xs font-semibold transition-all"
          >
            Save Prompt Only
          </button>

          <button
            type="button"
            onClick={handleRegenerateTextOnly}
            disabled={isGeneratingText}
            className="px-5 py-2.5 rounded-lg bg-[#141413] hover:bg-black text-white font-sans text-xs font-semibold flex items-center gap-2 transition-all shadow-sm"
          >
            {isGeneratingText ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <FileText size={14} />
            )}
            <span>Regenerate Text Only</span>
          </button>

          <button
            type="button"
            onClick={handleRegenerateImageCandidate}
            disabled={isGeneratingImage}
            className="px-4 py-2.5 rounded-lg border border-black/25 bg-[#FAF8F5] hover:bg-white text-[#141413] font-sans text-xs font-semibold flex items-center gap-2 transition-all"
          >
            {isGeneratingImage ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <ImageIcon size={14} />
            )}
            <span>Regenerate Image Candidate</span>
          </button>
        </div>
      </div>
    </div>
  );
};

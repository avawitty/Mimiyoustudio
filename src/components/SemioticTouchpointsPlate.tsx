import React, { useState } from 'react';
import {
  canvasToPngBlob,
  captureElementToPngBlob,
  createPngExportAsset,
  distributePngAssets,
  sanitizePngFilename,
} from '../utils/pngExportEngine';
import {
  SemioticActionDestination,
  SemioticActionExecutionResult,
  SemioticTouchpointsPlate as SemioticPlateType,
  TriplicateSlipPathway,
  TriplicateSlipState,
} from '../types';
import {
  ShoppingBag,
  BookOpen,
  Compass,
  ExternalLink,
  Bookmark,
  Check,
  Edit3,
  Search,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Layers,
  Download,
  RefreshCw,
} from 'lucide-react';
import {
  createInitialTriplicateSlipState,
  executeTriplicateSlipPathway,
  formatTriplicateRegistrationMark,
} from '../utils/motifPulseOct27';
import { buildDefaultSemioticTouchpoints } from '../utils/zineLogic';
import { proposeLexiconTerm } from '../utils/unratifiedLexicon';
import {
  buildSemioticActionProposals,
  executeApprovedSemioticAction,
  SEMIOTIC_DESTINATION_META,
} from '../utils/semioticActionEngine';
import { useUser } from '../contexts/UserContext';

interface SemioticTouchpointsPlateProps {
  plate: SemioticPlateType;
  zineId?: string;
  zineTitle?: string;
  onEdit?: () => void;
  onUpdatePlate?: (updated: SemioticPlateType) => void;
  onSaveObjectToPocket?: (object: SemioticPlateType['object']) => void;
  onSaveLexiconToPocket?: (lexicon: SemioticPlateType['lexicon']) => void;
  onExploreInScry?: (inquiry: SemioticPlateType['inquiry']) => void;
}

const ARCHETYPE_PRESETS: Array<{ label: string; seed: string; tone: string }> = [
  {
    label: 'Transit & Urban',
    seed: 'Late night subway transit carriage reflection glass rain nocturnal commute',
    tone: 'THE FLÂNEUR',
  },
  {
    label: 'Architectural',
    seed: 'Brutalist concrete travertine gallery corridor shadow threshold monograph',
    tone: 'THE ARCHIVIST',
  },
  {
    label: 'Cinematographic',
    seed: '35mm silver halide darkroom contact sheet tungsten cinema nocturnal frame',
    tone: 'THE AUTEUR',
  },
  {
    label: 'Sartorial',
    seed: 'Bespoke raw wool coat selvedge seam patina tailored silhouette archive',
    tone: 'THE CRITIC',
  },
  {
    label: 'Epistolary',
    seed: 'Intimate longing memory trace unsent correspondence quiet devotion',
    tone: 'THE MYSTIC',
  },
];

export const SemioticTouchpointsPlate: React.FC<SemioticTouchpointsPlateProps> = ({
  plate,
  zineId = 'active_edition',
  zineTitle = 'Current Edition',
  onEdit,
  onUpdatePlate,
  onSaveObjectToPocket,
  onSaveLexiconToPocket,
  onExploreInScry,
}) => {
  const { user } = useUser();
  const uid = user?.uid || 'ghost_user';
  const [savedObj, setSavedObj] = useState(plate.object.isSavedToPocket || false);
  const [savedLex, setSavedLex] = useState(plate.lexicon.isSavedToLexicon || false);
  const [actionResults, setActionResults] = useState<
    Partial<Record<SemioticActionDestination, SemioticActionExecutionResult>>
  >({});
  const [triplicateSlip, setTriplicateSlip] = useState<TriplicateSlipState>(() =>
    createInitialTriplicateSlipState({
      sourceId: plate.object.id || plate.id || 'tp_primary_01',
      title: plate.object.title,
    })
  );
  const [showSlipLedger, setShowSlipLedger] = useState(false);
  const [isEditingInline, setIsEditingInline] = useState(false);
  const [draftObjectTitle, setDraftObjectTitle] = useState(plate.object.title || '');
  const [draftObjectProv, setDraftObjectProv] = useState(plate.object.provenanceOrPrice || '');
  const [draftObjectDesc, setDraftObjectDesc] = useState(plate.object.description || '');
  const [draftLexTerm, setDraftLexTerm] = useState(plate.lexicon.term || '');
  const [draftLexPos, setDraftLexPos] = useState(plate.lexicon.partOfSpeech || '');
  const [draftLexDef, setDraftLexDef] = useState(plate.lexicon.definition || '');
  const [draftInquiryTopic, setDraftInquiryTopic] = useState(plate.inquiry.fieldOrTopic || '');
  const [draftInquiryQuestion, setDraftInquiryQuestion] = useState(plate.inquiry.guidingQuestion || '');
  const [draftInquiryQuery, setDraftInquiryQuery] = useState(plate.inquiry.suggestedScryQuery || '');

  const handleApplyPreset = (seed: string, tone: string) => {
    const generated = buildDefaultSemioticTouchpoints(
      `${seed} ${Date.now().toString(36)}`,
      tone as any,
      'Subject'
    );
    setDraftObjectTitle(generated.object.title || '');
    setDraftObjectProv(generated.object.provenanceOrPrice || '');
    setDraftObjectDesc(generated.object.description || '');
    setDraftLexTerm(generated.lexicon.term || '');
    setDraftLexPos(generated.lexicon.partOfSpeech || '');
    setDraftLexDef(generated.lexicon.definition || '');
    setDraftInquiryTopic(generated.inquiry.fieldOrTopic || '');
    setDraftInquiryQuestion(generated.inquiry.guidingQuestion || '');
    setDraftInquiryQuery(generated.inquiry.suggestedScryQuery || '');
    if (onUpdatePlate) {
      onUpdatePlate(generated);
    }
  };

  const handleSaveInlineEdit = () => {
    const nextPlate: SemioticPlateType = {
      ...plate,
      object: {
        ...plate.object,
        title: (draftObjectTitle || '').trim() || plate.object.title,
        provenanceOrPrice: (draftObjectProv || '').trim() || plate.object.provenanceOrPrice,
        description: (draftObjectDesc || '').trim() || plate.object.description,
      },
      lexicon: {
        ...plate.lexicon,
        term: (draftLexTerm || '').trim() || plate.lexicon.term,
        partOfSpeech: (draftLexPos || '').trim() || plate.lexicon.partOfSpeech,
        definition: (draftLexDef || '').trim() || plate.lexicon.definition,
      },
      inquiry: {
        ...plate.inquiry,
        fieldOrTopic: (draftInquiryTopic || '').trim() || plate.inquiry.fieldOrTopic,
        guidingQuestion: (draftInquiryQuestion || '').trim() || plate.inquiry.guidingQuestion,
        suggestedScryQuery: (draftInquiryQuery || '').trim() || plate.inquiry.suggestedScryQuery,
      },
    };
    if (onUpdatePlate) {
      onUpdatePlate(nextPlate);
    }
    setIsEditingInline(false);
  };

  const handleExportCardPng = async (elementId: string, cardTitle: string) => {
    const el = document.getElementById(elementId);
    if (!el) return;
    try {
      const rendered = await captureElementToPngBlob(el, {
        scale: 2,
        backgroundColor: '#FAF8F5',
        fallbackRender: async () => {
          if (typeof document === 'undefined') return null;
          const width = 960;
          const height = 1120;
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return null;
          ctx.fillStyle = '#FAF8F5';
          ctx.fillRect(0, 0, width, height);
          ctx.strokeStyle = '#D8D3CA';
          ctx.lineWidth = 3;
          ctx.strokeRect(28, 28, width - 56, height - 56);
          ctx.fillStyle = '#0D7A53';
          ctx.font = 'bold 20px "JetBrains Mono", monospace';
          ctx.fillText('MIMI // SEMIOTIC SPECIMEN CARD', 64, 96);
          ctx.fillStyle = '#141413';
          ctx.font = 'italic 46px "Cormorant Garamond", Georgia, serif';
          ctx.fillText(cardTitle.slice(0, 48), 64, 174);
          ctx.fillStyle = '#524E48';
          ctx.font = '24px "Cormorant Garamond", Georgia, serif';
          const textBody = (el.innerText || cardTitle).replace(/\s+/g, ' ').trim();
          const words = textBody.split(' ');
          let line = '';
          let y = 240;
          for (const w of words) {
            const next = line ? `${line} ${w}` : w;
            if (ctx.measureText(next).width > width - 128 && line) {
              ctx.fillText(line, 64, y);
              y += 38;
              line = w;
              if (y > height - 120) break;
            } else {
              line = next;
            }
          }
          if (line && y <= height - 120) ctx.fillText(line, 64, y);
          const blob = await canvasToPngBlob(canvas);
          return blob ? { blob, width, height } : null;
        },
      });
      if (!rendered) return;
      const asset = await createPngExportAsset({
        blob: rendered.blob,
        filename: sanitizePngFilename(`mimi_specimen_${cardTitle}`),
        width: rendered.width,
        height: rendered.height,
        label: `Specimen · ${cardTitle}`,
        subtitle: 'Semiotic Touchpoint Card',
        formatTag: 'SPECIMEN',
      });
      await distributePngAssets([asset], {
        title: `Semiotic Specimen — ${cardTitle}`,
        subtitle: `Verified PNG (${asset.width}×${asset.height})`,
        shareText: `${cardTitle} — Mimi Semiotic Specimen Card`,
      });
    } catch (err) {
      console.warn('Failed to export specimen card PNG:', err);
    }
  };

  const handleDispatchSlipPathway = (pathway: TriplicateSlipPathway) => {
    setTriplicateSlip((prev) =>
      executeTriplicateSlipPathway(prev, pathway, {
        queryOrNote:
          pathway === 'to_lexicon'
            ? plate.inquiry.suggestedScryQuery
            : pathway === 'to_make'
            ? `Stage "${plate.object.title}" (${plate.lexicon.term}) as issue-scoped Studio visual direction.`
            : undefined,
      })
    );
    if (pathway === 'to_lexicon' && onExploreInScry) {
      onExploreInScry(plate.inquiry);
    } else if (pathway === 'to_acquire' && onSaveObjectToPocket && !savedObj) {
      setSavedObj(true);
      onSaveObjectToPocket(plate.object);
    } else if (pathway === 'to_make' && onSaveLexiconToPocket && !savedLex) {
      setSavedLex(true);
      onSaveLexiconToPocket(plate.lexicon);
    }
  };

  const handleSaveObject = () => {
    setSavedObj(true);
    setTriplicateSlip((prev) => executeTriplicateSlipPathway(prev, 'to_acquire'));
    if (onSaveObjectToPocket) {
      onSaveObjectToPocket(plate.object);
    }
  };

  const handleSaveLexicon = () => {
    setSavedLex(true);
    setTriplicateSlip((prev) => executeTriplicateSlipPathway(prev, 'to_make'));
    proposeLexiconTerm(uid, {
      term: plate.lexicon.term,
      partOfSpeech: plate.lexicon.partOfSpeech,
      externalDefinition:
        plate.lexicon.definition ||
        plate.lexicon.etymologyOrCadence ||
        `Documented term from Semiotic Touchpoints: ${plate.lexicon.term}`,
      studioMeaning: plate.lexicon.contextualUsage || '',
      sourceRef: {
        label: plate.subtitle || 'Semiotic Touchpoints Plate',
        chamber: 'Semiotics',
      },
    });
    if (onSaveLexiconToPocket) {
      onSaveLexiconToPocket(plate.lexicon);
    }
  };

  const handleExploreInScry = () => {
    setTriplicateSlip((prev) =>
      executeTriplicateSlipPathway(prev, 'to_lexicon', {
        queryOrNote: plate.inquiry.suggestedScryQuery,
      })
    );
    if (onExploreInScry) {
      onExploreInScry(plate.inquiry);
    }
  };

  const registrationMark = formatTriplicateRegistrationMark(triplicateSlip);

  const actionProposals = React.useMemo(
    () => buildSemioticActionProposals({ plate, zineId, zineTitle }),
    [plate, zineId, zineTitle]
  );

  const handleApproveSemioticAction = (
    destination: SemioticActionDestination,
    allowAcquireDespiteOwnedMatch = false
  ) => {
    const proposal = actionProposals.find((p) => p.destination === destination);
    if (!proposal) return;
    const result = executeApprovedSemioticAction({
      uid,
      proposal,
      allowAcquireDespiteOwnedMatch,
    });
    setActionResults((prev) => ({ ...prev, [destination]: result }));
    if (destination === 'TO_RESEARCH' && onExploreInScry) {
      onExploreInScry(plate.inquiry);
    }
  };

  return (
    <section className="py-16 md:py-24 border-t border-nous-border/70 space-y-10">
      {/* Plate Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#0D7A53] tabular-nums font-semibold">
              {plate.numberCode || 'PLATE 06 // SEMIOTIC TOUCHPOINTS'}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#109E6C]" />
            <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
              DEDUPLICATED ISSUE SYNTHESIS · {plate.noveltyKey || 'VERIFIED PROVENANCE'}
            </span>
          </div>

          <h3 className="font-serif italic text-4xl md:text-6xl text-nous-text tracking-tight uppercase leading-none">
            {plate.subtitle || 'Three things to carry forward.'}
          </h3>

          <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.24em] text-nous-subtle pt-1">
            01 Physical Artifact · 02 Lexicon Addition · 03 Search-Grounded Scry Inquiry
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              handleApplyPreset(
                `${plate.object.title} ${plate.lexicon.term} ${Math.random()}`,
                'THE ARCHIVIST'
              )
            }
            className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text text-[10px] font-mono uppercase tracking-[0.18em] flex items-center gap-1.5 hover:border-[#0D7A53] transition-colors"
          >
            <RefreshCw size={12} className="text-[#0D7A53]" />
            <span>Synthesize New Trio</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsEditingInline(!isEditingInline);
              if (onEdit && !onUpdatePlate) onEdit();
            }}
            className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text text-[10px] font-mono uppercase tracking-[0.18em] flex items-center gap-1.5 hover:border-nous-text transition-colors"
          >
            <Edit3 size={12} />
            <span>{isEditingInline ? 'Close Editor' : 'Customize Trio'}</span>
          </button>
        </div>
      </div>

      {/* Archetype Preset Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-nous-subtle mr-1">
          ARCHETYPE PRESETS:
        </span>
        {ARCHETYPE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => handleApplyPreset(preset.seed, preset.tone)}
            className="px-3 py-1 rounded-lg border border-nous-border bg-nous-surface/70 hover:border-[#0D7A53] text-[9.5px] font-mono uppercase tracking-wider text-nous-subtle hover:text-nous-text transition-colors"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Inline Editor Drawer */}
      {isEditingInline && (
        <div className="p-6 rounded-2xl border border-nous-border bg-nous-surface space-y-5 animate-in fade-in duration-150">
          <div className="flex items-center justify-between border-b border-nous-border pb-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] font-bold">
              CUSTOMIZE SEMIOTIC TOUCHPOINTS (OBJECT · LEXICON · INQUIRY)
            </span>
            <button
              type="button"
              onClick={handleSaveInlineEdit}
              className="px-4 py-1.5 rounded-xl bg-[#0D7A53] text-white font-mono text-[10px] uppercase tracking-widest hover:opacity-90 transition-opacity"
            >
              Apply Changes
            </button>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            <div className="space-y-2.5">
              <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                01. Physical Object Title & Provenance
              </label>
              <input
                type="text"
                value={draftObjectTitle}
                onChange={(e) => setDraftObjectTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-nous-base border border-nous-border font-serif text-sm text-nous-text"
                placeholder="Object title"
              />
              <input
                type="text"
                value={draftObjectProv}
                onChange={(e) => setDraftObjectProv(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl bg-nous-base border border-nous-border font-mono text-xs text-nous-subtle"
                placeholder="Provenance or price"
              />
              <textarea
                value={draftObjectDesc}
                onChange={(e) => setDraftObjectDesc(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 rounded-xl bg-nous-base border border-nous-border font-serif text-xs text-nous-text"
                placeholder="Object description"
              />
            </div>

            <div className="space-y-2.5">
              <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                02. Lexicon Term & Definition
              </label>
              <input
                type="text"
                value={draftLexTerm}
                onChange={(e) => setDraftLexTerm(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-nous-base border border-nous-border font-serif text-sm text-nous-text"
                placeholder="Lexicon term"
              />
              <input
                type="text"
                value={draftLexPos}
                onChange={(e) => setDraftLexPos(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl bg-nous-base border border-nous-border font-mono text-xs text-nous-subtle"
                placeholder="Part of speech"
              />
              <textarea
                value={draftLexDef}
                onChange={(e) => setDraftLexDef(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 rounded-xl bg-nous-base border border-nous-border font-serif text-xs text-nous-text"
                placeholder="Definition"
              />
            </div>

            <div className="space-y-2.5">
              <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                03. Research Topic & Scry Query
              </label>
              <input
                type="text"
                value={draftInquiryTopic}
                onChange={(e) => setDraftInquiryTopic(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-nous-base border border-nous-border font-serif text-sm text-nous-text"
                placeholder="Critical theme"
              />
              <textarea
                value={draftInquiryQuestion}
                onChange={(e) => setDraftInquiryQuestion(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 rounded-xl bg-nous-base border border-nous-border font-serif text-xs text-nous-text"
                placeholder="Guiding question"
              />
              <input
                type="text"
                value={draftInquiryQuery}
                onChange={(e) => setDraftInquiryQuery(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl bg-nous-base border border-nous-border font-mono text-xs text-[#0D7A53]"
                placeholder="Recommended Scry query"
              />
            </div>
          </div>
        </div>
      )}

      {/* THE TRIPLICATE SLIP — Streamlined Hairline Manifold Control Bar */}
      <div className="p-6 sm:p-8 rounded-3xl border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/60 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-4">
          <div>
            <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-[#0D7A53] font-bold block">
              MOTIF 03 // THE TRIPLICATE SLIP · CARBON-COPY MANIFOLD ({triplicateSlip.starTag})
            </span>
            <p className="font-serif italic text-sm text-nous-subtle mt-1">
              One originating reference produces three separate department slips. Choosing one pathway preserves intuitive autonomy.
            </p>
          </div>
          <span className="font-mono text-xs font-bold text-nous-text px-3 py-1 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border">
            REG MARK: {registrationMark}
          </span>
        </div>

        <div className="grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-nous-border">
          <div className="p-4 sm:px-6 first:pl-0 last:pr-0 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9.5px] uppercase tracking-widest font-bold text-nous-text">
                PINK SLIP // TO LEXICON
              </span>
              <button
                type="button"
                onClick={() => handleDispatchSlipPathway('to_lexicon')}
                className={`px-2.5 py-0.5 rounded font-mono text-[9px] uppercase tracking-widest font-bold transition-colors ${
                  triplicateSlip.activatedPathways.to_lexicon
                    ? 'bg-[#109E6C] text-white'
                    : 'bg-nous-panel border border-nous-border text-nous-subtle hover:text-nous-text'
                }`}
              >
                [ RESEARCH ]
              </button>
            </div>
            <p className="font-serif italic text-sm text-nous-text">
              Investigate in Scry
            </p>
            <span className="block font-mono text-[8.5px] text-nous-subtle leading-normal">
              Dispatches Scry research inquiry only.
            </span>
          </div>

          <div className="p-4 sm:px-6 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9.5px] uppercase tracking-widest font-bold text-nous-text">
                YELLOW SLIP // TO ACQUIRE
              </span>
              <button
                type="button"
                onClick={() => handleDispatchSlipPathway('to_acquire')}
                className={`px-2.5 py-0.5 rounded font-mono text-[9px] uppercase tracking-widest font-bold transition-colors ${
                  triplicateSlip.activatedPathways.to_acquire
                    ? 'bg-[#109E6C] text-white'
                    : 'bg-nous-panel border border-nous-border text-nous-subtle hover:text-nous-text'
                }`}
              >
                [ ACQUIRE ]
              </button>
            </div>
            <p className="font-serif italic text-sm text-nous-text">
              Source in Thimble (Considering)
            </p>
            <span className="block font-mono text-[8.5px] text-nous-subtle leading-normal">
              Creates candidate record without ownership claim.
            </span>
          </div>

          <div className="p-4 sm:px-6 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9.5px] uppercase tracking-widest font-bold text-nous-text">
                WHITE SLIP // TO MAKE
              </span>
              <button
                type="button"
                onClick={() => handleDispatchSlipPathway('to_make')}
                className={`px-2.5 py-0.5 rounded font-mono text-[9px] uppercase tracking-widest font-bold transition-colors ${
                  triplicateSlip.activatedPathways.to_make
                    ? 'bg-[#109E6C] text-white'
                    : 'bg-nous-panel border border-nous-border text-nous-subtle hover:text-nous-text'
                }`}
              >
                [ STAGE ]
              </button>
            </div>
            <p className="font-serif italic text-sm text-nous-text">
              Stage in Studio & Darkroom
            </p>
            <span className="block font-mono text-[8.5px] text-nous-subtle leading-normal">
              Stages issue-scoped creative direction.
            </span>
          </div>
        </div>

        {(showSlipLedger || triplicateSlip.history.length > 0) && (
          <div className="pt-3 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] text-nous-subtle">
            <div className="space-y-1">
              {triplicateSlip.history.length === 0 ? (
                <span>No department slips dispatched yet. Click any slip above to test isolated routing.</span>
              ) : (
                triplicateSlip.history.map((h, idx) => (
                  <div key={idx} className="text-nous-text">
                    ✓ [{h.department.toUpperCase()}] {h.summary}
                  </div>
                ))
              )}
            </div>
            <span className="px-2.5 py-1 rounded bg-white dark:bg-zinc-900 border border-nous-border text-[#0D7A53] font-bold">
              TAILOR MUTATED: {String(triplicateSlip.tailorMutated).toUpperCase()} · SIGNATURE MUTATED: {String(triplicateSlip.signatureMutated).toUpperCase()}
            </span>
          </div>
        )}
      </div>

      {/* Three-Panel Grid */}
      <div className="grid lg:grid-cols-3 gap-6 md:gap-8 items-stretch">
        {/* PANEL 01: Physical Object / Touchpoint Card */}
        <div id="touchpoint_card_01" className="p-7 sm:p-8 rounded-3xl bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border flex flex-col justify-between space-y-6 shadow-sm hover:border-[#109E6C]/50 transition-all">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-nous-border/60 pb-3">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-[#0D7A53] font-bold">
                SPECIMEN // 01 · TACTILE OBJECT
              </span>
              <button
                type="button"
                onClick={() => handleExportCardPng('touchpoint_card_01', plate.object.title)}
                title="Export high-resolution PNG specimen card"
                className="p-1 rounded-lg border border-nous-border text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors flex items-center gap-1 font-mono text-[8.5px]"
              >
                <Download size={11} />
                <span>PNG</span>
              </button>
            </div>

            {plate.object.imageUrl && (
              <div className="relative rounded-2xl overflow-hidden border border-nous-border aspect-[4/5] bg-stone-100 dark:bg-stone-800">
                <img
                  src={plate.object.imageUrl}
                  alt={plate.object.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="space-y-1 pt-1">
              {plate.object.provenanceOrPrice && (
                <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-[#0D7A53] font-semibold">
                  {plate.object.provenanceOrPrice}
                </span>
              )}
              <h4 className="font-serif italic text-2xl text-nous-text leading-snug">
                {plate.object.title}
              </h4>
            </div>

            <p className="font-serif italic text-sm text-nous-subtle leading-relaxed">
              {plate.object.description}
            </p>
          </div>

          <div className="pt-3 border-t border-nous-border flex flex-col gap-2">
            <button
              type="button"
              onClick={handleSaveObject}
              disabled={savedObj}
              className={`w-full py-2.5 rounded-full font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-all ${
                savedObj
                  ? 'bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/40'
                  : 'bg-[#141413] hover:bg-black text-white'
              }`}
            >
              {savedObj ? <Check size={12} className="text-[#109E6C]" /> : <Bookmark size={12} />}
              <span>{savedObj ? 'SAVED TO POCKET' : 'SAVE TO ARTIFACT BOX'}</span>
            </button>
          </div>
        </div>

        {/* PANEL 02: Lexicon Addition Card */}
        <div id="touchpoint_card_02" className="p-7 sm:p-8 rounded-3xl bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border flex flex-col justify-between space-y-6 shadow-sm hover:border-[#109E6C]/50 transition-all">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-nous-border/60 pb-3">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-[#0D7A53] font-bold">
                SPECIMEN // 02 · TASTE LEXICON
              </span>
              <button
                type="button"
                onClick={() => handleExportCardPng('touchpoint_card_02', plate.lexicon.term)}
                title="Export high-resolution PNG lexicon card"
                className="p-1 rounded-lg border border-nous-border text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors flex items-center gap-1 font-mono text-[8.5px]"
              >
                <Download size={11} />
                <span>PNG</span>
              </button>
            </div>

            <div className="space-y-1 pt-2">
              <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-[#0D7A53]">
                {plate.lexicon.partOfSpeech}
              </span>
              <h4 className="font-serif italic text-3xl sm:text-4xl text-nous-text leading-none">
                {plate.lexicon.term}
              </h4>
              <p className="font-mono text-[10px] text-nous-subtle pt-1">
                {plate.lexicon.etymologyOrCadence}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-stone-800 border border-nous-border space-y-2">
              <span className="block font-mono text-[8px] uppercase tracking-[0.22em] text-nous-subtle">
                DEFINITION & VALUE ANCHOR
              </span>
              <p className="font-serif italic text-sm text-nous-text leading-relaxed">
                {plate.lexicon.definition}
              </p>
            </div>

            <div className="space-y-1">
              <span className="block font-mono text-[8px] uppercase tracking-[0.22em] text-nous-subtle">
                CONTEXTUAL CITATION
              </span>
              <blockquote className="font-serif italic text-xs text-nous-subtle leading-relaxed pl-3 border-l-2 border-[#109E6C]">
                {plate.lexicon.contextualUsage}
              </blockquote>
            </div>
          </div>

          <div className="pt-3 border-t border-nous-border flex flex-col gap-2">
            <button
              type="button"
              onClick={handleSaveLexicon}
              disabled={savedLex}
              className={`w-full py-2.5 rounded-full font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-all ${
                savedLex
                  ? 'bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/40'
                  : 'bg-[#141413] hover:bg-black text-white'
              }`}
            >
              {savedLex ? <Check size={12} className="text-[#109E6C]" /> : <Bookmark size={12} />}
              <span>{savedLex ? 'ADDED TO LEXICON' : 'ADD TO LEXICON'}</span>
            </button>
          </div>
        </div>

        {/* PANEL 03: Research Inquiry Card */}
        <div id="touchpoint_card_03" className="p-7 sm:p-8 rounded-3xl bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border flex flex-col justify-between space-y-6 shadow-sm hover:border-[#109E6C]/50 transition-all">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-nous-border/60 pb-3">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-[#0D7A53] font-bold">
                SPECIMEN // 03 · RESEARCH INQUIRY
              </span>
              <button
                type="button"
                onClick={() => handleExportCardPng('touchpoint_card_03', plate.inquiry.fieldOrTopic || 'research_inquiry')}
                title="Export high-resolution PNG research card"
                className="p-1 rounded-lg border border-nous-border text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors flex items-center gap-1 font-mono text-[8.5px]"
              >
                <Download size={11} />
                <span>PNG</span>
              </button>
            </div>

            <div className="space-y-1.5 pt-1">
              <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-nous-subtle">
                CRITICAL THEME
              </span>
              <h4 className="font-serif italic text-2xl text-nous-text leading-snug">
                {plate.inquiry.fieldOrTopic}
              </h4>
            </div>

            <p className="font-serif italic text-base text-nous-text leading-relaxed">
              “{plate.inquiry.guidingQuestion}”
            </p>

            {plate.inquiry.searchGroundingBenefit && (
              <div className="p-3 rounded-xl bg-white dark:bg-stone-800 border border-nous-border space-y-1">
                <span className="block font-mono text-[8px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold">
                  GROUNDING PROVENANCE
                </span>
                <p className="font-serif italic text-xs text-nous-subtle leading-relaxed">
                  {plate.inquiry.searchGroundingBenefit}
                </p>
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-white dark:bg-stone-800 border border-nous-border space-y-1">
              <span className="block font-mono text-[8px] uppercase tracking-[0.24em] text-nous-subtle">
                RECOMMENDED SCRY QUERY
              </span>
              <p className="font-mono text-xs text-[#0D7A53] select-all">
                “{plate.inquiry.suggestedScryQuery}”
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-nous-border flex flex-col gap-2">
            <button
              type="button"
              onClick={handleExploreInScry}
              className="w-full py-2.5 rounded-full bg-[#141413] hover:bg-black text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-all"
            >
              <Compass size={12} />
              <span>EXPLORE IN SCRY</span>
            </button>
          </div>
        </div>
      </div>

      {/* CONCORDANCE SEMIOTIC ACTION ENGINE (6 Approval-Gated Destinations + Reuse-First Check) */}
      <div
        data-testid="semiotic-action-engine"
        className="p-6 sm:p-8 rounded-3xl border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/60 space-y-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-nous-border pb-4">
          <div className="space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] font-semibold block">
              Semiotic Action Engine · Cross-Chamber Dispatch
            </span>
            <h4 className="font-serif italic text-2xl text-nous-text">
              Approve Discoveries Across Chambers
            </h4>
            <p className="text-xs text-nous-subtle">
              Every action is explicit and reversible. TO_ACQUIRE checks your owned Wardrobe first before adding to Thimble.
            </p>
          </div>
          <span className="font-mono text-[10px] tabular-nums text-nous-subtle">
            {Object.keys(actionResults).length} / 6 dispatched
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {actionProposals.map((proposal) => {
            const meta = SEMIOTIC_DESTINATION_META[proposal.destination];
            const res = actionResults[proposal.destination];
            return (
              <div
                key={proposal.id}
                data-testid={`semiotic-action-${proposal.destination}`}
                className="p-4 rounded-2xl border border-nous-border bg-white dark:bg-stone-900 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="font-mono text-[9.5px] text-nous-subtle">
                    <span className="text-[#0D7A53] font-semibold">{meta.label}</span>
                    {' · '}
                    <span>{meta.chamber}</span>
                  </div>
                  <h5 className="font-serif italic text-base text-nous-text leading-snug">
                    {proposal.title}
                  </h5>
                  <p className="text-xs text-nous-subtle leading-relaxed line-clamp-2">
                    {proposal.rationale}
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-nous-border/70">
                  {res ? (
                    <div className="space-y-1.5">
                      <p className="font-mono text-[10px] text-[#0D7A53] leading-snug">
                        {res.summary}
                      </p>
                      {res.action === 'reused_owned' && (
                        <button
                          type="button"
                          onClick={() => handleApproveSemioticAction('TO_ACQUIRE', true)}
                          className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text underline cursor-pointer"
                        >
                          Still save to Thimble wishlist
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleApproveSemioticAction(proposal.destination)}
                      className="w-full py-2 rounded-lg border border-nous-border hover:border-[#0D7A53] hover:text-[#0D7A53] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Approve → {meta.chamber}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

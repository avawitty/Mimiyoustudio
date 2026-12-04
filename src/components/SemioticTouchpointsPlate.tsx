import React, { useEffect, useState } from 'react';
import {
  canvasToPngBlob,
  captureElementToPngBlob,
  createPngExportAsset,
  distributePngAssets,
  sanitizePngFilename,
} from '../utils/pngExportEngine';
import {
  SavedSemioticSlip,
  SavedSemioticSlipColor,
  SemioticActionDestination,
  SemioticActionExecutionResult,
  SemioticTouchpointsPlate as SemioticPlateType,
  TriplicateSlipPathway,
  TriplicateSlipState,
  WardrobeItem,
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
  Link2,
  Plus,
  X,
} from 'lucide-react';
import {
  createInitialTriplicateSlipState,
  executeTriplicateSlipPathway,
  formatTriplicateRegistrationMark,
} from '../utils/motifPulseOct27';
import { buildDefaultSemioticTouchpoints } from '../utils/zineLogic';
import { sanitizeEditorialCopy } from '../utils/zineReaderHelpers';
import { proposeLexiconTerm } from '../utils/unratifiedLexicon';
import {
  buildSemioticActionProposals,
  executeApprovedSemioticAction,
} from '../utils/semioticActionEngine';
import { getLocalWardrobeItems } from '../services/localArchive';
import { useUser } from '../contexts/UserContext';
import {
  enrichSemioticTouchpointsWithGroundingLinks,
  extractDisplayHost,
  sanitizeExternalGroundingUrl,
} from '../utils/semioticGrounding';
import {
  buildSlipFromTouchpointPlate,
  deleteSemioticSlip,
  fetchCompleteSemioticSlips,
  findSavedSlipForTouchpoint,
  getLocalSemioticSlips,
  saveSemioticSlip,
} from '../services/semioticSlips';

interface SemioticTouchpointsPlateProps {
  plate: SemioticPlateType;
  zineId?: string;
  zineTitle?: string;
  canLinkWardrobeCommerce?: boolean;
  isReadingMode?: boolean;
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
  canLinkWardrobeCommerce = true,
  isReadingMode = false,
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
  const [showWardrobePicker, setShowWardrobePicker] = useState(false);
  const [linkTitleInput, setLinkTitleInput] = useState(plate.object.title || '');
  const [linkMaterialInput, setLinkMaterialInput] = useState(plate.object.provenanceOrPrice || '');
  const [linkUrlInput, setLinkUrlInput] = useState(
    (plate.object as any).shoppableUrl || (plate.object as any).sourceUrl || ''
  );
  const [attachedWardrobeLabel, setAttachedWardrobeLabel] = useState<string | null>(
    (plate.object as any).linkedWardrobeItemLabel || null
  );
  const enrichedPlate = React.useMemo(
    () => enrichSemioticTouchpointsWithGroundingLinks(plate),
    [plate]
  );
  const [savedSlips, setSavedSlips] = useState<SavedSemioticSlip[]>(() =>
    getLocalSemioticSlips(uid)
  );
  const [slipNotice, setSlipNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setSavedSlips(getLocalSemioticSlips(uid));
    fetchCompleteSemioticSlips(uid)
      .then((slips) => {
        if (active) setSavedSlips(slips);
      })
      .catch(() => {});
    const onSlipsChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ uid?: string; slips?: SavedSemioticSlip[] }>).detail;
      if (!detail || !detail.uid || detail.uid === uid) {
        setSavedSlips(detail?.slips || getLocalSemioticSlips(uid));
      }
    };
    window.addEventListener('mimi:semiotic-slips-changed', onSlipsChanged);
    return () => {
      active = false;
      window.removeEventListener('mimi:semiotic-slips-changed', onSlipsChanged);
    };
  }, [uid]);

  const savedYellowSlip = React.useMemo(
    () => findSavedSlipForTouchpoint(savedSlips, 'yellow', enrichedPlate.object.title || '', zineId),
    [savedSlips, enrichedPlate.object.title, zineId]
  );
  const savedPinkSlip = React.useMemo(
    () => findSavedSlipForTouchpoint(savedSlips, 'pink', enrichedPlate.lexicon.term || '', zineId),
    [savedSlips, enrichedPlate.lexicon.term, zineId]
  );
  const savedWhiteSlip = React.useMemo(
    () => findSavedSlipForTouchpoint(savedSlips, 'white', enrichedPlate.inquiry.fieldOrTopic || '', zineId),
    [savedSlips, enrichedPlate.inquiry.fieldOrTopic, zineId]
  );

  const showSlipToast = (msg: string) => {
    setSlipNotice(msg);
    setTimeout(() => setSlipNotice(null), 2800);
  };

  const persistSlipForColor = async (
    color: SavedSemioticSlipColor,
    overridePlate?: SemioticPlateType
  ) => {
    const candidate = buildSlipFromTouchpointPlate(overridePlate || enrichedPlate, color, {
      uid,
      zineId,
      zineTitle,
    });
    const res = await saveSemioticSlip(uid, candidate);
    setSavedSlips(res.list);
    return res;
  };

  const handleToggleSaveSlip = async (color: SavedSemioticSlipColor) => {
    const existing =
      color === 'yellow'
        ? savedYellowSlip
        : color === 'pink'
        ? savedPinkSlip
        : savedWhiteSlip;
    if (existing) {
      const nextList = await deleteSemioticSlip(uid, existing.id);
      setSavedSlips(nextList);
      showSlipToast(
        `Removed ${color === 'yellow' ? 'Yellow' : color === 'pink' ? 'Pink' : 'White'} slip from Saved Slips.`
      );
      return;
    }
    await persistSlipForColor(color);
    showSlipToast(
      `Saved ${color === 'yellow' ? 'Yellow' : color === 'pink' ? 'Pink' : 'White'} slip for later in your Dossier.`
    );
  };

  const handleOpenSavedSlipsInDossier = () => {
    try {
      sessionStorage.setItem('mimi_pending_dossier_tab', 'slips');
    } catch {}
    window.dispatchEvent(
      new CustomEvent('mimi:open-dossier-tab', { detail: { tab: 'slips' } })
    );
  };

  const [isEditingInline, setIsEditingInline] = useState(false);
  const [draftObjectTitle, setDraftObjectTitle] = useState(enrichedPlate.object.title || '');
  const [draftObjectProv, setDraftObjectProv] = useState(enrichedPlate.object.provenanceOrPrice || '');
  const [draftObjectDesc, setDraftObjectDesc] = useState(enrichedPlate.object.description || '');
  const [draftObjectUrl, setDraftObjectUrl] = useState(
    (enrichedPlate.object as any).shoppableUrl || enrichedPlate.object.sourceUri || ''
  );
  const [draftLexTerm, setDraftLexTerm] = useState(enrichedPlate.lexicon.term || '');
  const [draftLexPos, setDraftLexPos] = useState(enrichedPlate.lexicon.partOfSpeech || '');
  const [draftLexDef, setDraftLexDef] = useState(enrichedPlate.lexicon.definition || '');
  const [draftLexUrl, setDraftLexUrl] = useState(enrichedPlate.lexicon.sourceUri || '');
  const [draftInquiryTopic, setDraftInquiryTopic] = useState(enrichedPlate.inquiry.fieldOrTopic || '');
  const [draftInquiryQuestion, setDraftInquiryQuestion] = useState(enrichedPlate.inquiry.guidingQuestion || '');
  const [draftInquiryQuery, setDraftInquiryQuery] = useState(enrichedPlate.inquiry.suggestedScryQuery || '');
  const [draftInquiryUrl, setDraftInquiryUrl] = useState(enrichedPlate.inquiry.sourceUri || '');

  const wardrobeItems = React.useMemo(() => {
    try {
      return getLocalWardrobeItems(uid) || [];
    } catch {
      return [];
    }
  }, [uid, showWardrobePicker]);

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
    const cleanObjUrl = sanitizeExternalGroundingUrl(draftObjectUrl);
    const cleanLexUrl = sanitizeExternalGroundingUrl(draftLexUrl);
    const cleanInqUrl = sanitizeExternalGroundingUrl(draftInquiryUrl);
    const nextPlate: SemioticPlateType = enrichSemioticTouchpointsWithGroundingLinks({
      ...plate,
      object: {
        ...plate.object,
        title: (draftObjectTitle || '').trim() || plate.object.title,
        provenanceOrPrice: (draftObjectProv || '').trim() || plate.object.provenanceOrPrice,
        description: (draftObjectDesc || '').trim() || plate.object.description,
        ...(cleanObjUrl ? { sourceUri: cleanObjUrl } : {}),
      },
      lexicon: {
        ...plate.lexicon,
        term: (draftLexTerm || '').trim() || plate.lexicon.term,
        partOfSpeech: (draftLexPos || '').trim() || plate.lexicon.partOfSpeech,
        definition: (draftLexDef || '').trim() || plate.lexicon.definition,
        ...(cleanLexUrl ? { sourceUri: cleanLexUrl } : {}),
      },
      inquiry: {
        ...plate.inquiry,
        fieldOrTopic: (draftInquiryTopic || '').trim() || plate.inquiry.fieldOrTopic,
        guidingQuestion: (draftInquiryQuestion || '').trim() || plate.inquiry.guidingQuestion,
        suggestedScryQuery: (draftInquiryQuery || '').trim() || plate.inquiry.suggestedScryQuery,
        ...(cleanInqUrl ? { sourceUri: cleanInqUrl } : {}),
      },
    });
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
    void persistSlipForColor('yellow');
    if (onSaveObjectToPocket) {
      onSaveObjectToPocket(plate.object);
    }
  };

  const handleSaveLexicon = () => {
    setSavedLex(true);
    setTriplicateSlip((prev) => executeTriplicateSlipPathway(prev, 'to_make'));
    void persistSlipForColor('pink');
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

  const handleBindWardrobeItem = (item: {
    id?: string;
    title: string;
    materialNote?: string;
    imageUrl?: string;
    url?: string;
  }) => {
    const updatedObject = {
      ...plate.object,
      title: item.title.trim() || plate.object.title,
      provenanceOrPrice: (item.materialNote || '').trim() || plate.object.provenanceOrPrice,
      imageUrl: item.imageUrl || plate.object.imageUrl,
      shoppableUrl: item.url?.trim() || (plate.object as any).shoppableUrl,
      linkedWardrobeItemId: item.id || (plate.object as any).linkedWardrobeItemId,
      linkedWardrobeItemLabel: item.title.trim(),
      isSavedToPocket: true,
    } as SemioticPlateType['object'];

    setDraftObjectTitle(updatedObject.title);
    setDraftObjectProv(updatedObject.provenanceOrPrice || '');
    setAttachedWardrobeLabel(item.title.trim());
    setSavedObj(true);
    setTriplicateSlip((prev) => executeTriplicateSlipPathway(prev, 'to_acquire'));

    const nextPlate = {
      ...plate,
      object: updatedObject,
    };
    if (onUpdatePlate) {
      onUpdatePlate(nextPlate);
    }
    void persistSlipForColor('yellow', enrichSemioticTouchpointsWithGroundingLinks(nextPlate));
    if (onSaveObjectToPocket) {
      onSaveObjectToPocket(updatedObject);
    }
    handleApproveSemioticAction('TO_ACQUIRE');
    setShowWardrobePicker(false);
  };

  const handleToggleLexiconSlip = () => {
    if (savedLex) {
      setSavedLex(false);
      return;
    }
    handleSaveLexicon();
    handleApproveSemioticAction('TO_LEXICON');
  };

  const handleLaunchScrySlip = () => {
    void persistSlipForColor('white');
    handleExploreInScry();
    handleApproveSemioticAction('TO_RESEARCH');
  };

  const cleanObjectTitle = sanitizeEditorialCopy(enrichedPlate.object.title);
  const cleanObjectDesc = sanitizeEditorialCopy(enrichedPlate.object.description);
  const cleanObjectProv = sanitizeEditorialCopy(enrichedPlate.object.provenanceOrPrice);
  const cleanLexDef = sanitizeEditorialCopy(enrichedPlate.lexicon.definition);
  const cleanInquiryQuestion = sanitizeEditorialCopy(enrichedPlate.inquiry.guidingQuestion);
  const cleanInquiryTopic = sanitizeEditorialCopy(enrichedPlate.inquiry.fieldOrTopic);
  const objectExternalUrl =
    sanitizeExternalGroundingUrl(
      (enrichedPlate.object as any).shoppableUrl ||
        (enrichedPlate.object as any).sourceUrl ||
        enrichedPlate.object.sourceUri
    ) || '';
  const objectExternalLabel =
    enrichedPlate.object.sourceLabel ||
    (objectExternalUrl ? `Source · ${extractDisplayHost(objectExternalUrl)}` : '');
  const lexiconExternalUrl =
    sanitizeExternalGroundingUrl(enrichedPlate.lexicon.sourceUri) || '';
  const lexiconExternalLabel =
    enrichedPlate.lexicon.sourceLabel ||
    (lexiconExternalUrl ? `Reference · ${extractDisplayHost(lexiconExternalUrl)}` : '');
  const inquiryExternalUrl =
    sanitizeExternalGroundingUrl(enrichedPlate.inquiry.sourceUri) || '';
  const inquiryExternalLabel =
    enrichedPlate.inquiry.sourceLabel ||
    (inquiryExternalUrl ? `Reference · ${extractDisplayHost(inquiryExternalUrl)}` : '');
  const inquiryExtraSources = (enrichedPlate.inquiry.searchGroundingSources || [])
    .filter((s) => Boolean(sanitizeExternalGroundingUrl(s.uri)) && s.uri !== inquiryExternalUrl)
    .slice(0, 3);

  return (
    <section
      data-testid="semiotic-touchpoints-section"
      className="py-16 md:py-24 border-t border-nous-border/70 space-y-12"
    >
      {/* Editorial Section Header (matches video_1.mov SEMIOTICS & VISUAL DIRECTIVES) */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-nous-border/70 pb-5">
        <div className="space-y-2">
          <span className="block font-mono text-[10px] uppercase tracking-[0.28em] text-[#8B1E24] dark:text-red-400 font-semibold">
            SEMIOTICS &amp; VISUAL DIRECTIVES // {registrationMark}
          </span>
          <h3 className="font-serif italic text-3xl sm:text-5xl text-nous-text tracking-tight leading-none">
            {plate.subtitle || 'Three things to carry forward.'}
          </h3>
        </div>

        {!isReadingMode && (
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                handleApplyPreset(
                  `${plate.object.title} ${plate.lexicon.term} ${Math.random()}`,
                  'THE ARCHIVIST'
                )
              }
              className="px-3 py-1.5 border border-nous-border bg-white/80 dark:bg-zinc-900 text-nous-text text-[10px] font-mono uppercase tracking-[0.16em] flex items-center gap-1.5 hover:border-nous-text transition-colors cursor-pointer"
            >
              <RefreshCw size={11} />
              <span>Resynthesize</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsEditingInline(!isEditingInline);
                if (onEdit && !onUpdatePlate) onEdit();
              }}
              className="px-3 py-1.5 border border-nous-border bg-white/80 dark:bg-zinc-900 text-nous-text text-[10px] font-mono uppercase tracking-[0.16em] flex items-center gap-1.5 hover:border-nous-text transition-colors cursor-pointer"
            >
              <Edit3 size={11} />
              <span>{isEditingInline ? 'Close Editor' : 'Edit Signal'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Inline Editor Drawer (only when Edit Signal is toggled) */}
      {isEditingInline && !isReadingMode && (
        <div className="no-print p-6 border border-nous-border bg-white dark:bg-zinc-900 space-y-5 animate-in fade-in duration-150">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border pb-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-text font-bold">
              CUSTOMIZE SEMIOTIC SIGNALS
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {ARCHETYPE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleApplyPreset(preset.seed, preset.tone)}
                  className="px-2.5 py-1 border border-nous-border text-[9px] font-mono uppercase tracking-wider text-nous-subtle hover:text-nous-text hover:border-nous-text transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleSaveInlineEdit}
                className="px-4 py-1 bg-[#141413] text-white font-mono text-[10px] uppercase tracking-widest hover:bg-black cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            <div className="space-y-2.5">
              <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                01. Object Title &amp; Material Provenance
              </label>
              <input
                type="text"
                value={draftObjectTitle}
                onChange={(e) => setDraftObjectTitle(e.target.value)}
                className="w-full px-3 py-2 bg-nous-base border border-nous-border font-serif text-sm text-nous-text"
                placeholder="Object title"
              />
              <input
                type="text"
                value={draftObjectProv}
                onChange={(e) => setDraftObjectProv(e.target.value)}
                className="w-full px-3 py-1.5 bg-nous-base border border-nous-border font-mono text-xs text-nous-subtle"
                placeholder="Material / provenance / archive price"
              />
              <textarea
                value={draftObjectDesc}
                onChange={(e) => setDraftObjectDesc(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 bg-nous-base border border-nous-border font-serif text-xs text-nous-text"
                placeholder="Commentary"
              />
              <input
                type="url"
                value={draftObjectUrl}
                onChange={(e) => setDraftObjectUrl(e.target.value)}
                className="w-full px-3 py-1.5 bg-nous-base border border-nous-border font-mono text-[11px] text-[#0D7A53]"
                placeholder="https://... (item link)"
              />
            </div>

            <div className="space-y-2.5">
              <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                02. Word to Learn &amp; Definition
              </label>
              <input
                type="text"
                value={draftLexTerm}
                onChange={(e) => setDraftLexTerm(e.target.value)}
                className="w-full px-3 py-2 bg-nous-base border border-nous-border font-serif text-sm text-nous-text"
                placeholder="Lexicon term"
              />
              <input
                type="text"
                value={draftLexPos}
                onChange={(e) => setDraftLexPos(e.target.value)}
                className="w-full px-3 py-1.5 bg-nous-base border border-nous-border font-mono text-xs text-nous-subtle"
                placeholder="Part of speech / domain"
              />
              <textarea
                value={draftLexDef}
                onChange={(e) => setDraftLexDef(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 bg-nous-base border border-nous-border font-serif text-xs text-nous-text"
                placeholder="1-sentence definition"
              />
              <input
                type="url"
                value={draftLexUrl}
                onChange={(e) => setDraftLexUrl(e.target.value)}
                className="w-full px-3 py-1.5 bg-nous-base border border-nous-border font-mono text-[11px] text-[#0D7A53]"
                placeholder="https://... (dictionary / etymology link)"
              />
            </div>

            <div className="space-y-2.5">
              <label className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                03. Concept to Learn &amp; Scry Query
              </label>
              <input
                type="text"
                value={draftInquiryTopic}
                onChange={(e) => setDraftInquiryTopic(e.target.value)}
                className="w-full px-3 py-2 bg-nous-base border border-nous-border font-serif text-sm text-nous-text"
                placeholder="Critical theme"
              />
              <textarea
                value={draftInquiryQuestion}
                onChange={(e) => setDraftInquiryQuestion(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 bg-nous-base border border-nous-border font-serif text-xs text-nous-text"
                placeholder="Core research question"
              />
              <input
                type="text"
                value={draftInquiryQuery}
                onChange={(e) => setDraftInquiryQuery(e.target.value)}
                className="w-full px-3 py-1.5 bg-nous-base border border-nous-border font-mono text-xs text-[#0D7A53]"
                placeholder="Scry query"
              />
              <input
                type="url"
                value={draftInquiryUrl}
                onChange={(e) => setDraftInquiryUrl(e.target.value)}
                className="w-full px-3 py-1.5 bg-nous-base border border-nous-border font-mono text-[11px] text-[#0D7A53]"
                placeholder="https://... (concept reference link)"
              />
            </div>
          </div>
        </div>
      )}

      {/* SEMIOTICS & VISUAL DIRECTIVES — 2-Column Editorial Signal Card Grid (matches video_1.mov) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* SIGN_01: Primary Tactile Object / Wardrobe Signal */}
        <article
          id="touchpoint_card_01"
          className="rounded-[15px] border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-6 sm:p-7 flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-nous-border/70 pb-2.5 font-mono text-[9.5px] uppercase tracking-[0.2em]">
              <span className="text-[#8B1E24] dark:text-red-400 font-bold">SIGN_01 // OBJECT</span>
              <span className="text-nous-subtle truncate max-w-[60%]">
                {cleanObjectProv || 'ARCHIVAL SPECIMEN'}
              </span>
            </div>

            <div className="space-y-2">
              <h4 className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-snug">
                {cleanObjectTitle}
              </h4>
              <p className="font-serif text-[15px] text-nous-subtle leading-relaxed">
                {cleanObjectDesc}
              </p>
            </div>

            <div className="p-3.5 rounded-[10px] bg-[#F4F2EE] dark:bg-black/30 border border-nous-border/70 space-y-1">
              <span className="block font-mono text-[8.5px] uppercase tracking-[0.22em] text-nous-subtle">
                DIRECTIVE // ITEM TO BUY OR OBSERVE
              </span>
              <p className="font-mono text-[10.5px] text-nous-text leading-relaxed">
                {cleanObjectProv || 'Pair tactile garment specimen with the issue silhouette palette.'}
              </p>
              {objectExternalUrl && (
                <a
                  href={objectExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline underline-offset-4"
                >
                  <ExternalLink size={11} />
                  <span>{objectExternalLabel}</span>
                </a>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-nous-border/70 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowWardrobePicker((prev) => !prev)}
              className="no-print font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text hover:text-[#8B1E24] underline underline-offset-4 cursor-pointer"
            >
              + Attach from Wardrobe
            </button>
            <span
              className={`px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] border ${
                savedObj || attachedWardrobeLabel
                  ? 'border-[#0D7A53]/40 bg-[#E6F7F0] text-[#0D7A53]'
                  : 'border-nous-border text-nous-subtle'
              }`}
            >
              {savedObj || attachedWardrobeLabel ? 'CURATED' : 'UNPRODUCED'}
            </span>
          </div>
        </article>

        {/* SIGN_02: Lexicon & Critical Inquiry Signal */}
        <article
          id="touchpoint_card_02"
          className="rounded-[15px] border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-6 sm:p-7 flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-nous-border/70 pb-2.5 font-mono text-[9.5px] uppercase tracking-[0.2em]">
              <span className="text-[#8B1E24] dark:text-red-400 font-bold">SIGN_02 // LEXICON &amp; INQUIRY</span>
              <span className="text-nous-subtle">
                {plate.lexicon.partOfSpeech || 'TERM'}
              </span>
            </div>

            <div className="space-y-2">
              <h4 className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-snug">
                {plate.lexicon.term}
              </h4>
              <p className="font-serif text-[15px] text-nous-subtle leading-relaxed">
                {cleanLexDef}
              </p>
            </div>

            <div className="p-3.5 rounded-[10px] bg-[#F4F2EE] dark:bg-black/30 border border-nous-border/70 space-y-1.5">
              <span className="block font-mono text-[8.5px] uppercase tracking-[0.22em] text-nous-subtle">
                DIRECTIVE // CONCEPT TO LEARN · {cleanInquiryTopic.toUpperCase()}
              </span>
              <p className="font-mono text-[10.5px] text-nous-text leading-relaxed">
                “{cleanInquiryQuestion}”
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                {lexiconExternalUrl && (
                  <a
                    href={lexiconExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline underline-offset-4"
                  >
                    <ExternalLink size={10} />
                    <span>{lexiconExternalLabel}</span>
                  </a>
                )}
                {inquiryExternalUrl && (
                  <a
                    href={inquiryExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline underline-offset-4"
                  >
                    <ExternalLink size={10} />
                    <span>{inquiryExternalLabel}</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-nous-border/70 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleExportCardPng('touchpoint_card_02', plate.lexicon.term)}
              className="no-print font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle hover:text-nous-text flex items-center gap-1 cursor-pointer"
            >
              <Download size={11} />
              <span>Export Card</span>
            </button>
            <span
              className={`px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] border ${
                savedLex
                  ? 'border-[#0D7A53]/40 bg-[#E6F7F0] text-[#0D7A53]'
                  : 'border-nous-border text-nous-subtle'
              }`}
            >
              {savedLex ? 'INDEXED' : 'PROPOSED'}
            </span>
          </div>
        </article>
      </div>

      {/* THREE THINGS TO CARRY FORWARD — UPGRADED TRIPLICATE CARBON-COPY SLIP (Yellow · Pink · White) */}
      <div
        data-testid="triplicate-slip-portal"
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-nous-subtle font-semibold block">
              THREE THINGS TO CARRY FORWARD // TRIPLICATE CARBON-COPY SLIP
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
              {triplicateSlip.starTag} · {registrationMark}
            </span>
            <button
              type="button"
              data-testid="open-saved-slips-dossier-btn"
              onClick={handleOpenSavedSlipsInDossier}
              className="no-print inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface hover:border-[#0D7A53] font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-text transition-colors cursor-pointer whitespace-nowrap"
            >
              <Bookmark size={11} className="text-[#0D7A53]" />
              <span>View Saved Slips ({savedSlips.filter((s) => s.status !== 'archived').length})</span>
            </button>
          </div>
        </div>
        {slipNotice && (
          <div
            role="status"
            aria-live="polite"
            className="no-print px-3.5 py-2 rounded-xl border border-[#0D7A53]/30 bg-[#E6F7F0] dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-200 font-mono text-[10px] flex items-center justify-between gap-2"
          >
            <span>{slipNotice}</span>
            <button
              type="button"
              onClick={handleOpenSavedSlipsInDossier}
              className="underline font-semibold cursor-pointer whitespace-nowrap"
            >
              Open in Dossier
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {/* 01 // YELLOW SLIP — OBJECT OF INTEREST (THE EDIT / WARDROBE COMMERCE PORTAL) */}
          <div
            data-testid="triplicate-slip-yellow"
            className="rounded-[15px] border border-amber-300/90 dark:border-amber-700/60 bg-[#FEF9E7] dark:bg-amber-950/25 p-6 flex flex-col justify-between gap-5 shadow-xs"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-amber-300/70 dark:border-amber-700/50 pb-2.5">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-amber-950 dark:text-amber-200 font-bold">
                  01 // ITEM TO BUY OR OBSERVE
                </span>
                <span className="font-mono text-[8.5px] uppercase tracking-widest text-amber-800/80 dark:text-amber-300/80">
                  THE EDIT / WARDROBE
                </span>
              </div>

              {plate.object.imageUrl && (
                <div className="aspect-[4/3] overflow-hidden rounded-[10px] border border-amber-900/15 bg-white/60">
                  <img
                    src={plate.object.imageUrl}
                    alt={cleanObjectTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <span className="block font-mono text-[8.5px] uppercase tracking-[0.2em] text-amber-900/70 dark:text-amber-300/75">
                  OBJECT OF INTEREST
                </span>
                <h4 className="font-serif italic text-2xl text-[#141413] dark:text-[#F9F8F6] leading-snug">
                  {cleanObjectTitle}
                </h4>
              </div>

              <div className="space-y-1">
                <span className="block font-mono text-[8.5px] uppercase tracking-[0.2em] text-amber-900/70 dark:text-amber-300/75">
                  MATERIAL / PROVENANCE NOTE
                </span>
                <p className="font-serif text-sm text-[#3A352E] dark:text-amber-100/85 leading-relaxed">
                  {cleanObjectProv || cleanObjectDesc}
                </p>
              </div>

              {objectExternalUrl && (
                <a
                  href={objectExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="touchpoint-object-link"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-900/20 dark:border-amber-600/40 bg-white/75 dark:bg-amber-950/50 font-mono text-[10px] text-amber-950 dark:text-amber-100 hover:border-amber-900/50 transition-colors"
                >
                  <ExternalLink size={11} className="shrink-0" />
                  <span className="truncate">{objectExternalLabel}</span>
                  <span className="opacity-65 shrink-0">· {extractDisplayHost(objectExternalUrl)}</span>
                </a>
              )}

              {attachedWardrobeLabel && (
                <p
                  data-testid="triplicate-wardrobe-bound-badge"
                  className="font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 flex items-center gap-1.5"
                >
                  <Check size={11} />
                  <span>Bound: {attachedWardrobeLabel}</span>
                </p>
              )}

              {actionResults.TO_ACQUIRE && (
                <p className="font-mono text-[9.5px] text-amber-900/80 dark:text-amber-200/80">
                  {actionResults.TO_ACQUIRE.summary}
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-amber-300/70 dark:border-amber-700/50 space-y-2.5">
              <button
                type="button"
                data-testid="save-yellow-slip-btn"
                aria-pressed={Boolean(savedYellowSlip)}
                onClick={() => void handleToggleSaveSlip('yellow')}
                className={`no-print w-full py-2 px-3 rounded-[10px] border font-mono text-[10px] uppercase tracking-[0.16em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  savedYellowSlip
                    ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                    : 'border-amber-900/30 dark:border-amber-600/50 bg-white/80 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100 hover:border-amber-900'
                }`}
              >
                {savedYellowSlip ? <Check size={12} /> : <Bookmark size={12} />}
                <span>{savedYellowSlip ? 'Saved Yellow Slip · Remove' : 'Save Yellow Slip for Later'}</span>
              </button>

              {canLinkWardrobeCommerce && (
                <button
                  type="button"
                  data-testid="triplicate-attach-wardrobe-button"
                  aria-expanded={showWardrobePicker}
                  onClick={() => setShowWardrobePicker((prev) => !prev)}
                  className="no-print w-full py-2.5 px-3 rounded-[10px] bg-[#141413] hover:bg-black text-white font-mono text-[10px] uppercase tracking-[0.16em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {showWardrobePicker ? <X size={12} /> : <Plus size={12} />}
                  <span>
                    {showWardrobePicker
                      ? 'Close Attachment'
                      : '+ Attach from Wardrobe / Link Item'}
                  </span>
                </button>
              )}

              {showWardrobePicker && (
                <div
                  data-testid="triplicate-wardrobe-picker"
                  className="no-print p-3.5 rounded-[12px] bg-white dark:bg-zinc-900 border border-amber-300 dark:border-amber-700/60 space-y-3 animate-in fade-in duration-150"
                >
                  {wardrobeItems.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="block font-mono text-[8.5px] uppercase tracking-[0.2em] text-nous-subtle">
                        YOUR WARDROBE ARCHIVE ({wardrobeItems.length})
                      </span>
                      <div className="max-h-36 overflow-y-auto space-y-1.5">
                        {wardrobeItems.slice(0, 8).map((item) => {
                          const extItem = item as WardrobeItem & {
                            purchaseUrl?: string;
                            sourceUrl?: string;
                            externalUrl?: string;
                          };
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() =>
                                handleBindWardrobeItem({
                                  id: item.id,
                                  title: item.title || 'Wardrobe Piece',
                                  materialNote: [item.brandOrMaker, item.materials, item.color]
                                    .filter(Boolean)
                                    .join(' · '),
                                  imageUrl: item.imageUrl,
                                  url: extItem.purchaseUrl || extItem.sourceUrl || extItem.externalUrl,
                                })
                              }
                              className="w-full text-left px-2.5 py-2 border border-nous-border hover:border-[#141413] bg-[#F9F8F6] dark:bg-zinc-800 transition-colors cursor-pointer"
                            >
                              <span className="block font-serif italic text-sm text-nous-text truncate">
                                {item.title || 'Untitled Garment'}
                              </span>
                              <span className="block font-mono text-[9px] text-nous-subtle truncate">
                                {[item.brandOrMaker, item.category, item.materials]
                                  .filter(Boolean)
                                  .join(' · ') || 'Wardrobe Specimen'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 pt-1 border-t border-nous-border/60 first:border-t-0 first:pt-0">
                    <span className="block font-mono text-[8.5px] uppercase tracking-[0.2em] text-nous-subtle">
                      LINK GARMENT, OBJECT OR SHOPPABLE URL
                    </span>
                    <input
                      type="text"
                      aria-label="Wardrobe item title"
                      value={linkTitleInput}
                      onChange={(e) => setLinkTitleInput(e.target.value)}
                      placeholder="Item Title (e.g. Raw Silk Trench Coat)"
                      className="w-full px-2.5 py-1.5 border border-nous-border bg-[#F9F8F6] dark:bg-zinc-800 font-serif text-sm text-nous-text"
                    />
                    <input
                      type="text"
                      aria-label="Material or provenance note"
                      value={linkMaterialInput}
                      onChange={(e) => setLinkMaterialInput(e.target.value)}
                      placeholder="Material / Provenance Note"
                      className="w-full px-2.5 py-1.5 border border-nous-border bg-[#F9F8F6] dark:bg-zinc-800 font-mono text-[10px] text-nous-text"
                    />
                    <input
                      type="url"
                      aria-label="Shoppable URL"
                      value={linkUrlInput}
                      onChange={(e) => setLinkUrlInput(e.target.value)}
                      placeholder="https://... (optional shoppable link)"
                      className="w-full px-2.5 py-1.5 border border-nous-border bg-[#F9F8F6] dark:bg-zinc-800 font-mono text-[10px] text-nous-text"
                    />
                    <button
                      type="button"
                      data-testid="triplicate-wardrobe-bind-submit"
                      onClick={() =>
                        handleBindWardrobeItem({
                          title: linkTitleInput || cleanObjectTitle,
                          materialNote: linkMaterialInput || cleanObjectProv,
                          url: linkUrlInput,
                        })
                      }
                      className="w-full py-2 bg-[#8B1E24] hover:bg-[#6E161B] text-white font-mono text-[9.5px] uppercase tracking-[0.18em] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Link2 size={11} />
                      <span>Bind to Yellow Slip</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 02 // PINK SLIP — LEXICON ADDITION */}
          <div
            data-testid="triplicate-slip-pink"
            className="rounded-[15px] border border-rose-300/90 dark:border-rose-800/60 bg-[#FDF2F4] dark:bg-rose-950/25 p-6 flex flex-col justify-between gap-5 shadow-xs"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-rose-300/70 dark:border-rose-800/50 pb-2.5">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-rose-950 dark:text-rose-200 font-bold">
                  02 // WORD TO LEARN
                </span>
                <span className="font-mono text-[8.5px] uppercase tracking-widest text-rose-800/80 dark:text-rose-300/80">
                  {plate.lexicon.partOfSpeech || 'ETYMOLOGY'}
                </span>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-serif italic text-3xl text-[#141413] dark:text-[#F9F8F6] leading-tight">
                  {plate.lexicon.term}
                </h4>
                {plate.lexicon.etymologyOrCadence && (
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-rose-900/75 dark:text-rose-200/75">
                    {plate.lexicon.etymologyOrCadence}
                  </p>
                )}
              </div>

              <p className="font-serif text-[15px] text-[#3A2E31] dark:text-rose-100/85 leading-relaxed">
                {cleanLexDef}
              </p>

              {lexiconExternalUrl && (
                <a
                  href={lexiconExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="touchpoint-lexicon-link"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rose-900/20 dark:border-rose-700/50 bg-white/75 dark:bg-rose-950/50 font-mono text-[10px] text-rose-950 dark:text-rose-100 hover:border-rose-900/50 transition-colors"
                >
                  <ExternalLink size={11} className="shrink-0" />
                  <span className="truncate">{lexiconExternalLabel}</span>
                  <span className="opacity-65 shrink-0">· {extractDisplayHost(lexiconExternalUrl)}</span>
                </a>
              )}

              {actionResults.TO_LEXICON && (
                <p className="font-mono text-[9.5px] text-rose-900/80 dark:text-rose-200/80">
                  {actionResults.TO_LEXICON.summary}
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-rose-300/70 dark:border-rose-800/50 space-y-2.5">
              <button
                type="button"
                data-testid="save-pink-slip-btn"
                aria-pressed={Boolean(savedPinkSlip)}
                onClick={() => void handleToggleSaveSlip('pink')}
                className={`no-print w-full py-2 px-3 rounded-[10px] border font-mono text-[10px] uppercase tracking-[0.16em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  savedPinkSlip
                    ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                    : 'border-rose-900/30 dark:border-rose-700/50 bg-white/80 dark:bg-rose-950/50 text-rose-950 dark:text-rose-100 hover:border-rose-900'
                }`}
              >
                {savedPinkSlip ? <Check size={12} /> : <Bookmark size={12} />}
                <span>{savedPinkSlip ? 'Saved Pink Slip · Remove' : 'Save Pink Slip for Later'}</span>
              </button>

              <button
                type="button"
                data-testid="triplicate-save-lexicon-button"
                aria-pressed={savedLex}
                onClick={handleToggleLexiconSlip}
                className={`no-print w-full py-2.5 px-3 rounded-[10px] font-mono text-[10px] uppercase tracking-[0.16em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  savedLex
                    ? 'bg-[#0D7A53] text-white'
                    : 'bg-[#141413] hover:bg-black text-white'
                }`}
              >
                {savedLex ? <Check size={12} /> : <Plus size={12} />}
                <span>{savedLex ? 'Saved to Lexicon' : '+ Save to Lexicon'}</span>
              </button>
            </div>
          </div>

          {/* 03 // WHITE SLIP — RELATIVE INQUIRY */}
          <div
            data-testid="triplicate-slip-white"
            className="rounded-[15px] border border-nous-border bg-white dark:bg-zinc-900 p-6 flex flex-col justify-between gap-5 shadow-xs"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-nous-border pb-2.5">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-text font-bold">
                  03 // CONCEPT TO LEARN
                </span>
                <span className="font-mono text-[8.5px] uppercase tracking-widest text-nous-subtle">
                  SCRY &amp; SOURCES
                </span>
              </div>

              <div className="space-y-2">
                <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                  {cleanInquiryTopic}
                </span>
                <p className="font-serif italic text-xl text-nous-text leading-relaxed">
                  “{cleanInquiryQuestion}”
                </p>
              </div>

              {plate.inquiry.suggestedScryQuery && (
                <p className="font-mono text-[10px] text-nous-subtle border-l-2 border-nous-text/30 pl-3">
                  {plate.inquiry.suggestedScryQuery}
                </p>
              )}

              {(inquiryExternalUrl || inquiryExtraSources.length > 0) && (
                <div className="space-y-1.5 pt-1">
                  {inquiryExternalUrl && (
                    <a
                      href={inquiryExternalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="touchpoint-inquiry-link"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-zinc-800/70 font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:border-[#0D7A53] transition-colors max-w-full"
                    >
                      <ExternalLink size={11} className="shrink-0" />
                      <span className="truncate">{inquiryExternalLabel}</span>
                      <span className="opacity-65 shrink-0">· {extractDisplayHost(inquiryExternalUrl)}</span>
                    </a>
                  )}
                  {inquiryExtraSources.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {inquiryExtraSources.map((src) => (
                        <a
                          key={src.uri}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[9.5px] text-nous-subtle hover:text-[#0D7A53] underline underline-offset-2"
                        >
                          <ExternalLink size={9} />
                          <span className="truncate max-w-[180px]">{src.title || extractDisplayHost(src.uri)}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-nous-border space-y-2.5">
              <button
                type="button"
                data-testid="save-white-slip-btn"
                aria-pressed={Boolean(savedWhiteSlip)}
                onClick={() => void handleToggleSaveSlip('white')}
                className={`no-print w-full py-2 px-3 rounded-[10px] border font-mono text-[10px] uppercase tracking-[0.16em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  savedWhiteSlip
                    ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                    : 'border-nous-border bg-[#FAF8F5] dark:bg-zinc-800/70 text-nous-text hover:border-[#141413]'
                }`}
              >
                {savedWhiteSlip ? <Check size={12} /> : <Bookmark size={12} />}
                <span>{savedWhiteSlip ? 'Saved White Slip · Remove' : 'Save White Slip for Later'}</span>
              </button>

              <button
                type="button"
                data-testid="triplicate-explore-scry-button"
                onClick={handleLaunchScrySlip}
                className="no-print w-full py-2.5 px-3 rounded-[10px] border border-[#141413] bg-transparent hover:bg-[#141413] text-[#141413] dark:text-[#F9F8F6] dark:border-white/50 dark:hover:bg-white dark:hover:text-[#141413] hover:text-white font-mono text-[10px] uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Explore in Scry</span>
                <ArrowRight size={12} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

import React, { useEffect, useState } from 'react';
import {
  canvasToPngBlob,
  captureElementToPngBlob,
  createPngExportAsset,
  distributePngAssets,
  sanitizePngFilename,
} from '../utils/pngExportEngine';
import {
  NativeSemioticInstrumentRef,
  SavedSemioticSlip,
  SavedSemioticSlipColor,
  SemioticActionDestination,
  SemioticActionExecutionResult,
  SemioticTouchpointsPlate as SemioticPlateType,
  TriplicateSlipState,
  WardrobeItem,
} from '../types';
import { resolveSemioticObjectDestination } from '../utils/monographEnclosure';
import {
  ExternalLink,
  Bookmark,
  Check,
  Edit3,
  ArrowRight,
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
import {
  scrapeOpenGraphLink,
  type OpenGraphScrapedResult,
} from '../services/geminiService';

const linkPreviewCache = new Map<string, OpenGraphScrapedResult>();

interface SemioticLinkPreviewCardProps {
  url: string;
  fallbackLabel?: string;
  variant: 'yellow' | 'pink' | 'white';
  testId?: string;
  compact?: boolean;
}

const SemioticLinkPreviewCard: React.FC<SemioticLinkPreviewCardProps> = ({
  url,
  fallbackLabel,
  variant,
  testId,
  compact = false,
}) => {
  const cleanUrl = sanitizeExternalGroundingUrl(url) || '';
  const host = extractDisplayHost(cleanUrl) || fallbackLabel || cleanUrl;
  const [preview, setPreview] = useState<OpenGraphScrapedResult | null>(() =>
    cleanUrl ? linkPreviewCache.get(cleanUrl) || null : null
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!cleanUrl) {
      setPreview(null);
      setLoading(false);
      return;
    }
    const cached = linkPreviewCache.get(cleanUrl);
    if (cached) {
      setPreview(cached);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setPreview(null);
    setLoading(true);
    const timer = window.setTimeout(() => {
      void scrapeOpenGraphLink(cleanUrl)
        .then((res) => {
          if (cancelled) return;
          if (res && (res.title || res.description || res.imageUrl || res.base64Data || res.domain)) {
            linkPreviewCache.set(cleanUrl, res);
            setPreview(res);
          }
        })
        .catch(() => {
          // Non-fatal: keep clean host & URL preview card even for guests or blocked domains
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, compact ? 350 : 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cleanUrl, compact]);

  if (!cleanUrl) return null;

  const borderTheme =
    variant === 'yellow'
      ? 'border-amber-900/20 dark:border-amber-600/40 bg-white/90 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100 hover:border-amber-900/55'
      : variant === 'pink'
      ? 'border-rose-900/20 dark:border-rose-700/45 bg-white/90 dark:bg-rose-950/50 text-rose-950 dark:text-rose-100 hover:border-rose-900/55'
      : 'border-nous-border bg-[#FAF8F5] dark:bg-zinc-800/80 text-nous-text hover:border-[#0D7A53]';

  const accentText =
    variant === 'yellow'
      ? 'text-amber-900/80 dark:text-amber-300'
      : variant === 'pink'
      ? 'text-rose-900/80 dark:text-rose-300'
      : 'text-[#0D7A53] dark:text-emerald-300';

  const displayTitle = (preview?.title || '').trim() || fallbackLabel || host;
  const displaySite = (preview?.domain || '').trim() || host;
  const displayDesc = (preview?.description || '').trim();
  const displayImage =
    preview?.imageUrl && /^https?:\/\//i.test(preview.imageUrl)
      ? preview.imageUrl
      : preview?.base64Data
      ? `data:${preview.mimeType || 'image/jpeg'};base64,${preview.base64Data}`
      : '';

  return (
    <a
      href={cleanUrl}
      target="_blank"
      rel="noopener noreferrer"
      data-testid={testId}
      data-preview-url={cleanUrl}
      className={`group flex items-start gap-2.5 w-full min-w-0 rounded-xl border transition-colors ${
        compact ? 'p-2' : 'p-2.5'
      } ${borderTheme}`}
    >
      {displayImage && !compact && (
        <img
          src={displayImage}
          alt={displayTitle}
          referrerPolicy="no-referrer"
          className="w-12 h-12 rounded-lg object-cover shrink-0 border border-black/10 bg-black/5"
        />
      )}
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className={`flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-wider ${accentText}`}>
          <ExternalLink size={10} className="shrink-0" />
          <span className="truncate min-w-0">{displaySite}</span>
          {loading && <span className="opacity-60 shrink-0">· syncing…</span>}
        </div>
        <p className="font-serif text-[13px] leading-snug font-medium truncate group-hover:underline">
          {displayTitle}
        </p>
        {!compact && displayDesc && (
          <p className="font-sans text-[11px] opacity-75 line-clamp-2 leading-snug">
            {displayDesc}
          </p>
        )}
        <p className="font-mono text-[9px] opacity-60 truncate">
          {cleanUrl.replace(/^https?:\/\//i, '')}
        </p>
      </div>
    </a>
  );
};

interface SemioticTouchpointsPlateProps {
  plate: SemioticPlateType;
  zineId?: string;
  zineTitle?: string;
  canLinkWardrobeCommerce?: boolean;
  isReadingMode?: boolean;
  onEdit?: () => void;
  onUpdatePlate?: (updated: SemioticPlateType) => void;
  onSavePlate?: () => void;
  isPlateSaved?: boolean;
  onSaveObjectToPocket?: (object: SemioticPlateType['object']) => void;
  onSaveLexiconToPocket?: (lexicon: SemioticPlateType['lexicon']) => void;
  onExploreInScry?: (inquiry: SemioticPlateType['inquiry']) => void;
  onOpenNativeInstrument?: (instrument: NativeSemioticInstrumentRef) => void;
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
  onSavePlate,
  isPlateSaved = false,
  onSaveObjectToPocket,
  onSaveLexiconToPocket,
  onExploreInScry,
  onOpenNativeInstrument,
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
    (enrichedPlate.object as any).shoppableUrl ||
      (enrichedPlate.object as any).sourceUrl ||
      enrichedPlate.object.sourceUri ||
      ''
  );
  const [draftLexTerm, setDraftLexTerm] = useState(enrichedPlate.lexicon.term || '');
  const [draftLexPos, setDraftLexPos] = useState(enrichedPlate.lexicon.partOfSpeech || '');
  const [draftLexDef, setDraftLexDef] = useState(enrichedPlate.lexicon.definition || '');
  const [draftLexUrl, setDraftLexUrl] = useState(enrichedPlate.lexicon.sourceUri || '');
  const [draftInquiryTopic, setDraftInquiryTopic] = useState(enrichedPlate.inquiry.fieldOrTopic || '');
  const [draftInquiryQuestion, setDraftInquiryQuestion] = useState(enrichedPlate.inquiry.guidingQuestion || '');
  const [draftInquiryQuery, setDraftInquiryQuery] = useState(enrichedPlate.inquiry.suggestedScryQuery || '');
  const [draftInquiryUrl, setDraftInquiryUrl] = useState(enrichedPlate.inquiry.sourceUri || '');

  // Keep editor draft fields synchronized whenever the underlying plate changes
  useEffect(() => {
    setDraftObjectTitle(enrichedPlate.object.title || '');
    setDraftObjectProv(enrichedPlate.object.provenanceOrPrice || '');
    setDraftObjectDesc(enrichedPlate.object.description || '');
    setDraftObjectUrl(
      (enrichedPlate.object as any).shoppableUrl ||
        (enrichedPlate.object as any).sourceUrl ||
        enrichedPlate.object.sourceUri ||
        ''
    );
    setDraftLexTerm(enrichedPlate.lexicon.term || '');
    setDraftLexPos(enrichedPlate.lexicon.partOfSpeech || '');
    setDraftLexDef(enrichedPlate.lexicon.definition || '');
    setDraftLexUrl(enrichedPlate.lexicon.sourceUri || '');
    setDraftInquiryTopic(enrichedPlate.inquiry.fieldOrTopic || '');
    setDraftInquiryQuestion(enrichedPlate.inquiry.guidingQuestion || '');
    setDraftInquiryQuery(enrichedPlate.inquiry.suggestedScryQuery || '');
    setDraftInquiryUrl(enrichedPlate.inquiry.sourceUri || '');
  }, [enrichedPlate]);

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
    setDraftObjectUrl(generated.object.sourceUri || '');
    setDraftLexTerm(generated.lexicon.term || '');
    setDraftLexPos(generated.lexicon.partOfSpeech || '');
    setDraftLexDef(generated.lexicon.definition || '');
    setDraftLexUrl(generated.lexicon.sourceUri || '');
    setDraftInquiryTopic(generated.inquiry.fieldOrTopic || '');
    setDraftInquiryQuestion(generated.inquiry.guidingQuestion || '');
    setDraftInquiryQuery(generated.inquiry.suggestedScryQuery || '');
    setDraftInquiryUrl(generated.inquiry.sourceUri || '');
    if (onUpdatePlate) {
      onUpdatePlate(generated);
    }
  };

  const handleSaveInlineEdit = () => {
    const normalizeUrlInput = (raw: string): string => {
      const trimmed = (raw || '').trim();
      if (!trimmed) return '';
      const withProto = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
      return sanitizeExternalGroundingUrl(withProto) || '';
    };

    const cleanObjUrl = normalizeUrlInput(draftObjectUrl);
    const cleanLexUrl = normalizeUrlInput(draftLexUrl);
    const cleanInqUrl = normalizeUrlInput(draftInquiryUrl);

    const nextObject: any = {
      ...plate.object,
      title: (draftObjectTitle || '').trim() || plate.object.title,
      provenanceOrPrice: (draftObjectProv || '').trim() || plate.object.provenanceOrPrice,
      description: (draftObjectDesc || '').trim() || plate.object.description,
      sourceUri: cleanObjUrl || undefined,
      sourceLabel: cleanObjUrl ? extractDisplayHost(cleanObjUrl) : undefined,
      shoppableUrl: cleanObjUrl || undefined,
      sourceUrl: cleanObjUrl || undefined,
    };

    const nextLexicon: any = {
      ...plate.lexicon,
      term: (draftLexTerm || '').trim() || plate.lexicon.term,
      partOfSpeech: (draftLexPos || '').trim() || plate.lexicon.partOfSpeech,
      definition: (draftLexDef || '').trim() || plate.lexicon.definition,
      sourceUri: cleanLexUrl || undefined,
      sourceLabel: cleanLexUrl ? extractDisplayHost(cleanLexUrl) : undefined,
    };

    const existingInquirySources = (plate.inquiry.searchGroundingSources || []).filter(
      (s) => s?.uri && s.uri !== plate.inquiry.sourceUri && s.uri !== cleanInqUrl
    );
    const nextInquiry: any = {
      ...plate.inquiry,
      fieldOrTopic: (draftInquiryTopic || '').trim() || plate.inquiry.fieldOrTopic,
      guidingQuestion: (draftInquiryQuestion || '').trim() || plate.inquiry.guidingQuestion,
      suggestedScryQuery: (draftInquiryQuery || '').trim() || plate.inquiry.suggestedScryQuery,
      sourceUri: cleanInqUrl || undefined,
      sourceLabel: cleanInqUrl ? extractDisplayHost(cleanInqUrl) : undefined,
      searchGroundingSources: cleanInqUrl
        ? [{ title: extractDisplayHost(cleanInqUrl), uri: cleanInqUrl }, ...existingInquirySources]
        : existingInquirySources,
    };

    const nextPlate: SemioticPlateType = enrichSemioticTouchpointsWithGroundingLinks({
      ...plate,
      object: nextObject,
      lexicon: nextLexicon,
      inquiry: nextInquiry,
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
          ctx.fillText('MIMI · SEMIOTIC SPECIMEN', 64, 96);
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
        shareText: `${cardTitle} — Semiotic Specimen Card`,
      });
    } catch (err) {
      console.warn('Failed to export specimen card PNG:', err);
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
    const cleanWardrobeUrl = item.url?.trim()
      ? sanitizeExternalGroundingUrl(
          /^[a-z][a-z0-9+.-]*:/i.test(item.url.trim()) ? item.url.trim() : `https://${item.url.trim()}`
        )
      : undefined;
    const updatedObject = {
      ...plate.object,
      title: item.title.trim() || plate.object.title,
      provenanceOrPrice: (item.materialNote || '').trim() || plate.object.provenanceOrPrice,
      imageUrl: item.imageUrl || plate.object.imageUrl,
      shoppableUrl: cleanWardrobeUrl || (plate.object as any).shoppableUrl,
      sourceUri: cleanWardrobeUrl || plate.object.sourceUri,
      sourceLabel: cleanWardrobeUrl ? extractDisplayHost(cleanWardrobeUrl) : plate.object.sourceLabel,
      linkedWardrobeItemId: item.id || (plate.object as any).linkedWardrobeItemId,
      linkedWardrobeItemLabel: item.title.trim(),
      isSavedToPocket: true,
    } as SemioticPlateType['object'];

    setDraftObjectTitle(updatedObject.title);
    setDraftObjectProv(updatedObject.provenanceOrPrice || '');
    if (cleanWardrobeUrl) setDraftObjectUrl(cleanWardrobeUrl);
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
    (objectExternalUrl ? extractDisplayHost(objectExternalUrl) : '');
  const lexiconExternalUrl =
    sanitizeExternalGroundingUrl(enrichedPlate.lexicon.sourceUri) || '';
  const lexiconExternalLabel =
    enrichedPlate.lexicon.sourceLabel ||
    (lexiconExternalUrl ? extractDisplayHost(lexiconExternalUrl) : '');
  const inquiryExternalUrl =
    sanitizeExternalGroundingUrl(enrichedPlate.inquiry.sourceUri) || '';
  const inquiryExternalLabel =
    enrichedPlate.inquiry.sourceLabel ||
    (inquiryExternalUrl ? extractDisplayHost(inquiryExternalUrl) : '');
  const inquiryExtraSources = (enrichedPlate.inquiry.searchGroundingSources || [])
    .filter((s) => Boolean(sanitizeExternalGroundingUrl(s.uri)) && s.uri !== inquiryExternalUrl)
    .slice(0, 3);

  const activeSavedCount = savedSlips.filter((s) => s.status !== 'archived').length;

  return (
    <section
      data-testid="semiotic-touchpoints-section"
      className="py-14 md:py-20 border-t border-nous-border/70 space-y-8"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-nous-border/70 pb-5">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle">
            <span className="text-[#8B1E24] dark:text-red-400 font-semibold">
              Semiotic Touchpoints
            </span>
            <span aria-hidden="true" className="opacity-45">·</span>
            <span>{registrationMark}</span>
          </div>
          <h3 className="font-serif italic text-3xl sm:text-4xl text-nous-text tracking-tight leading-tight">
            {plate.subtitle || 'Three things to carry forward.'}
          </h3>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="open-saved-slips-dossier-btn"
            onClick={handleOpenSavedSlipsInDossier}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-nous-border bg-white/80 dark:bg-zinc-900 hover:border-[#0D7A53] font-mono text-[10px] uppercase tracking-[0.14em] text-nous-text transition-colors cursor-pointer whitespace-nowrap"
          >
            <Bookmark size={11} className="text-[#0D7A53]" />
            <span>Saved Slips ({activeSavedCount})</span>
          </button>

          {!isReadingMode && onSavePlate && (
            <button
              type="button"
              data-testid="save-semiotic-plate-btn"
              onClick={onSavePlate}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                isPlateSaved
                  ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                  : 'border-nous-border bg-white/80 dark:bg-zinc-900 hover:border-[#0D7A53] text-nous-text'
              }`}
            >
              {isPlateSaved ? <Check size={11} /> : <Bookmark size={11} />}
              <span>{isPlateSaved ? 'Saved' : 'Save Plate'}</span>
            </button>
          )}

          {!isReadingMode && (
            <>
              <button
                type="button"
                onClick={() =>
                  handleApplyPreset(
                    `${plate.object.title} ${plate.lexicon.term} ${Math.random()}`,
                    'THE ARCHIVIST'
                  )
                }
                className="px-3 py-1.5 rounded-lg border border-nous-border bg-white/80 dark:bg-zinc-900 text-nous-text text-[10px] font-mono uppercase tracking-[0.14em] inline-flex items-center gap-1.5 hover:border-nous-text transition-colors cursor-pointer"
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
                className="px-3 py-1.5 rounded-lg border border-nous-border bg-white/80 dark:bg-zinc-900 text-nous-text text-[10px] font-mono uppercase tracking-[0.14em] inline-flex items-center gap-1.5 hover:border-nous-text transition-colors cursor-pointer"
              >
                <Edit3 size={11} />
                <span>{isEditingInline ? 'Close Editor' : 'Edit'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Inline Editor Drawer */}
      {isEditingInline && !isReadingMode && (
        <div className="no-print p-6 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 space-y-5 animate-in fade-in duration-150">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border pb-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-text font-semibold">
              Customize Semiotic Touchpoints
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {ARCHETYPE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleApplyPreset(preset.seed, preset.tone)}
                  className="px-2.5 py-1 rounded-md border border-nous-border text-[9.5px] font-mono uppercase tracking-wider text-nous-subtle hover:text-nous-text hover:border-nous-text transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleSaveInlineEdit}
                className="px-4 py-1 rounded-md bg-[#141413] text-white font-mono text-[10px] uppercase tracking-wider hover:bg-black cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            <div className="space-y-2.5">
              <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                01 · Object &amp; Provenance
              </label>
              <input
                type="text"
                value={draftObjectTitle}
                onChange={(e) => setDraftObjectTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-nous-base border border-nous-border font-serif text-sm text-nous-text"
                placeholder="Object title"
              />
              <input
                type="text"
                value={draftObjectProv}
                onChange={(e) => setDraftObjectProv(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-nous-base border border-nous-border font-mono text-xs text-nous-subtle"
                placeholder="Material / provenance / price"
              />
              <textarea
                value={draftObjectDesc}
                onChange={(e) => setDraftObjectDesc(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 rounded-lg bg-nous-base border border-nous-border font-serif text-xs text-nous-text"
                placeholder="Commentary"
              />
              <input
                type="url"
                data-testid="edit-touchpoint-object-url"
                value={draftObjectUrl}
                onChange={(e) => setDraftObjectUrl(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-nous-base border border-nous-border font-mono text-[11px] text-[#0D7A53]"
                placeholder="https://... (item link)"
              />
              {draftObjectUrl.trim() && (
                <SemioticLinkPreviewCard
                  url={/^[a-z][a-z0-9+.-]*:/i.test(draftObjectUrl.trim()) ? draftObjectUrl.trim() : `https://${draftObjectUrl.trim()}`}
                  variant="yellow"
                  compact
                />
              )}
            </div>

            <div className="space-y-2.5">
              <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                02 · Word &amp; Definition
              </label>
              <input
                type="text"
                value={draftLexTerm}
                onChange={(e) => setDraftLexTerm(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-nous-base border border-nous-border font-serif text-sm text-nous-text"
                placeholder="Lexicon term"
              />
              <input
                type="text"
                value={draftLexPos}
                onChange={(e) => setDraftLexPos(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-nous-base border border-nous-border font-mono text-xs text-nous-subtle"
                placeholder="Part of speech / domain"
              />
              <textarea
                value={draftLexDef}
                onChange={(e) => setDraftLexDef(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 rounded-lg bg-nous-base border border-nous-border font-serif text-xs text-nous-text"
                placeholder="Definition"
              />
              <input
                type="url"
                data-testid="edit-touchpoint-lexicon-url"
                value={draftLexUrl}
                onChange={(e) => setDraftLexUrl(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-nous-base border border-nous-border font-mono text-[11px] text-[#0D7A53]"
                placeholder="https://... (dictionary / etymology link)"
              />
              {draftLexUrl.trim() && (
                <SemioticLinkPreviewCard
                  url={/^[a-z][a-z0-9+.-]*:/i.test(draftLexUrl.trim()) ? draftLexUrl.trim() : `https://${draftLexUrl.trim()}`}
                  variant="pink"
                  compact
                />
              )}
            </div>

            <div className="space-y-2.5">
              <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                03 · Concept &amp; Scry Query
              </label>
              <input
                type="text"
                value={draftInquiryTopic}
                onChange={(e) => setDraftInquiryTopic(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-nous-base border border-nous-border font-serif text-sm text-nous-text"
                placeholder="Critical theme"
              />
              <textarea
                value={draftInquiryQuestion}
                onChange={(e) => setDraftInquiryQuestion(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 rounded-lg bg-nous-base border border-nous-border font-serif text-xs text-nous-text"
                placeholder="Guiding question"
              />
              <input
                type="text"
                value={draftInquiryQuery}
                onChange={(e) => setDraftInquiryQuery(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-nous-base border border-nous-border font-mono text-xs text-[#0D7A53]"
                placeholder="Scry query"
              />
              <input
                type="url"
                data-testid="edit-touchpoint-inquiry-url"
                value={draftInquiryUrl}
                onChange={(e) => setDraftInquiryUrl(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-nous-base border border-nous-border font-mono text-[11px] text-[#0D7A53]"
                placeholder="https://... (concept reference link)"
              />
              {draftInquiryUrl.trim() && (
                <SemioticLinkPreviewCard
                  url={/^[a-z][a-z0-9+.-]*:/i.test(draftInquiryUrl.trim()) ? draftInquiryUrl.trim() : `https://${draftInquiryUrl.trim()}`}
                  variant="white"
                  compact
                />
              )}
            </div>
          </div>
        </div>
      )}

      {slipNotice && (
        <div
          role="status"
          aria-live="polite"
          className="no-print px-4 py-2.5 rounded-xl border border-[#0D7A53]/30 bg-[#E6F7F0] dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-200 font-mono text-[10.5px] flex items-center justify-between gap-3"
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

      {/* UNIFIED TRIPLICATE SLIP GRID — Yellow (Object) · Pink (Word) · White (Concept) */}
      <div
        data-testid="triplicate-slip-portal"
        className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch"
      >
        {/* 01 · YELLOW SLIP — OBJECT TO BUY OR OBSERVE */}
        <article
          id="touchpoint_card_01"
          data-testid="triplicate-slip-yellow"
          className="min-w-0 rounded-2xl border border-amber-300/85 dark:border-amber-700/55 bg-[#FEFBF0] dark:bg-amber-950/25 p-6 flex flex-col justify-between gap-5 shadow-xs"
        >
          <div className="space-y-4 min-w-0">
            <div className="flex items-center justify-between gap-2 border-b border-amber-300/65 dark:border-amber-700/45 pb-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-950 dark:text-amber-200 font-semibold">
                01 · Yellow Slip · Object
              </span>
              <span className="font-mono text-[9.5px] uppercase tracking-wider text-amber-800/80 dark:text-amber-300/80 shrink-0">
                {savedObj || attachedWardrobeLabel ? 'Curated' : 'To Observe'}
              </span>
            </div>

            {plate.object.imageUrl && (
              <div className="aspect-[4/3] overflow-hidden rounded-xl border border-amber-900/15 bg-white/60">
                <img
                  src={plate.object.imageUrl}
                  alt={cleanObjectTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="space-y-1.5 min-w-0">
              <h4 className="font-serif italic text-2xl sm:text-[26px] text-[#141413] dark:text-[#F9F8F6] leading-snug break-words">
                {cleanObjectTitle}
              </h4>
              {cleanObjectProv && (
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-amber-900/75 dark:text-amber-300/80 break-words">
                  {cleanObjectProv}
                </p>
              )}
            </div>

            {cleanObjectDesc && (
              <p className="font-serif text-[15px] text-[#3A352E] dark:text-amber-100/85 leading-relaxed break-words">
                {cleanObjectDesc}
              </p>
            )}

            {(() => {
              const resolvedDest = resolveSemioticObjectDestination(
                enrichedPlate.object,
                objectExternalUrl,
                objectExternalLabel
              );
              if (resolvedDest.kind === 'native_mimi') {
                const inst = resolvedDest.instrument;
                return (
                  <button
                    type="button"
                    data-testid="touchpoint-native-instrument-btn"
                    onClick={() => onOpenNativeInstrument?.(inst)}
                    className="group w-full text-left rounded-xl border border-[#0D7A53]/35 bg-white hover:border-[#0D7A53] p-3 transition-colors cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#0D7A53] font-semibold">
                      <span className="truncate">{inst.badgeLabel}</span>
                      <ArrowRight
                        size={11}
                        className="shrink-0 group-hover:translate-x-0.5 transition-transform"
                      />
                    </div>
                    <div className="font-serif italic text-[15px] text-[#141413] leading-snug">
                      {inst.actionLabel}
                    </div>
                    {inst.secondaryLabel && (
                      <div className="font-mono text-[9.5px] text-[#6E6A63]">
                        {inst.secondaryLabel}
                      </div>
                    )}
                  </button>
                );
              }
              if (resolvedDest.kind === 'external_url') {
                return (
                  <SemioticLinkPreviewCard
                    url={resolvedDest.url}
                    fallbackLabel={resolvedDest.label}
                    variant="yellow"
                    testId="touchpoint-object-link"
                  />
                );
              }
              return null;
            })()}

            {attachedWardrobeLabel && (
              <p
                data-testid="triplicate-wardrobe-bound-badge"
                className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 flex items-center gap-1.5"
              >
                <Check size={11} className="shrink-0" />
                <span className="truncate">Bound: {attachedWardrobeLabel}</span>
              </p>
            )}

            {actionResults.TO_ACQUIRE && (
              <p className="font-mono text-[10px] text-amber-900/80 dark:text-amber-200/80">
                {actionResults.TO_ACQUIRE.summary}
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-amber-300/65 dark:border-amber-700/45 space-y-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="save-yellow-slip-btn"
                aria-pressed={Boolean(savedYellowSlip)}
                onClick={() => void handleToggleSaveSlip('yellow')}
                className={`no-print flex-1 py-2 px-3 rounded-lg border font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  savedYellowSlip
                    ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                    : 'border-amber-900/30 dark:border-amber-600/50 bg-white/85 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100 hover:border-amber-900'
                }`}
              >
                {savedYellowSlip ? <Check size={12} /> : <Bookmark size={12} />}
                <span>{savedYellowSlip ? 'Saved Slip' : 'Save for Later'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleExportCardPng('touchpoint_card_01', cleanObjectTitle)}
                title="Download Specimen Card PNG"
                aria-label="Download Object Specimen Card"
                className="no-print p-2 rounded-lg border border-amber-900/25 dark:border-amber-600/40 bg-white/80 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 hover:border-amber-900 transition-colors cursor-pointer shrink-0"
              >
                <Download size={13} />
              </button>
            </div>

            {canLinkWardrobeCommerce && (
              <button
                type="button"
                data-testid="triplicate-attach-wardrobe-button"
                aria-expanded={showWardrobePicker}
                onClick={() => setShowWardrobePicker((prev) => !prev)}
                className="no-print w-full py-2.5 px-3 rounded-lg bg-[#141413] hover:bg-black text-white font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {showWardrobePicker ? <X size={12} /> : <Plus size={12} />}
                <span>{showWardrobePicker ? 'Close Wardrobe Picker' : 'Attach from Wardrobe'}</span>
              </button>
            )}

            {showWardrobePicker && (
              <div
                data-testid="triplicate-wardrobe-picker"
                className="no-print p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-amber-300 dark:border-amber-700/60 space-y-3 animate-in fade-in duration-150"
              >
                {wardrobeItems.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                      Your Wardrobe ({wardrobeItems.length})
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
                            className="w-full text-left px-2.5 py-2 rounded-lg border border-nous-border hover:border-[#141413] bg-[#F9F8F6] dark:bg-zinc-800 transition-colors cursor-pointer"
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

                <div className="space-y-2 pt-2 border-t border-nous-border/60 first:border-t-0 first:pt-0">
                  <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                    Link Garment or URL
                  </span>
                  <input
                    type="text"
                    aria-label="Wardrobe item title"
                    value={linkTitleInput}
                    onChange={(e) => setLinkTitleInput(e.target.value)}
                    placeholder="Item title"
                    className="w-full px-2.5 py-1.5 rounded-md border border-nous-border bg-[#F9F8F6] dark:bg-zinc-800 font-serif text-sm text-nous-text"
                  />
                  <input
                    type="text"
                    aria-label="Material or provenance note"
                    value={linkMaterialInput}
                    onChange={(e) => setLinkMaterialInput(e.target.value)}
                    placeholder="Material / provenance"
                    className="w-full px-2.5 py-1.5 rounded-md border border-nous-border bg-[#F9F8F6] dark:bg-zinc-800 font-mono text-[10px] text-nous-text"
                  />
                  <input
                    type="url"
                    aria-label="Shoppable URL"
                    value={linkUrlInput}
                    onChange={(e) => setLinkUrlInput(e.target.value)}
                    placeholder="https://... (optional link)"
                    className="w-full px-2.5 py-1.5 rounded-md border border-nous-border bg-[#F9F8F6] dark:bg-zinc-800 font-mono text-[10px] text-nous-text"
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
                    className="w-full py-2 rounded-md bg-[#8B1E24] hover:bg-[#6E161B] text-white font-mono text-[9.5px] uppercase tracking-[0.16em] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Link2 size={11} />
                    <span>Bind to Yellow Slip</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </article>

        {/* 02 · PINK SLIP — WORD TO LEARN */}
        <article
          id="touchpoint_card_02"
          data-testid="triplicate-slip-pink"
          className="min-w-0 rounded-2xl border border-rose-300/85 dark:border-rose-800/55 bg-[#FDF5F7] dark:bg-rose-950/25 p-6 flex flex-col justify-between gap-5 shadow-xs"
        >
          <div className="space-y-4 min-w-0">
            <div className="flex items-center justify-between gap-2 border-b border-rose-300/65 dark:border-rose-800/45 pb-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-rose-950 dark:text-rose-200 font-semibold">
                02 · Pink Slip · Word
              </span>
              <span className="font-mono text-[9.5px] uppercase tracking-wider text-rose-800/80 dark:text-rose-300/80 shrink-0">
                {plate.lexicon.partOfSpeech || (savedLex ? 'Indexed' : 'Lexicon')}
              </span>
            </div>

            <div className="space-y-1.5 min-w-0">
              <h4 className="font-serif italic text-2xl sm:text-[26px] text-[#141413] dark:text-[#F9F8F6] leading-snug break-words">
                {plate.lexicon.term}
              </h4>
              {plate.lexicon.etymologyOrCadence && (
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-rose-900/75 dark:text-rose-200/75 break-words">
                  {plate.lexicon.etymologyOrCadence}
                </p>
              )}
            </div>

            <p className="font-serif text-[15px] text-[#3A2E31] dark:text-rose-100/85 leading-relaxed break-words">
              {cleanLexDef}
            </p>

            {plate.lexicon.contextualUsage && (
              <p className="font-serif italic text-sm text-rose-950/75 dark:text-rose-200/75 pt-2 border-t border-rose-300/45 dark:border-rose-800/40 leading-relaxed break-words">
                “{sanitizeEditorialCopy(plate.lexicon.contextualUsage)}”
              </p>
            )}

            {lexiconExternalUrl && (
              <SemioticLinkPreviewCard
                url={lexiconExternalUrl}
                fallbackLabel={lexiconExternalLabel}
                variant="pink"
                testId="touchpoint-lexicon-link"
              />
            )}

            {actionResults.TO_LEXICON && (
              <p className="font-mono text-[10px] text-rose-900/80 dark:text-rose-200/80">
                {actionResults.TO_LEXICON.summary}
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-rose-300/65 dark:border-rose-800/45 space-y-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="save-pink-slip-btn"
                aria-pressed={Boolean(savedPinkSlip)}
                onClick={() => void handleToggleSaveSlip('pink')}
                className={`no-print flex-1 py-2 px-3 rounded-lg border font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  savedPinkSlip
                    ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                    : 'border-rose-900/30 dark:border-rose-700/50 bg-white/85 dark:bg-rose-950/50 text-rose-950 dark:text-rose-100 hover:border-rose-900'
                }`}
              >
                {savedPinkSlip ? <Check size={12} /> : <Bookmark size={12} />}
                <span>{savedPinkSlip ? 'Saved Slip' : 'Save for Later'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleExportCardPng('touchpoint_card_02', plate.lexicon.term)}
                title="Download Word Specimen Card PNG"
                aria-label="Download Lexicon Specimen Card"
                className="no-print p-2 rounded-lg border border-rose-900/25 dark:border-rose-700/45 bg-white/80 dark:bg-rose-950/40 text-rose-950 dark:text-rose-200 hover:border-rose-900 transition-colors cursor-pointer shrink-0"
              >
                <Download size={13} />
              </button>
            </div>

            <button
              type="button"
              data-testid="triplicate-save-lexicon-button"
              aria-pressed={savedLex}
              onClick={handleToggleLexiconSlip}
              className={`no-print w-full py-2.5 px-3 rounded-lg font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                savedLex
                  ? 'bg-[#0D7A53] text-white'
                  : 'bg-[#141413] hover:bg-black text-white'
              }`}
            >
              {savedLex ? <Check size={12} /> : <Plus size={12} />}
              <span>{savedLex ? 'Saved to Lexicon' : 'Save to Lexicon'}</span>
            </button>
          </div>
        </article>

        {/* 03 · WHITE SLIP — CONCEPT TO EXPLORE */}
        <article
          id="touchpoint_card_03"
          data-testid="triplicate-slip-white"
          className="min-w-0 rounded-2xl border border-nous-border bg-white dark:bg-zinc-900 p-6 flex flex-col justify-between gap-5 shadow-xs"
        >
          <div className="space-y-4 min-w-0">
            <div className="flex items-center justify-between gap-2 border-b border-nous-border pb-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-text font-semibold">
                03 · White Slip · Concept
              </span>
              <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle shrink-0">
                Scry Inquiry
              </span>
            </div>

            <div className="space-y-2 min-w-0">
              <h4 className="font-serif italic text-2xl sm:text-[26px] text-nous-text leading-snug break-words">
                {cleanInquiryTopic}
              </h4>
              <p className="font-serif text-[15px] text-nous-subtle leading-relaxed break-words">
                “{cleanInquiryQuestion}”
              </p>
            </div>

            {plate.inquiry.suggestedScryQuery && (
              <div className="px-3 py-2 rounded-lg bg-[#F7F5F0] dark:bg-white/5 border border-nous-border/70">
                <span className="block font-mono text-[8.5px] uppercase tracking-[0.18em] text-nous-subtle mb-0.5">
                  Suggested Query
                </span>
                <p className="font-mono text-[10.5px] text-nous-text leading-snug break-words">
                  {plate.inquiry.suggestedScryQuery}
                </p>
              </div>
            )}

            {(inquiryExternalUrl || inquiryExtraSources.length > 0) && (
              <div className="space-y-2 min-w-0">
                {inquiryExternalUrl && (
                  <SemioticLinkPreviewCard
                    url={inquiryExternalUrl}
                    fallbackLabel={inquiryExternalLabel}
                    variant="white"
                    testId="touchpoint-inquiry-link"
                  />
                )}
                {inquiryExtraSources.length > 0 && (
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {inquiryExtraSources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[9.5px] text-nous-subtle hover:text-[#0D7A53] underline underline-offset-2 max-w-full"
                      >
                        <ExternalLink size={9} className="shrink-0" />
                        <span className="truncate max-w-[180px]">
                          {src.title || extractDisplayHost(src.uri)}
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-nous-border space-y-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="save-white-slip-btn"
                aria-pressed={Boolean(savedWhiteSlip)}
                onClick={() => void handleToggleSaveSlip('white')}
                className={`no-print flex-1 py-2 px-3 rounded-lg border font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  savedWhiteSlip
                    ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                    : 'border-nous-border bg-[#FAF8F5] dark:bg-zinc-800/70 text-nous-text hover:border-[#141413]'
                }`}
              >
                {savedWhiteSlip ? <Check size={12} /> : <Bookmark size={12} />}
                <span>{savedWhiteSlip ? 'Saved Slip' : 'Save for Later'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleExportCardPng('touchpoint_card_03', cleanInquiryTopic)}
                title="Download Inquiry Specimen Card PNG"
                aria-label="Download Inquiry Specimen Card"
                className="no-print p-2 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-zinc-800/70 text-nous-subtle hover:text-nous-text hover:border-nous-text transition-colors cursor-pointer shrink-0"
              >
                <Download size={13} />
              </button>
            </div>

            <button
              type="button"
              data-testid="triplicate-explore-scry-button"
              onClick={handleLaunchScrySlip}
              className="no-print w-full py-2.5 px-3 rounded-lg border border-[#141413] bg-transparent hover:bg-[#141413] text-[#141413] dark:text-[#F9F8F6] dark:border-white/50 dark:hover:bg-white dark:hover:text-[#141413] hover:text-white font-mono text-[10px] uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Explore in Scry</span>
              <ArrowRight size={12} />
            </button>
          </div>
        </article>
      </div>
    </section>
  );
};

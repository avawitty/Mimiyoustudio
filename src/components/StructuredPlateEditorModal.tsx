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
  PlatePromptVersion,
  Specimen,
  TreatmentRecipe,
  TranslationMode,
  VisualReferenceRole,
  TailorStudioGuideConfig,
  BrandLikenessOverlayConfig,
} from '../types';
import {
  buildPlatePromptStorageKey,
  loadPlatePromptHistory,
  recordPromptVersion,
  savePlatePromptHistory,
} from '../utils/platePromptHistory';
import { PromptVersionHistoryDropdown } from './PromptVersionHistoryDropdown';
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
import { checkDollDepictionSafety } from '../utils/dollSafety';
import {
  buildStarTagCatalog,
  resolveStarTagsForScene,
  StarTagCatalogItem,
} from '../utils/starTagLedger';
import { CANONICAL_TREATMENT_SETS } from '../utils/editorialIntelligence';
import { buildAuthenticatedAiHeaders } from '../services/commerceClient';
import { readIsolatedGeminiByokKey } from '../services/geminiService';
import { addToPocket } from '../services/firebase';
import { resolveBrandLikenessOverlay } from '../utils/brandLikeness';
import {
  CanonicalSourceCollection,
  SOURCE_COLLECTION_LABELS,
  VISUAL_REFERENCE_ROLES,
  buildDerivativeLineage,
  compileAssetTranslationContext,
  resolveCanonicalAssetById,
} from '../utils/assetTranslation';
import { AscensionDrawerModal } from './AscensionDrawerModal';
import { ReferencePassportPanel } from './ReferencePassportPanel';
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
  ShieldAlert,
  Image as ImageIcon,
  FileText,
  Sliders,
  Loader2,
  RotateCcw,
  Layers,
  Eye,
  Bookmark,
  AlertTriangle,
} from 'lucide-react';

interface StructuredPlateEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  page: ZinePage;
  pageIndex: number;
  zineId?: string;
  zineTitle?: string;
  zineSeedPrompt?: string;
  zineTailorGuide?: TailorStudioGuideConfig | null;
  zineBrandLikeness?: BrandLikenessOverlayConfig | null;
  zineTreatment?: TreatmentRecipe | null;
  /** Optional custom header label (e.g. "COVER PLATE" or "SCREENWRITE PLATE"). */
  plateBadgeLabel?: string;
  /** Optional custom label for the plate's main write-up field. */
  bodyCopyLabel?: string;
  /** Optional stable plate key (e.g. "cover", "screenwrite", or "1") to sync localized prompt history */
  plateKey?: string;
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
  zineTailorGuide = null,
  zineBrandLikeness = null,
  zineTreatment = null,
  plateBadgeLabel,
  bodyCopyLabel,
  plateKey,
  onSavePage,
}) => {
  const displayPlateCode = plateBadgeLabel || `PLATE 0${pageIndex + 1}`;
  const { user, profile } = useUser();
  const activeUid = user?.uid || profile?.uid || 'ghost_user';
  const [headline, setHeadline] = useState(page.headline || 'THE THRESHOLD OF OBSOLESCENCE');
  const [subhead, setSubhead] = useState(page.subhead || '');
  const [bodyCopy, setBodyCopy] = useState(page.bodyCopy || '');
  const [platePrompt, setPlatePrompt] = useState(
    page.imagePrompt ||
      'Examine the tension between brutalist stone permanence and ephemeral digital presence. Reference @LimestoneMonolith against #BrutalistThreshold *honed-travertine.'
  );
  const promptHistoryStorageKey = useMemo(
    () => buildPlatePromptStorageKey(zineId, plateKey ?? page.pageNumber ?? pageIndex + 1),
    [zineId, plateKey, page.pageNumber, pageIndex]
  );
  const [promptVersions, setPromptVersions] = useState<PlatePromptVersion[]>(() =>
    loadPlatePromptHistory(promptHistoryStorageKey, page.promptHistory, {
      prompt: page.imagePrompt || '',
      headline: page.headline,
      subhead: page.subhead,
      bodyCopy: page.bodyCopy,
      source: 'initial',
    })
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

  // Canonical Asset Translation & Independent Conditioning Controls (plate-scoped)
  const [translationMode, setTranslationMode] = useState<TranslationMode>(
    page.translationMode || 'translation'
  );
  const [tailorConditioningEnabled, setTailorConditioningEnabled] = useState<boolean>(
    page.tailorConditioningEnabled ?? false
  );
  const [brandLikenessConditioningEnabled, setBrandLikenessConditioningEnabled] =
    useState<boolean>(page.brandLikenessConditioningEnabled ?? false);
  const [allowFallbackToInterpretation, setAllowFallbackToInterpretation] =
    useState<boolean>(false);
  const [showAscensionDrawer, setShowAscensionDrawer] = useState<boolean>(false);
  const [inspectedPassportId, setInspectedPassportId] = useState<string | null>(null);
  const [isSavingDerivativeToPocket, setIsSavingDerivativeToPocket] =
    useState<boolean>(false);
  const [derivativeSavedToPocket, setDerivativeSavedToPocket] = useState<boolean>(false);
  const [sourceAssetRef, setSourceAssetRef] = useState<ZinePage['sourceAssetRef']>(
    page.sourceAssetRef || null
  );
  const [derivativeLineage, setDerivativeLineage] = useState<Record<string, any> | null>(
    page.derivativeLineage || null
  );

  // @ Specimen References & # Scry Tags
  const [references, setReferences] = useState<PlateReference[]>(() => {
    if (page.references && page.references.length > 0) return page.references;
    return [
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

  const [treatmentsRevision, setTreatmentsRevision] = useState(0);
  React.useEffect(() => {
    const handleTreatmentsChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ uid?: string }>).detail;
      if (!detail?.uid || detail.uid === activeUid) {
        setTreatmentsRevision((n) => n + 1);
      }
    };
    window.addEventListener('mimi:treatments-changed', handleTreatmentsChanged);
    return () => {
      window.removeEventListener('mimi:treatments-changed', handleTreatmentsChanged);
    };
  }, [activeUid]);

  const availableTreatments = useMemo(() => {
    const saved = getLocalTreatmentRecipes(activeUid).filter(
      (r) => r.status !== 'archived'
    );
    const custom = saved.filter(
      (r) => !CANONICAL_TREATMENT_SETS.some((c) => c.id === r.id)
    );
    return [...custom, ...CANONICAL_TREATMENT_SETS];
  }, [isOpen, activeUid, treatmentsRevision]);

  const starTagCatalog = useMemo(
    () =>
      buildStarTagCatalog({
        specimens: getLocalSpecimens(activeUid),
        anchors: getLocalAnchors(activeUid),
        recipes: getLocalTreatmentRecipes(activeUid),
        dolls: getLocalDolls(activeUid),
      }),
    [isOpen, activeUid, treatmentsRevision]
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

  const savedTailorGuide = useMemo<TailorStudioGuideConfig | null>(() => {
    if (zineTailorGuide) return zineTailorGuide;
    if (typeof window === 'undefined' || !window.localStorage) return null;
    try {
      const raw = window.localStorage.getItem('mimi_studio_tailor_guide_v1');
      if (!raw) return null;
      return JSON.parse(raw) as TailorStudioGuideConfig;
    } catch {
      return null;
    }
  }, [zineTailorGuide, isOpen]);

  const availableBrandOverlay = useMemo<BrandLikenessOverlayConfig | null>(() => {
    if (zineBrandLikeness) return zineBrandLikeness;
    const resolved = resolveBrandLikenessOverlay({
      brandLikeness: true,
      brandLikenessOverlay: null,
      tailorGuide: savedTailorGuide,
      rawModeActive: false,
    });
    return resolved.overlay || null;
  }, [zineBrandLikeness, savedTailorGuide]);

  const effectiveTreatment = treatmentOverride || zineTreatment || null;

  const resolvedCanonicalReferences = useMemo(() => {
    return references.map((ref) => {
      const resolved = resolveCanonicalAssetById(
        ref.specimenId,
        activeUid,
        ref.sourceCollection as CanonicalSourceCollection | undefined
      );
      return {
        plateRef: ref,
        asset: resolved,
        objectId: ref.specimenId,
        handle: ref.handle,
        role: (ref.translationRole ||
          resolved?.suggestedRole ||
          (ref.kind === 'garment'
            ? 'garment'
            : ref.kind === 'palette'
            ? 'palette'
            : ref.kind === 'character'
            ? 'character'
            : 'image')) as VisualReferenceRole,
        roleAssignmentOrigin: ref.roleAssignmentOrigin || ('explicit' as const),
        referenceCategory: ref.referenceCategory || resolved?.suggestedCategory,
        activeForGeneration: ref.activeForGeneration ?? ref.usage.includes('image'),
        preserveDirectives: ref.preserveDirectives,
        excludeDirectives: ref.excludeDirectives,
      };
    });
  }, [references, activeUid]);

  const compiledTranslation = useMemo(
    () =>
      compileAssetTranslationContext({
        destinationType: 'ZineImagePlate',
        editionId: zineId,
        plateId: `plate_0${pageIndex + 1}`,
        translationMode,
        references: resolvedCanonicalReferences,
        creativeDirective: resolvedStarScene.enrichedPrompt || platePrompt,
        plateContext: {
          headline,
          subhead,
          layoutType,
          aspectRatio: '3:4',
        },
        tailorEnabled: tailorConditioningEnabled,
        tailorGuide: savedTailorGuide,
        brandLikenessEnabled: brandLikenessConditioningEnabled,
        brandLikenessOverlay: availableBrandOverlay,
        treatment: effectiveTreatment,
        allowFallbackToInterpretation,
      }),
    [
      zineId,
      pageIndex,
      translationMode,
      resolvedCanonicalReferences,
      resolvedStarScene.enrichedPrompt,
      platePrompt,
      headline,
      subhead,
      layoutType,
      tailorConditioningEnabled,
      savedTailorGuide,
      brandLikenessConditioningEnabled,
      availableBrandOverlay,
      effectiveTreatment,
      allowFallbackToInterpretation,
    ]
  );

  const primaryVisualSource = useMemo(() => {
    const firstActive = resolvedCanonicalReferences.find(
      (r) => r.activeForGeneration && r.asset?.hasRealVisualMedia && r.asset.mediaUrl
    );
    return firstActive?.asset || null;
  }, [resolvedCanonicalReferences]);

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
    if (inspectedPassportId === specimenId) {
      setInspectedPassportId(null);
    }
  };

  const handleUpdateRefRole = (specimenId: string, role: VisualReferenceRole) => {
    setReferences((prev) =>
      prev.map((r) =>
        r.specimenId === specimenId
          ? {
              ...r,
              translationRole: role,
              roleAssignmentOrigin: 'explicit',
            }
          : r
      )
    );
  };

  const handleToggleRefActiveForGeneration = (specimenId: string) => {
    setReferences((prev) =>
      prev.map((r) => {
        if (r.specimenId !== specimenId) return r;
        const currentlyActive = r.activeForGeneration ?? r.usage.includes('image');
        const nextActive = !currentlyActive;
        const nextUsage: PlateReferenceUsage[] = nextActive
          ? Array.from(new Set([...r.usage, 'image']))
          : r.usage.filter((u) => u !== 'image');
        return {
          ...r,
          activeForGeneration: nextActive,
          usage: nextUsage.length > 0 ? nextUsage : ['text'],
        };
      })
    );
  };

  const handleRemoveScryTag = (tag: string) => {
    setScryTags((prev) => prev.filter((t) => t !== tag));
  };

  const capturePromptIteration = (
    source: PlatePromptVersion['source'],
    label?: string
  ): PlatePromptVersion[] => {
    const nextVersions = recordPromptVersion(promptVersions, {
      prompt: platePrompt.trim(),
      headline: headline.trim(),
      subhead: subhead.trim(),
      bodyCopy: bodyCopy.trim(),
      source,
      label,
    });
    setPromptVersions(nextVersions);
    savePlatePromptHistory(promptHistoryStorageKey, nextVersions);
    return nextVersions;
  };

  const handleSelectPromptVersion = (
    version: PlatePromptVersion,
    includeWriteUp: boolean
  ) => {
    // Stash current unsaved draft before rolling back so users can swap back freely
    const nextVersions = recordPromptVersion(promptVersions, {
      prompt: platePrompt.trim(),
      headline: headline.trim(),
      subhead: subhead.trim(),
      bodyCopy: bodyCopy.trim(),
      source: 'plate_studio',
    });
    setPromptVersions(nextVersions);
    savePlatePromptHistory(promptHistoryStorageKey, nextVersions);

    setPlatePrompt(version.prompt);
    if (includeWriteUp) {
      if (version.headline !== undefined) setHeadline(version.headline);
      if (version.subhead !== undefined) setSubhead(version.subhead);
      if (version.bodyCopy !== undefined) setBodyCopy(version.bodyCopy);
    }
    setStatusMessage(
      includeWriteUp
        ? 'Restored prompt and write-up from version history.'
        : 'Restored prompt iteration from version history.'
    );
  };

  const handleSnapshotCurrentPrompt = () => {
    capturePromptIteration('plate_studio', 'Manual snapshot');
    setStatusMessage('Saved current prompt snapshot to localized plate history.');
  };

  // Action 1: Save Prompt & Write-Up (Does NOT regenerate text or image)
  const handleSavePromptOnly = () => {
    const nextVersions = capturePromptIteration('plate_studio', 'Studio save');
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
      translationMode,
      sourceAssetRef,
      derivativeLineage,
      tailorConditioningEnabled,
      brandLikenessConditioningEnabled,
      textRevisions: page.textRevisions || [],
      imageCandidates: page.imageCandidates || [],
      promptHistory: nextVersions,
      tactileLedger: primarySubstrate.trim() || hardwareOrFinishes.trim() ? {
        primarySubstrate: primarySubstrate.trim() || page.tactileLedger?.primarySubstrate || 'Uncoated porcelain stock 300gsm',
        hardwareOrFinishes: hardwareOrFinishes.trim() || page.tactileLedger?.hardwareOrFinishes || 'Stepped reveal joinery',
        sensoryProperties: page.tactileLedger?.sensoryProperties || ['porous tactile surface', 'monastic quietude']
      } : page.tactileLedger,
    };
    onSavePage(
      updated,
      `Saved ${displayPlateCode} Prompt & @References (${references.map((r) => `@${r.handle}`).join(', ') || 'none'})`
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
      translationMode,
      sourceAssetRef,
      derivativeLineage,
      tailorConditioningEnabled,
      brandLikenessConditioningEnabled,
      textRevisions: [approvedRev, ...(page.textRevisions || [])],
    };
    onSavePage(
      updated,
      `Approved Plate 0${pageIndex + 1} Text Revision [${scope.toUpperCase()} · ${novelty}]`
    );
    setStatusMessage('Approved text revision applied to plate.');
  };

  // Action 3A: Direct Reproduction — Place Original Canonical Asset (Zero AI Generation)
  const handlePlaceOriginalAsset = () => {
    if (!primaryVisualSource || !primaryVisualSource.mediaUrl) {
      setStatusMessage(
        'Direct Reproduction requires an authorized active canonical reference with available visual media.'
      );
      return;
    }
    const now = Date.now();
    const candidateId = `img_repro_${now}`;
    const lineage = buildDerivativeLineage({
      derivativeIdentifier: candidateId,
      destinationIdentifier: `${zineId}:plate_0${pageIndex + 1}`,
      context: compiledTranslation,
      generationProvider: null,
      treatment: null,
      creativeDirective: 'Direct canonical asset placement (zero AI)',
      previousRevisionId: page.imageCandidates?.[0]?.id || null,
    });
    const candidate: PlateImageCandidate = {
      id: candidateId,
      plateId: `plate_0${pageIndex + 1}`,
      prompt: `Direct Reproduction of @${primaryVisualSource.handle} (No AI generation)`,
      imageUrl: primaryVisualSource.mediaUrl,
      aspectRatio: '3:4',
      references,
      status: 'candidate',
      createdAt: new Date(now).toISOString(),
      translationMode: 'reproduction',
      providerTranslationStatus: 'direct_reproduction_no_ai',
      model: 'none (direct placement)',
      transmittedVisualRefIds: [],
      fallbackDisclosed: false,
      sourceAssetUrl: primaryVisualSource.mediaUrl,
      lineage,
    };
    setImageCandidate(candidate);
    setDerivativeSavedToPocket(false);
    setStatusMessage(
      `Direct Reproduction ready for @${primaryVisualSource.handle} — zero AI model called. Approve below to place into Plate 0${pageIndex + 1}.`
    );
  };

  // Action 3B: Regenerate / Translate Image Candidate (Native Multimodal inlineData or Interpretation)
  const handleRegenerateImageCandidate = async () => {
    if (translationMode === 'reproduction') {
      handlePlaceOriginalAsset();
      return;
    }
    if (!compiledTranslation.canExecute) {
      setStatusMessage(compiledTranslation.disclosureMessage);
      return;
    }

    capturePromptIteration('render', 'Before candidate render');
    setIsGeneratingImage(true);
    setStatusMessage(null);
    setDerivativeSavedToPocket(false);
    try {
      const customApiKey = readIsolatedGeminiByokKey();
      const resp = await fetch(
        `/api/zines/${encodeURIComponent(zineId)}/plates/plate_0${pageIndex + 1}/regenerate-image`,
        {
          method: 'POST',
          headers: await buildAuthenticatedAiHeaders(customApiKey),
          body: JSON.stringify({
            prompt: compiledTranslation.compiledPrompt || resolvedStarScene.enrichedPrompt,
            references,
            scryTags,
            aspectRatio: '3:4',
            headline,
            translationMode,
            referenceImages: compiledTranslation.activeVisualInputs.map((v) => ({
              objectId: v.objectId,
              assetId: v.assetId,
              sourceCollection: v.sourceCollection,
              handle: v.handle,
              title: v.title,
              role: v.role,
              imageInput: v.imageInput,
              preserveDirectives: v.preserveDirectives,
              excludeDirectives: v.excludeDirectives,
              allowGeneration: true,
            })),
            allowFallbackToInterpretation,
            ...(customApiKey ? { customApiKey } : {}),
          }),
        }
      );
      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(
          errBody?.error || 'Failed to generate visual candidate from provider.'
        );
      }
      const rawCandidate = await resp.json();
      const lineage = buildDerivativeLineage({
        derivativeIdentifier: rawCandidate.id || `img_cand_${Date.now()}`,
        destinationIdentifier: `${zineId}:plate_0${pageIndex + 1}`,
        context: compiledTranslation,
        generationProvider: rawCandidate.model || 'gemini-nano-banana-2.1',
        treatment: effectiveTreatment,
        creativeDirective: platePrompt.trim(),
        previousRevisionId: page.imageCandidates?.[0]?.id || null,
      });
      const candidate: PlateImageCandidate = {
        ...rawCandidate,
        translationMode: rawCandidate.translationMode || translationMode,
        providerTranslationStatus:
          rawCandidate.providerTranslationStatus ||
          compiledTranslation.providerTranslationStatus,
        sourceAssetUrl: primaryVisualSource?.mediaUrl || undefined,
        lineage,
      };
      setImageCandidate(candidate);
      setStatusMessage(
        candidate.providerTranslationStatus === 'native_visual_input'
          ? `Translated visual candidate via ${candidate.model || 'Gemini'} using ${
              candidate.transmittedVisualRefIds?.length ||
              compiledTranslation.activeVisualInputs.length
            } native visual reference input(s). Compare with original below.`
          : candidate.fallbackNotice ||
              'Generated conceptual image candidate. Compare below and approve to apply to this plate.'
      );
    } catch (err: any) {
      setStatusMessage(err?.message || 'Error generating image candidate.');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleSaveDerivativeToPocket = async () => {
    if (!imageCandidate || isSavingDerivativeToPocket || derivativeSavedToPocket) return;
    setIsSavingDerivativeToPocket(true);
    try {
      await addToPocket(activeUid, 'saved_plate', {
        imageUrl: imageCandidate.imageUrl,
        prompt: platePrompt.trim(),
        aspectRatio: imageCandidate.aspectRatio || '3:4',
        zineId,
        zineTitle,
        plateNumber: pageIndex + 1,
        plateHeadline: headline.trim(),
        plateLayout: layoutType,
      });
      setDerivativeSavedToPocket(true);
      setStatusMessage(
        'Saved generated derivative to The Pocket as a new canonical artifact (original source reference untouched).'
      );
    } catch (err: any) {
      setStatusMessage(err?.message || 'Could not save derivative to Pocket.');
    } finally {
      setIsSavingDerivativeToPocket(false);
    }
  };

  const handleApproveImageCandidate = () => {
    if (!imageCandidate) return;
    const approvedImg: PlateImageCandidate = {
      ...imageCandidate,
      status: 'approved',
    };
    const nextSourceRef: ZinePage['sourceAssetRef'] = primaryVisualSource
      ? {
          objectId: primaryVisualSource.objectId,
          assetId: primaryVisualSource.assetId,
          sourceCollection: primaryVisualSource.sourceCollection,
          sourceRevision: primaryVisualSource.sourceRevision,
          handle: primaryVisualSource.handle,
          title: primaryVisualSource.title,
          mediaUrl: primaryVisualSource.mediaUrl,
        }
      : sourceAssetRef;

    setOriginalMediaUrl(approvedImg.imageUrl);
    setSourceAssetRef(nextSourceRef || null);
    setDerivativeLineage(approvedImg.lineage || derivativeLineage);
    setImageCandidate(null);
    const nextVersions = capturePromptIteration('render', 'Approved visual');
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
      translationMode: approvedImg.translationMode || translationMode,
      sourceAssetRef: nextSourceRef || null,
      derivativeLineage: approvedImg.lineage || derivativeLineage,
      tailorConditioningEnabled,
      brandLikenessConditioningEnabled,
      imageCandidates: [approvedImg, ...(page.imageCandidates || [])],
      promptHistory: nextVersions,
    };
    onSavePage(
      updated,
      approvedImg.translationMode === 'reproduction'
        ? `Placed Original Canonical Asset into Plate 0${pageIndex + 1} (No AI)`
        : `Approved Plate 0${pageIndex + 1} Visual Translation Candidate`
    );
    setStatusMessage(
      approvedImg.translationMode === 'reproduction'
        ? 'Original canonical asset placed into plate with lineage preserved.'
        : 'Approved visual derivative applied to plate with full provenance and source reference preserved.'
    );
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
              {displayPlateCode} — {headline || 'THE THRESHOLD OF OBSOLESCENCE'}
            </h2>
            <span className="font-mono text-[11px] text-zinc-600">
              Existing approved image will remain unchanged during text regeneration.
            </span>
          </div>
          {page.studioPlateBinding && (() => {
            const boundRefs =
              page.studioPlateBinding.includeSubject &&
              Array.isArray(page.studioPlateBinding.subjectRefs) &&
              page.studioPlateBinding.subjectRefs.length > 0
                ? page.studioPlateBinding.subjectRefs
                : [];
            const verifiedThumbs = boundRefs.filter(
              (r) => r.isVerifiedImageBound && Boolean(r.conditioningImageUrl)
            );
            const fallbackSingleThumb =
              verifiedThumbs.length === 0 &&
              page.studioPlateBinding.includeSubject &&
              page.studioPlateBinding.subjectImageUrl
                ? page.studioPlateBinding.subjectImageUrl
                : null;
            const subjectDisplayLabel =
              boundRefs.length > 0
                ? boundRefs
                    .map((r) => (r.manifestationLabel ? `${r.dollName} · ${r.manifestationLabel}` : r.dollName))
                    .join(' + ')
                : page.studioPlateBinding.subjectLabel;
            const verifiedCount =
              boundRefs.length > 0
                ? verifiedThumbs.length
                : fallbackSingleThumb
                ? 1
                : 0;

            return (
              <div
                data-testid="edit-plate-studio-binding-summary"
                className="mt-2 pt-2 border-t border-black/10 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-sans text-zinc-700"
              >
                {verifiedThumbs.length > 0 ? (
                  <div className="flex items-center -space-x-1.5 shrink-0">
                    {verifiedThumbs.slice(0, 4).map((ref) => (
                      <img
                        key={ref.manifestationId ? `${ref.dollId}::${ref.manifestationId}` : ref.dollId}
                        src={ref.conditioningImageUrl}
                        alt={ref.dollName}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-md object-cover object-top border border-[#109E6C] ring-1 ring-white shrink-0"
                      />
                    ))}
                  </div>
                ) : fallbackSingleThumb ? (
                  <img
                    src={fallbackSingleThumb}
                    alt={page.studioPlateBinding.subjectLabel || 'Bound Doll Passport'}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-md object-cover object-top border border-[#109E6C] shrink-0"
                  />
                ) : null}
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53] font-semibold">
                  Studio Binding ({page.studioPlateBinding.label})
                </span>
                {page.studioPlateBinding.includeSubject && subjectDisplayLabel && (
                  <span>
                    {boundRefs.length > 1 ? `Subjects (${boundRefs.length}): ` : 'Subject: '}
                    <strong>{subjectDisplayLabel}</strong>
                    {verifiedCount > 0
                      ? verifiedCount > 1
                        ? ` (${verifiedCount} Verified Images)`
                        : ' (Verified Image)'
                      : ' (Text Cue)'}
                  </span>
                )}
                {page.studioPlateBinding.wardrobeLabel && (
                  <span>
                    · Wardrobe: <strong>{page.studioPlateBinding.wardrobeLabel}</strong>
                  </span>
                )}
                <span>
                  · Treatment:{' '}
                  <strong>
                    {page.studioPlateBinding.treatmentMode === 'none'
                      ? 'Raw (None)'
                      : page.studioPlateBinding.treatmentLabel || 'Inherit Studio'}
                  </strong>
                </span>
              </div>
            );
          })()}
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
              <PromptVersionHistoryDropdown
                versions={promptVersions}
                currentPrompt={platePrompt}
                onSelectVersion={handleSelectPromptVersion}
                onSnapshotCurrent={handleSnapshotCurrentPrompt}
                align="right"
                testId="structured-editor-prompt-history"
              />
            </div>
          </div>

          <textarea
            id="plate-direction-textarea"
            rows={3}
            value={platePrompt}
            onChange={(e) => handlePromptChange(e.target.value)}
            placeholder="Examine the tension between brutalist stone permanence and ephemeral digital presence. Reference *honed-travertine, *imperial-green, and @LimestoneMonolith against #BrutalistThreshold (optional example doll: @Mimi_001)."
            className="w-full px-4 py-3 rounded-xl bg-[#FAF8F5] border border-black/20 font-serif text-base text-zinc-900 focus:outline-none focus:border-[#141413] leading-relaxed"
          />

          {(() => {
            const safetyCheck = checkDollDepictionSafety(platePrompt, references);
            if (safetyCheck.allowed) return null;
            return (
              <div
                role="alert"
                data-testid="plate-mimi-safety-warning"
                className="px-3.5 py-2.5 border border-rose-500/40 bg-rose-50 text-rose-800 font-sans text-xs leading-relaxed"
              >
                {safetyCheck.message}
              </div>
            );
          })()}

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

        {/* Canonical Visual Reference Translation & Conditioning Panel (Vertical Slice I) */}
        <section
          aria-label="Visual Reference Translation and Conditioning"
          data-testid="plate-visual-translation-panel"
          className="p-4 sm:p-5 rounded-2xl border border-[#109E6C]/35 bg-[#FAF8F5] space-y-4 shadow-2xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/10 pb-3">
            <div className="space-y-1">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#0D7A53] flex items-center gap-1.5">
                <Layers size={12} aria-hidden="true" />
                <span>Visual Reference Translation · Ascension &amp; Pocket</span>
              </span>
              <p className="font-sans text-xs text-zinc-600">
                Place an original Pocket asset directly without AI, translate it via native multimodal
                provider input, or interpret its conceptual attributes.
              </p>
            </div>
            <button
              type="button"
              data-testid="plate-open-ascension-drawer"
              onClick={() => setShowAscensionDrawer(true)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Layers size={13} aria-hidden="true" />
              <span>Open Ascension Drawer / Pick Pocket Asset</span>
            </button>
          </div>

          {/* 3-Mode Translation Selector */}
          <div
            role="radiogroup"
            aria-label="Asset Translation Mode"
            data-testid="plate-translation-mode-selector"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            {(
              [
                {
                  id: 'reproduction' as const,
                  title: 'Reproduction',
                  subtitle: 'Place original · Zero AI',
                },
                {
                  id: 'translation' as const,
                  title: 'Visual Translation',
                  subtitle: 'Native multimodal image input',
                },
                {
                  id: 'interpretation' as const,
                  title: 'Interpretation',
                  subtitle: 'Conceptual / semantic only',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={translationMode === opt.id}
                data-testid={`translation-mode-${opt.id}`}
                onClick={() => {
                  setTranslationMode(opt.id);
                  setAllowFallbackToInterpretation(false);
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  translationMode === opt.id
                    ? 'bg-[#E6F7F0] border-[#109E6C] text-[#0D7A53] shadow-2xs'
                    : 'bg-white border-black/15 text-zinc-700 hover:border-black/35'
                }`}
              >
                <span className="block font-mono text-[11px] font-bold uppercase tracking-wider">
                  {opt.title}
                </span>
                <span className="block font-sans text-[11px] opacity-85 mt-0.5">
                  {opt.subtitle}
                </span>
              </button>
            ))}
          </div>

          {/* Bound Canonical References with Actual Source Previews, Role Selectors & Passports */}
          {resolvedCanonicalReferences.length > 0 && (
            <div className="space-y-2.5">
              <span className="block font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                Bound Canonical References ({resolvedCanonicalReferences.length})
              </span>
              <div className="space-y-2">
                {resolvedCanonicalReferences.map((entry) => {
                  const passport = compiledTranslation.passports.find(
                    (p) => p.source.canonicalObjectId === entry.objectId
                  );
                  const isPassportExpanded = inspectedPassportId === entry.objectId;
                  const sourceMedia = entry.asset?.hasRealVisualMedia
                    ? entry.asset.mediaUrl
                    : undefined;

                  return (
                    <div
                      key={entry.objectId}
                      className="rounded-xl border border-black/15 bg-white p-3 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {sourceMedia ? (
                            <img
                              src={sourceMedia}
                              alt={entry.asset?.title || entry.handle}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-lg object-cover border border-black/10 shrink-0 bg-zinc-100"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg border border-black/10 bg-zinc-100 flex items-center justify-center font-mono text-[9px] text-zinc-500 shrink-0">
                              SEMANTIC
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-bold text-[#141413]">
                                @{entry.handle}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-black/5 font-mono text-[9px] uppercase text-zinc-600">
                                {entry.asset
                                  ? SOURCE_COLLECTION_LABELS[entry.asset.sourceCollection]
                                  : entry.plateRef.sourceChamber || 'canonical'}
                              </span>
                            </div>
                            <p className="font-serif italic text-xs text-zinc-600 truncate">
                              {entry.asset?.title || entry.plateRef.displayName}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Visual role for @${entry.handle}`}
                            value={entry.role}
                            onChange={(e) =>
                              handleUpdateRefRole(
                                entry.objectId,
                                e.target.value as VisualReferenceRole
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#FAF8F5] border border-black/15 font-mono text-[10px] text-zinc-900"
                          >
                            {VISUAL_REFERENCE_ROLES.map((r) => (
                              <option key={r.key} value={r.key}>
                                {r.label}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            aria-pressed={entry.activeForGeneration}
                            onClick={() => handleToggleRefActiveForGeneration(entry.objectId)}
                            className={`px-2.5 py-1 rounded-full font-mono text-[10px] uppercase cursor-pointer ${
                              entry.activeForGeneration
                                ? 'bg-[#109E6C] text-white font-semibold'
                                : 'bg-zinc-100 text-zinc-600 border border-black/15'
                            }`}
                          >
                            {entry.activeForGeneration ? 'Active' : 'Inactive'}
                          </button>

                          {passport && (
                            <button
                              type="button"
                              data-testid={`plate-inspect-passport-${entry.objectId}`}
                              onClick={() =>
                                setInspectedPassportId(
                                  isPassportExpanded ? null : entry.objectId
                                )
                              }
                              className="px-2.5 py-1 rounded-full border border-black/15 bg-[#FAF8F5] hover:border-[#109E6C] font-mono text-[10px] text-zinc-800 flex items-center gap-1 cursor-pointer"
                            >
                              <Eye size={11} />
                              <span>{isPassportExpanded ? 'Hide' : 'Passport'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRemoveRef(entry.objectId)}
                            title="Unbind from plate (does not delete source asset)"
                            aria-label={`Unbind @${entry.handle} from plate`}
                            className="px-2 py-1 rounded-lg text-zinc-500 hover:text-rose-600 font-mono text-xs cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      </div>

                      {isPassportExpanded && passport && (
                        <ReferencePassportPanel
                          passport={passport}
                          mediaUrl={sourceMedia}
                          compact
                          onClose={() => setInspectedPassportId(null)}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Independent Conditioning Isolation: Personal Tailor, Brand Likeness & Plate Treatment */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <button
              type="button"
              role="switch"
              aria-checked={tailorConditioningEnabled}
              data-testid="plate-toggle-personal-tailor"
              onClick={() => setTailorConditioningEnabled((v) => !v)}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                tailorConditioningEnabled
                  ? 'border-[#109E6C] bg-[#E6F7F0]/60 text-[#0D7A53]'
                  : 'border-black/15 bg-white text-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                  Personal Tailor
                </span>
                <span className="font-mono text-[10px] font-bold">
                  {tailorConditioningEnabled ? 'ON' : 'OFF'}
                </span>
              </div>
              <span className="block font-sans text-[11px] opacity-80 mt-0.5">
                {savedTailorGuide
                  ? 'Independent plate toggle · Profile unchanged'
                  : 'No Tailor guide saved (excluded)'}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={brandLikenessConditioningEnabled}
              data-testid="plate-toggle-brand-likeness"
              onClick={() => setBrandLikenessConditioningEnabled((v) => !v)}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                brandLikenessConditioningEnabled
                  ? 'border-[#109E6C] bg-[#E6F7F0]/60 text-[#0D7A53]'
                  : 'border-black/15 bg-white text-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider">
                  Brand Likeness
                </span>
                <span className="font-mono text-[10px] font-bold">
                  {brandLikenessConditioningEnabled ? 'ON' : 'OFF'}
                </span>
              </div>
              <span className="block font-sans text-[11px] opacity-80 mt-0.5">
                {availableBrandOverlay?.brandName
                  ? `${availableBrandOverlay.brandName} · Independent`
                  : 'Axis 10 Brand Overlay · Independent'}
              </span>
            </button>

            <div className="p-3 rounded-xl border border-black/15 bg-white space-y-1">
              <label
                htmlFor="plate-treatment-override-select"
                className="block font-mono text-[9.5px] font-bold uppercase tracking-wider text-zinc-700"
              >
                Plate Treatment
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
                className="w-full px-2 py-1 rounded-lg bg-[#FAF8F5] border border-black/15 font-mono text-[11px] text-zinc-900"
              >
                <option value="">
                  {zineTreatment ? `Inherit (${zineTreatment.name})` : 'None / Inherit'}
                </option>
                {availableTreatments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {t.version ? `(v${t.version})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Truthful Provider Capability & Conditioning Status Disclosure */}
          <div
            data-testid="plate-translation-disclosure"
            className={`p-3.5 rounded-xl border space-y-2 text-xs ${
              compiledTranslation.canExecute
                ? 'border-[#109E6C]/35 bg-[#E6F7F0]/45 text-[#0D7A53]'
                : 'border-amber-400/70 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                {compiledTranslation.canExecute ? (
                  <ShieldCheck size={13} aria-hidden="true" />
                ) : (
                  <ShieldAlert size={13} aria-hidden="true" />
                )}
                <span>Status: {compiledTranslation.providerTranslationStatus}</span>
              </span>
              <span className="font-mono text-[10px]">
                {compiledTranslation.appliedIntelligenceSources.join(' · ')}
              </span>
            </div>
            <p className="font-sans text-xs leading-relaxed">
              {compiledTranslation.disclosureMessage}
            </p>

            {compiledTranslation.conflicts.length > 0 && (
              <div className="flex items-start gap-2 pt-1 text-amber-900 font-sans text-xs">
                <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                <span>{compiledTranslation.conflicts.join(' ')}</span>
              </div>
            )}

            {compiledTranslation.requiresFallbackApproval && (
              <label className="flex items-start gap-2 pt-1.5 border-t border-amber-300/60 cursor-pointer font-sans text-xs text-amber-950">
                <input
                  type="checkbox"
                  data-testid="approve-text-only-fallback"
                  checked={allowFallbackToInterpretation}
                  onChange={(e) => setAllowFallbackToInterpretation(e.target.checked)}
                  className="mt-0.5 accent-[#141413]"
                />
                <span>
                  I understand native visual image bytes cannot be sent for this reference;
                  proceed with disclosed text-only semantic conditioning instead.
                </span>
              </label>
            )}
          </div>

          {/* Live Pre-Generation Compiled Image Prompt Preview */}
          <details
            open
            data-testid="plate-compiled-image-prompt-preview"
            className="rounded-xl border border-black/15 bg-white p-3.5 space-y-2"
          >
            <summary className="cursor-pointer font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#141413] flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <Eye size={12} className="text-[#0D7A53]" aria-hidden="true" />
                <span>Pre-Generation Image Prompt Preview</span>
              </span>
              <span className="text-zinc-500 font-normal">
                {compiledTranslation.activeVisualInputs.length} native image ref
                {compiledTranslation.activeVisualInputs.length === 1 ? '' : 's'}
                {effectiveTreatment ? ` · ${effectiveTreatment.name}` : ''}
              </span>
            </summary>
            <p className="pt-2 border-t border-black/10 font-mono text-[11px] leading-relaxed text-zinc-700 whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
              {compiledTranslation.compiledPrompt || resolvedStarScene.enrichedPrompt || platePrompt}
            </p>
          </details>
        </section>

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
          <div
            data-testid="plate-image-candidate-comparison"
            className="p-5 rounded-2xl bg-white border-2 border-[#109E6C] space-y-4 shadow-lg animate-in fade-in duration-150"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-3">
              <div className="space-y-0.5">
                <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F0] text-[#0D7A53] font-mono text-[9px] font-bold uppercase tracking-widest">
                  {imageCandidate.translationMode === 'reproduction'
                    ? 'DIRECT ORIGINAL PLACEMENT (NO AI)'
                    : `CANDIDATE VISUAL DERIVATIVE (${imageCandidate.aspectRatio})`}
                </span>
                <p className="font-mono text-[10px] text-zinc-600 pt-1">
                  Provider: {imageCandidate.model || 'gemini-nano-banana-2.1'} · Status:{' '}
                  {imageCandidate.providerTranslationStatus || 'generated'}
                  {imageCandidate.transmittedVisualRefIds &&
                  imageCandidate.transmittedVisualRefIds.length > 0
                    ? ` · Native Visual Refs: ${imageCandidate.transmittedVisualRefIds.join(', ')}`
                    : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {imageCandidate.translationMode !== 'reproduction' && (
                  <button
                    type="button"
                    data-testid="save-derivative-to-pocket"
                    onClick={handleSaveDerivativeToPocket}
                    disabled={isSavingDerivativeToPocket || derivativeSavedToPocket}
                    className="px-3 py-1.5 rounded-lg border border-[#109E6C]/40 bg-[#E6F7F0] text-[#0D7A53] hover:bg-[#d5f2e6] font-mono text-[10px] font-semibold uppercase flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                  >
                    {derivativeSavedToPocket ? <Check size={12} /> : <Bookmark size={12} />}
                    <span>
                      {derivativeSavedToPocket
                        ? 'Saved to Pocket'
                        : 'Save Derivative to Pocket'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setImageCandidate(null)}
                  className="px-3 py-1.5 rounded-lg border border-black/15 text-zinc-600 hover:text-black font-mono text-[10px] uppercase cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleApproveImageCandidate}
                  className="px-4 py-1.5 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  <Check size={12} />
                  <span>
                    {imageCandidate.translationMode === 'reproduction'
                      ? 'Confirm Direct Placement'
                      : 'Approve Image Candidate'}
                  </span>
                </button>
              </div>
            </div>

            {imageCandidate.fallbackNotice && (
              <p className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 font-sans text-xs">
                {imageCandidate.fallbackNotice}
              </p>
            )}

            <div className="grid sm:grid-cols-2 gap-4 items-center">
              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase text-zinc-500 block">
                  {imageCandidate.sourceAssetUrl
                    ? 'ORIGINAL CANONICAL SOURCE REFERENCE'
                    : 'CURRENT APPROVED IMAGE'}
                </span>
                {imageCandidate.sourceAssetUrl || originalMediaUrl ? (
                  <img
                    src={imageCandidate.sourceAssetUrl || originalMediaUrl}
                    alt="Original Reference or Current Plate"
                    className="w-full h-48 object-cover rounded-xl border border-black/10"
                  />
                ) : (
                  <div className="w-full h-48 rounded-xl bg-zinc-100 border border-black/10 flex items-center justify-center font-mono text-xs text-zinc-400">
                    No prior image
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase text-[#0D7A53] font-bold block">
                  {imageCandidate.translationMode === 'reproduction'
                    ? 'PLACED ORIGINAL ASSET'
                    : 'NEW GENERATED DERIVATIVE'}
                </span>
                <img
                  src={imageCandidate.imageUrl}
                  alt="Candidate Plate"
                  className="w-full h-48 object-cover rounded-xl border border-[#109E6C]"
                />
              </div>
            </div>
          </div>
        )}

        {/* Direct Manual Copy & Layout Controls (Open by default so plate write-ups are immediately editable) */}
        <details open className="group rounded-xl border border-black/15 bg-white/60 p-3.5">
          <summary className="cursor-pointer font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-700 flex items-center justify-between">
            <span>Direct Plate Write-Up, Headline &amp; Layout Overrides</span>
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
                {bodyCopyLabel || 'APPROVED PLATE BODY COPY'}
              </label>
              <textarea
                rows={4}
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
            className="px-4 py-2.5 rounded-lg border border-black/25 bg-[#FAF8F5] hover:bg-white text-[#141413] font-sans text-xs font-semibold transition-all cursor-pointer"
          >
            Save Prompt &amp; Write-Up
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
            data-testid="plate-execute-visual-translation"
            onClick={handleRegenerateImageCandidate}
            disabled={isGeneratingImage || !compiledTranslation.canExecute}
            className="px-4 py-2.5 rounded-lg border border-[#109E6C]/50 bg-[#E6F7F0] hover:bg-[#d5f2e6] text-[#0D7A53] font-sans text-xs font-semibold flex items-center gap-2 transition-all disabled:opacity-45 cursor-pointer"
          >
            {isGeneratingImage ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <ImageIcon size={14} />
            )}
            <span>
              {translationMode === 'reproduction'
                ? 'Place Original Asset (No AI)'
                : translationMode === 'translation'
                ? 'Translate Visual Candidate'
                : 'Interpret Visual Candidate'}
            </span>
          </button>
        </div>
      </div>

      {/* Ascension Drawer Modal bound to this Zine Image Plate */}
      <AscensionDrawerModal
        isOpen={showAscensionDrawer}
        onClose={() => setShowAscensionDrawer(false)}
        uid={activeUid}
        destination="zine_image_plate"
        translationMode={translationMode}
        editionId={zineId}
        plateId={`plate_0${pageIndex + 1}`}
        onBindToPlate={(plateRef, asset) => {
          setReferences((prev) => {
            const exists = prev.some((r) => r.specimenId === plateRef.specimenId);
            if (exists) {
              return prev.map((r) =>
                r.specimenId === plateRef.specimenId ? { ...r, ...plateRef } : r
              );
            }
            return [plateRef, ...prev];
          });
          setShowAscensionDrawer(false);
          setStatusMessage(
            `Bound canonical asset @${asset.handle} from ${SOURCE_COLLECTION_LABELS[asset.sourceCollection]} into Plate 0${pageIndex + 1} without duplicating source.`
          );
        }}
      />
    </div>
  );
};

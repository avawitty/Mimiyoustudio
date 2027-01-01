import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { downloadAudioAsset, resolvePlayableAudioUrl } from '../utils/audioAssetIntake';
import {
  resolvePublishedZineBySlugOrToken,
  buildEditionManifestFromZine,
  buildZineSlug,
} from '../services/localArchive';
import { fetchSharedPublicationFromCloud } from '../services/sharedPublicationStore';
import {
  buildDefaultSemioticTouchpoints,
  buildDefaultCelestialPlate,
  buildDefaultScreenwritePlate,
  buildDefaultConclusionPlate,
  normalizeEditorialSentenceCase,
  toEditorialTitleCase,
} from '../utils/zineLogic';
import { sanitizeEditorialCopy } from '../utils/zineReaderHelpers';
import { resolveEditionProvocation } from '../utils/zineCompositionDirectives';
import { PressProofLightbox } from './PressProofLightbox';
import {
  type DollPassportPlateTarget,
  UseDollPassportModal,
  UseDollPassportTag,
  isOmniLoopZine,
  loadPrivatePassportCastOverrides,
  removePrivatePassportCastOverride,
  savePrivatePassportCastOverride,
} from './UseDollPassportModal';
import {
  saveDollPassportPlateToPersonalIssue,
  stageOpenIssueInStudio,
} from '../utils/dollPassportIssueSave';
import { CoverCompositeMonograph } from './CoverCompositeMonograph';
import { EditorialZineMasthead } from './EditorialZineMasthead';
import { MarketResearchPlateComponent } from './MarketResearchPlateComponent';
import {
  ContinuumGossipDispatchesSection,
  DollPassportCastingPlateCard,
  EditorialArchiveFrontispieceCard,
  EditorialDispatchTicker,
} from './EditorialBroadsheetModules';
import { MimiWordmark } from './MimiWordmark';
import {
  Download,
  ArrowLeft,
  Check,
  Share2,
  ExternalLink,
  Volume2,
  VolumeX,
  Compass,
  Loader2,
  Code2,
  BookAudio,
  Globe,
  Bookmark,
  ChevronDown,
  FileText,
  GitBranch,
  FolderArchive,
  QrCode,
  Sliders,
  Sparkles,
  Type,
  GalleryHorizontal,
  LogIn,
  X,
} from 'lucide-react';
import { AccountAccessPanel } from './AccountAccessPanel';
import { ZineExecutiveSummaryDrawer } from './ZineExecutiveSummaryDrawer';
import { BridgedVersionBadge } from './BridgedVersionBadge';
import {
  buildPendingContinuumBridgeFromZine,
  resolveZineContinuumBridge,
  stagePendingContinuumBridge,
} from '../utils/continuumBridge';
import { ZineBundleExportModal } from './ZineBundleExportModal';
import { PrintableQrCodeModal } from './PrintableQrCodeModal';
import { EditorialPresentationControl } from './EditorialPresentationControl';
import {
  ARCHIVAL_EASE,
  AnimatedSpreadStage,
  ScrollRevealPlate,
  SpreadTransitionStyle,
  TactileEditorialButton,
} from './EditorialPlateMotion';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';
import { useUser } from '../contexts/UserContext';
import { addToPocket } from '../services/firebase';
import { getLocalPocket, getLocalLinguisticSignature } from '../services/localArchive';
import { saveCompleteTreatmentRecipe, saveCompleteIdiolect } from '../services/workspaceRecords';
import { appendStandoutLineToSignature } from '../utils/idiolectPromptCompiler';
import {
  EditionReferenceColophonStrip,
  InlineStarTagText,
} from './InlineStarTagText';
import { SpecimenReferenceInspectorModal } from './SpecimenReferenceInspectorModal';
import { sanitizeReferenceManifestForPublic } from '../utils/specimenCabinetSync';
import type { ZineReferenceSnapshot } from '../types';
import {
  getCuratedEditionBySlug,
  getCuratedTreatmentRecipeById,
  getCuratedTreatmentRecipesForPack,
} from '../data/editorialCollections';
import { ZineReadAloudPlayer } from './ZineReadAloudPlayer';
import { AnnotationMargin } from './AnnotationMargin';
import { ZineCommentSection } from './ZineCommentSection';
import { useLiveTranslation } from '../contexts/LiveTranslationContext';
import { SonicDecouplingPlayer } from './SonicDecouplingPlayer';
import { SonicColophonBar } from './SonicColophonBar';
import { MaterialIndexPanel } from './MaterialIndexPanel';
import { SemioticTouchpointsPlate } from './SemioticTouchpointsPlate';
import { FloatingSelectionPin } from './FloatingSelectionPin';
import { InlineFootnoteProse } from './InlineFootnoteProse';
import { buildEditionFootnotes, EditorialFootnote } from '../utils/editorialFootnotes';
import {
  saveHighlightToScry,
  saveLinkedDefinitionToScry,
} from '../utils/scryTrackedVectors';
import { QuoteCardModal } from './QuoteCardModal';
import { isMotionVideoUrl } from './LivingMotionCover';
import { CelestialCalibrationPlate } from './CelestialCalibrationPlate';
import { TasteReadingCard } from './TasteReadingCard';
import { isPublishableTasteReadingPlate } from '../utils/tasteReading';
import { BiosemioticsPlateComponent } from './BiosemioticsPlateComponent';
import { MirrorSpecimenPlateComponent } from './MirrorSpecimenPlateComponent';
import {
  FortuneFishSeal,
  OracleManifestImage,
  OracleSelfWritingText,
} from './OracleReveal';
import { FortuneSlipRitual } from './FortuneSlipRitual';
import { savePendingFortuneSeed } from '../utils/fortuneSlipEngine';
import { TreatmentDossierDrawer } from './TreatmentEmblemSystem';
import { BrandSpaceColophonSection } from './BrandSpaceColophon';
import { MonographEnclosurePanel } from './MonographEnclosurePanel';
import {
  buildEnclosedInstrumentsSummary,
  buildEnclosureHandoffPayload,
  buildMonographEnclosureManifest,
  resolveEditionPublicationStatus,
} from '../utils/monographEnclosure';
import { createUniversalReference } from '../utils/universalReferenceCompiler';
import { buildIssueCreationCelestialPlate } from '../utils/celestialReadingEngine';
import { isAuthorizedCelestialPlate } from '../utils/celestialProvider';
import { enrichSemioticTouchpointsWithGroundingLinks } from '../utils/semioticGrounding';
import {
  NativeSemioticInstrumentRef,
  StudioFieldGuideActionKind,
  ZineMetadata,
  ZinePublication,
} from '../types';
import { executeZineWebShare } from '../utils/zineShare';
import {
  downloadA4MonographHtml,
  exportSinglePlatePng,
  exportZineAsPrintReadyPdf,
  triggerA4PdfPrint,
} from '../utils/exportUtils';
import {
  EmbedAspectPreset,
  EmbedThemeMode,
  resolveExportPlatesWithImages,
} from '../utils/exportRenderer';
import { EmbedDistributionModal } from './EmbedDistributionModal';
import { ChevronLeft, ChevronRight, Printer, Smartphone, BookOpen, Image as ImageIcon } from 'lucide-react';
import { projectPublicAperture } from '../utils/publicAperture';
import {
  buildPublicPublicationJsonLd,
  buildSharedEditionJsonLd,
  evaluateSemanticEditionEligibility,
  syncPublicationJsonLdInDocumentHead,
} from '../utils/semanticGraph';
import {
  EditorialPresentation,
  ZineFontPairingId,
  ZineFontStyle,
  ZineTitlePresetId,
  ZineTitleTextAlign,
  ZineTitleTextTransform,
  ZineTitleTracking,
  applyFontPairing,
  applyTitleTypographyPreset,
  detectActiveTitleTypographyPreset,
  fontStyleToEditorialTypography,
  resolveEditorialPresentationTokens,
} from '../utils/editorialPresentation';
import { ZineFontStyleSelector } from './ZineFontStyleSelector';
import { ZineFontPairingSelector } from './ZineFontPairingSelector';
import {
  CustomEditorialPreset,
  applyCustomEditorialPreset,
} from '../utils/customEditorialPresets';
import { ZineTitleWeightSlider } from './ZineTitleWeightSlider';
import { ZineTitleLineHeightSlider } from './ZineTitleLineHeightSlider';
import { ZineTitleTransformToggle } from './ZineTitleTransformToggle';
import { ZineTitleTrackingSelector } from './ZineTitleTrackingSelector';
import { ZineTitleAlignToggle } from './ZineTitleAlignToggle';
import { ZineTitlePresetButtons } from './ZineTitlePresetButtons';
import { ZineTitleColorPicker } from './ZineTitleColorPicker';
import { ZineTitleShadowControl } from './ZineTitleShadowControl';
import { ZineTitleBarLayoutSwitcher } from './ZineTitleBarLayoutSwitcher';
import {
  ZineTitleBarLayoutMode,
  loadZineTitleBarLayout,
  saveZineTitleBarLayout,
} from '../utils/zineTitleBarLayout';
import {
  ARCHIVAL_PRESENTATION_GRAMMARS,
  ArchivalGrammarId,
  ORDERED_ARCHIVAL_GRAMMARS,
} from '../utils/editorialInvariant';
import { ContextColophonCard } from './ContextColophonCard';
import {
  compileEditionContextColophon,
  stripPrivateColophonForPublicAperture,
} from '../utils/intellectualLineage';
import {
  buildZineSocialShareSpec,
  openSocialShareCard9x16,
} from '../utils/socialShareCard9x16';
import { ZineFeaturedLinksSection } from './ZineFeaturedLinksSection';
import { ZineLinkedEditCardsSection } from './ZineLinkedEditCardsSection';
import { resolveZineFeaturedLinks } from '../utils/zineFeaturedLinks';
import { resolveZineSourceUploads } from '../utils/zineReaderHelpers';

interface PublishedZineReaderProps {
  slugOrToken: string;
  autoOpenInZineReader?: boolean;
  onOpenInZineReader?: (zine: ZineMetadata) => void;
  onExitReader?: () => void;
  onOpenFieldGuide?: (suiteSlug?: string) => void;
  onNavigateToSlug?: (slug: string) => void;
  onNavigateToChamber?: (action: StudioFieldGuideActionKind) => void;
}

export const PublishedZineReader: React.FC<PublishedZineReaderProps> = ({
  slugOrToken,
  autoOpenInZineReader = false,
  onOpenInZineReader,
  onExitReader,
  onOpenFieldGuide,
  onNavigateToSlug,
  onNavigateToChamber,
}) => {
  const [resolvedSyncRevision, setResolvedSyncRevision] = useState(0);
  const [cloudResolved, setCloudResolved] = useState<{
    zine: ZineMetadata;
    publication?: ZinePublication;
    requestedKey: string;
  } | null>(null);
  const [isCheckingCloud, setIsCheckingCloud] = useState(false);
  const [isUnavailable, setIsUnavailable] = useState(false);
  const [embedBlockedNotice, setEmbedBlockedNotice] = useState<string | null>(null);
  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [isReadAloudOpen, setIsReadAloudOpen] = useState(false);
  const [isSavedToPocket, setIsSavedToPocket] = useState(false);
  const [isSavingPocket, setIsSavingPocket] = useState(false);
  const [savedCollectibleIds, setSavedCollectibleIds] = useState<Record<string, boolean>>({});
  const [lexiconRegister, setLexiconRegister] = useState<'exterior' | 'interior'>('exterior');
  const [isTreatmentDossierOpen, setIsTreatmentDossierOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [quoteCardDraft, setQuoteCardDraft] = useState<string | null>(null);
  const [readerHighlightNotice, setReaderHighlightNotice] = useState<string | null>(null);
  const [inspectedReaderRef, setInspectedReaderRef] = useState<ZineReferenceSnapshot | null>(null);
  const exportMenuRef = React.useRef<HTMLDivElement | null>(null);
  const readerContainerRef = React.useRef<HTMLDivElement | null>(null);
  const { user, profile } = useUser();
  const uid = user?.uid || 'ghost_user';
  const { targetLanguage, isTranslating, openTranslationModal } = useLiveTranslation();
  const [isMobileControlsOpen, setIsMobileControlsOpen] = useState(false);
  const [isExecutiveSummaryOpen, setIsExecutiveSummaryOpen] = useState(false);
  const [isReaderAuthModalOpen, setIsReaderAuthModalOpen] = useState(false);
  const isGhostVisitor =
    !user || user.isAnonymous || (user.uid || '').startsWith('ghost_');

  useEffect(() => {
    if (!isGhostVisitor && isReaderAuthModalOpen) {
      setIsReaderAuthModalOpen(false);
    }
  }, [isGhostVisitor, isReaderAuthModalOpen]);

  useEffect(() => {
    if (!isReaderAuthModalOpen && !isMobileControlsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsReaderAuthModalOpen(false);
        setIsMobileControlsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isReaderAuthModalOpen, isMobileControlsOpen]);

  useEffect(() => {
    if (!isExportMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsExportMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isExportMenuOpen]);


  const urlParams =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : null;
  const isEmbedMode = urlParams?.get('embed') === 'true';

  useEffect(() => {
    let active = true;
    const isInitialForSlug = cloudResolved?.requestedKey !== slugOrToken;
    if (isInitialForSlug) {
      setCloudResolved(null);
      setIsCheckingCloud(true);
    }
    setIsUnavailable(false);
    setEmbedBlockedNotice(null);

    const cleanKey = String(slugOrToken || '')
      .replace(/^\/?(z|s)\//, '')
      .replace(/^#zine\//, '')
      .split('?')[0]
      .trim();
    const controller = new AbortController();
    const query = isEmbedMode ? '?embed=true' : '';

    const loadPublishedRecord = async () => {
      // Unpublished curated editorial drafts resolve immediately in non-embed review mode
      // without issuing an expected-404 network request to the public publications endpoint.
      if (!isEmbedMode) {
        const curatedDraft = getCuratedEditionBySlug(cleanKey, { includeDrafts: true });
        if (curatedDraft && !curatedDraft.isPublic) {
          if (active) {
            setCloudResolved({
              zine: curatedDraft,
              requestedKey: slugOrToken,
            });
          }
          return;
        }
      }

      let apiHitError = false;
      try {
        const response = await fetch(
          `/api/publications/${encodeURIComponent(cleanKey)}${query}`,
          { cache: 'no-store', signal: controller.signal }
        );
        if (response.ok) {
          const record = await response.json();
          if (active && record?.zine) {
            setCloudResolved({
              zine: record.zine,
              publication: record.publication,
              requestedKey: slugOrToken,
            });
            return;
          }
        } else if (response.status === 403 && isEmbedMode) {
          const body = await response.json().catch(() => null);
          if (active) {
            setEmbedBlockedNotice(
              body?.error || 'External embeds have been disabled or revoked for this edition.'
            );
            setCloudResolved(null);
          }
          return;
        } else if (response.status >= 500) {
          apiHitError = true;
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        apiHitError = true;
      }

      // Direct Firestore /shared_publications/{routeKey} fallback:
      // Guarantees unlisted /s/{token} and public /z/{slug} links remain accessible
      // across server cold starts, preview restarts, and outside devices.
      try {
        const cloudRecord = await fetchSharedPublicationFromCloud(cleanKey, {
          embed: isEmbedMode,
        });
        if (!active) return;
        if (cloudRecord?.zine) {
          setCloudResolved({
            zine: cloudRecord.zine,
            publication: cloudRecord.publication as unknown as ZinePublication,
            requestedKey: slugOrToken,
          });
          return;
        }
        // Neither API nor Firestore found an active published record.
        // Allow direct editorial review of unpublished curated draft editions (never in external embed mode).
        if (!isEmbedMode) {
          const curatedDraft = getCuratedEditionBySlug(cleanKey, { includeDrafts: true });
          if (curatedDraft) {
            setCloudResolved({
              zine: curatedDraft,
              requestedKey: slugOrToken,
            });
            return;
          }
        }
        setCloudResolved(null);
        if (apiHitError) {
          setIsUnavailable(true);
        }
      } catch (err: any) {
        if (!active) return;
        if (!isEmbedMode) {
          const curatedDraft = getCuratedEditionBySlug(cleanKey, { includeDrafts: true });
          if (curatedDraft) {
            setCloudResolved({
              zine: curatedDraft,
              requestedKey: slugOrToken,
            });
            return;
          }
        }
        if (err?.code === 'EMBEDS_DISABLED' || err?.status === 403) {
          setEmbedBlockedNotice(
            err.message || 'External embeds have been disabled or revoked for this edition.'
          );
          setCloudResolved(null);
        } else {
          setIsUnavailable(true);
        }
      }
    };

    void loadPublishedRecord().finally(() => {
      if (active) setIsCheckingCloud(false);
    });

    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slugOrToken, isEmbedMode, resolvedSyncRevision]);

  useEffect(() => {
    const refresh = () => {
      setResolvedSyncRevision((value) => value + 1);
    };
    const visible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', visible);
    };
  }, []);

  const rawResolved = cloudResolved?.requestedKey === slugOrToken ? cloudResolved : null;

  const rawZine = rawResolved?.zine || null;
  const publication = rawResolved?.publication;

  // Enforce the Public Aperture boundary client-side as well (never render raw working records)
  const publicAperture = useMemo(() => {
    if (!rawZine) return null;
    return projectPublicAperture(rawZine, {
      embed: isEmbedMode,
      visibility: (publication?.visibility || rawZine.visibility || 'public') as any,
    });
  }, [rawZine, isEmbedMode, publication?.visibility]);

  const zine = publicAperture?.zine || null;
  const editionFootnotes = useMemo(() => buildEditionFootnotes(zine), [zine]);
  const apertureReport = publicAperture?.apertureReport || null;
  const autoOpenedForKeyRef = React.useRef<string | null>(null);

  const handleOpenInZineReadView = React.useCallback(() => {
    if (!onOpenInZineReader || !zine) return;
    const isAuthorOwner = Boolean(
      rawZine && user && !user.isAnonymous && rawZine.userId && rawZine.userId === user.uid
    );
    onOpenInZineReader(isAuthorOwner && rawZine ? rawZine : zine);
  }, [onOpenInZineReader, rawZine, user, zine]);

  useEffect(() => {
    if (!autoOpenInZineReader || isEmbedMode || !onOpenInZineReader || !zine) return;
    if (autoOpenedForKeyRef.current === slugOrToken) return;
    autoOpenedForKeyRef.current = slugOrToken;
    handleOpenInZineReadView();
  }, [autoOpenInZineReader, handleOpenInZineReadView, isEmbedMode, onOpenInZineReader, slugOrToken, zine]);

  const isFoundationalOrCoverComposite = Boolean(
    zine?.edition === 'foundational' || zine?.edition === 'staple' || zine?.content?.coverComposite
  );

  const embedAspect: EmbedAspectPreset =
    urlParams?.get('aspect') === '9:16'
      ? '9:16'
      : urlParams?.get('aspect') === '3:4'
      ? '3:4'
      : urlParams?.get('aspect') === '16:9'
      ? '16:9'
      : '4:3';
  const embedTheme: EmbedThemeMode =
    urlParams?.get('theme') === 'dark' ? 'dark' : 'light';
  const initialEmbedPlate = Math.max(
    0,
    (Number(urlParams?.get('plate')) || 1) - 1
  );

  const [activeGrammarOverride, setActiveGrammarOverride] = useState<ArchivalGrammarId | null>(null);
  const [readerPresentationOverride, setReaderPresentationOverride] =
    useState<EditorialPresentation | null>(null);
  const [isTypographyPanelOpen, setIsTypographyPanelOpen] = useState(false);
  const [showZipBundleModal, setShowZipBundleModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [dollPassportTarget, setDollPassportTarget] = useState<DollPassportPlateTarget | null>(null);
  const [dollPassportPlateOverrides, setDollPassportPlateOverrides] = useState<Record<number, string>>({});
  const [dollPassportKeyOverrides, setDollPassportKeyOverrides] = useState<Record<string, string>>({});

  useEffect(() => {
    const editionPrefix = `${zine?.slug || zine?.id || 'omni'}-plate-`;
    const saved = loadPrivatePassportCastOverrides(uid);
    const matched: Record<number, string> = {};
    for (const [key, url] of Object.entries(saved)) {
      if (key.startsWith(editionPrefix)) {
        const idx = Number(key.slice(editionPrefix.length));
        if (Number.isInteger(idx) && idx >= 0 && typeof url === 'string' && url) {
          matched[idx] = url;
        }
      }
    }
    setDollPassportPlateOverrides(matched);
    setDollPassportKeyOverrides(saved);
  }, [uid, zine?.slug, zine?.id]);
  const [spreadDirection, setSpreadDirection] = useState<1 | -1>(1);
  const [spreadBoundaryPulse, setSpreadBoundaryPulse] = useState(0);
  const [spreadTransitionStyle, setSpreadTransitionStyle] = useState<SpreadTransitionStyle>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('mimi_reader_spread_transition') : null;
      return saved === 'slide' ? 'slide' : 'book';
    } catch {
      return 'book';
    }
  });
  const prefersReducedMotion = Boolean(useReducedMotion());
  const manifestPlateCountRef = React.useRef<number>(0);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [titleBarLayout, setTitleBarLayout] = useState<ZineTitleBarLayoutMode>(() =>
    loadZineTitleBarLayout()
  );

  const handleTitleBarLayoutChange = (next: ZineTitleBarLayoutMode) => {
    setTitleBarLayout(saveZineTitleBarLayout(next));
  };

  const handleSetSpreadTransitionStyle = (next: SpreadTransitionStyle) => {
    setSpreadTransitionStyle(next);
    try {
      window.localStorage.setItem('mimi_reader_spread_transition', next);
    } catch {
      // ignore storage errors
    }
  };

  const editionPresentationTokens = useMemo(
    () =>
      resolveEditorialPresentationTokens(
        readerPresentationOverride
          ? readerPresentationOverride
          : activeGrammarOverride
          ? ARCHIVAL_PRESENTATION_GRAMMARS[activeGrammarOverride].presentation
          : zine?.editorialPresentation || zine?.content?.editorialPresentation
      ),
    [
      readerPresentationOverride,
      activeGrammarOverride,
      zine?.editorialPresentation,
      zine?.content?.editorialPresentation,
    ]
  );

  const activeFontStyle = editionPresentationTokens.fonts.fontStyle;
  const activeFontPairing = editionPresentationTokens.fonts.pairingId;
  const activeTitleFontWeight = editionPresentationTokens.optical.titleFontWeight;
  const activeTitleTextTransform = editionPresentationTokens.optical.titleTextTransform;
  const activeTitleTracking = editionPresentationTokens.optical.titleTracking;
  const activeTitleTrackingEm = editionPresentationTokens.optical.titleTrackingEm;
  const activeTitleTextAlign = editionPresentationTokens.optical.titleTextAlign;
  const activeTitleColor = editionPresentationTokens.optical.titleColor;
  const activeTitleShadowIntensity = editionPresentationTokens.optical.titleShadowIntensity;
  const activeTitleShadowBlur = editionPresentationTokens.optical.titleShadowBlur;
  const activeTitleTextShadow = editionPresentationTokens.optical.titleTextShadow;
  const activeTitleLineHeight = editionPresentationTokens.optical.titleLineHeight;
  const activeTitleVerticalRhythm = editionPresentationTokens.optical.titleVerticalRhythmRem;
  const activeTitlePresetId = detectActiveTitleTypographyPreset(
    editionPresentationTokens.presentation
  );
  const handleQuickFontStyleChange = (nextStyle: ZineFontStyle) => {
    setReaderPresentationOverride({
      ...editionPresentationTokens.presentation,
      typography: fontStyleToEditorialTypography(nextStyle),
      fontPairing: undefined,
      customFontPairing: undefined,
      source: 'reader-restyle',
      updatedAt: new Date().toISOString(),
    });
  };
  const handleQuickFontPairingChange = (nextPairing: ZineFontPairingId) => {
    setReaderPresentationOverride({
      ...applyFontPairing(editionPresentationTokens.presentation, nextPairing),
      source: 'reader-restyle',
      updatedAt: new Date().toISOString(),
    });
  };
  const handleQuickCustomPresetApply = (preset: CustomEditorialPreset) => {
    setReaderPresentationOverride(
      applyCustomEditorialPreset(editionPresentationTokens.presentation, preset, {
        source: 'reader-restyle',
      })
    );
  };
  const handleQuickTitleFontWeightChange = (nextWeight: number) => {
    setReaderPresentationOverride({
      ...editionPresentationTokens.presentation,
      titleFontWeight: nextWeight,
      source: 'reader-restyle',
      updatedAt: new Date().toISOString(),
    });
  };
  const handleQuickTitleTextTransformChange = (nextTransform: ZineTitleTextTransform) => {
    setReaderPresentationOverride({
      ...editionPresentationTokens.presentation,
      titleTextTransform: nextTransform,
      source: 'reader-restyle',
      updatedAt: new Date().toISOString(),
    });
  };
  const handleQuickTitleTrackingChange = (nextTracking: ZineTitleTracking) => {
    setReaderPresentationOverride({
      ...editionPresentationTokens.presentation,
      titleTracking: nextTracking,
      source: 'reader-restyle',
      updatedAt: new Date().toISOString(),
    });
  };
  const handleQuickTitleLineHeightChange = (nextLineHeight: number) => {
    setReaderPresentationOverride({
      ...editionPresentationTokens.presentation,
      titleLineHeight: nextLineHeight,
      source: 'reader-restyle',
      updatedAt: new Date().toISOString(),
    });
  };
  const handleQuickTitleTextAlignChange = (nextAlign: ZineTitleTextAlign) => {
    setReaderPresentationOverride({
      ...editionPresentationTokens.presentation,
      titleTextAlign: nextAlign,
      source: 'reader-restyle',
      updatedAt: new Date().toISOString(),
    });
  };
  const handleQuickTitlePresetSelect = (presetId: ZineTitlePresetId) => {
    setReaderPresentationOverride({
      ...applyTitleTypographyPreset(editionPresentationTokens.presentation, presetId),
      source: 'reader-restyle',
      updatedAt: new Date().toISOString(),
    });
  };
  const handleQuickTitleColorChange = (nextColor?: string) => {
    setReaderPresentationOverride({
      ...editionPresentationTokens.presentation,
      titleColor: nextColor,
      source: 'reader-restyle',
      updatedAt: new Date().toISOString(),
    });
  };
  const handleQuickTitleShadowChange = (next: { intensity: number; blur: number }) => {
    setReaderPresentationOverride({
      ...editionPresentationTokens.presentation,
      titleShadowIntensity: next.intensity,
      titleShadowBlur: next.blur,
      source: 'reader-restyle',
      updatedAt: new Date().toISOString(),
    });
  };

  const [viewStyle, setViewStyle] = useState<'composite' | 'monograph' | 'spread' | 'lightbox'>(
    isEmbedMode
      ? 'lightbox'
      : editionPresentationTokens.presentation.readingMode === 'spread'
      ? 'spread'
      : 'monograph'
  );
  const [activePlateIdx, setActivePlateIdx] = useState<number>(initialEmbedPlate);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showColophon, setShowColophon] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [customCoverUrl, setCustomCoverUrl] = useState<string | undefined>(undefined);
  const [isPlayingTrack, setIsPlayingTrack] = useState(false);
  const audioElRef = React.useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setActiveGrammarOverride(null);
  }, [slugOrToken]);

  useEffect(() => {
    if (!zine?.id) {
      setIsSavedToPocket(false);
      return;
    }
    try {
      const existing = getLocalPocket(uid);
      const alreadySaved = existing.some(
        (item) => item.type === 'zine_card' && item.content?.zineId === zine.id
      );
      setIsSavedToPocket(alreadySaved);
    } catch {
      setIsSavedToPocket(false);
    }
  }, [uid, zine?.id]);

  useEffect(() => {
    setViewStyle(
      isEmbedMode
        ? 'lightbox'
        : isFoundationalOrCoverComposite && !activeGrammarOverride
        ? 'composite'
        : editionPresentationTokens.presentation.readingMode === 'spread'
        ? 'spread'
        : 'monograph'
    );
    setCustomCoverUrl(undefined);
    setActivePlateIdx(initialEmbedPlate);
  }, [
    slugOrToken,
    isFoundationalOrCoverComposite,
    isEmbedMode,
    activeGrammarOverride,
    editionPresentationTokens.presentation.readingMode,
  ]);

  const rawEffectiveAudioUrl =
    zine?.content?.sonicSignature?.audioAssetUrl || zine?.content?.soundtrackUrl || null;
  const [resolvedEffectiveAudioUrl, setResolvedEffectiveAudioUrl] = useState<string | null>(
    () =>
      rawEffectiveAudioUrl && !rawEffectiveAudioUrl.startsWith('idb-audio://')
        ? rawEffectiveAudioUrl
        : null
  );

  useEffect(() => {
    let cancelled = false;
    if (!rawEffectiveAudioUrl) {
      setResolvedEffectiveAudioUrl(null);
      return;
    }
    if (!rawEffectiveAudioUrl.startsWith('idb-audio://')) {
      setResolvedEffectiveAudioUrl(rawEffectiveAudioUrl);
      return;
    }
    void resolvePlayableAudioUrl(rawEffectiveAudioUrl).then((url) => {
      if (!cancelled) setResolvedEffectiveAudioUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [rawEffectiveAudioUrl]);

  // Sync canonical PublicationIssue JSON-LD for public /z/ editions and privacy-safe shared JSON-LD for authorized /s/ editions
  useEffect(() => {
    const isUnlistedRoute =
      String(slugOrToken || '').startsWith('shr_') ||
      (typeof window !== 'undefined' && window.location.pathname.startsWith('/s/'));
    if (!zine || isEmbedMode) {
      syncPublicationJsonLdInDocumentHead(null);
      return;
    }
    const vis = publication?.visibility || zine.visibility || (zine.isPublic ? 'public' : 'private');
    if (isUnlistedRoute) {
      if (vis !== 'unlisted' && vis !== 'public') {
        syncPublicationJsonLdInDocumentHead(null);
        return;
      }
      try {
        const cleanToken = String(slugOrToken || '').replace(/^\/?s\//, '').trim();
        const origin =
          typeof window !== 'undefined' && window.location?.origin
            ? window.location.origin
            : 'https://www.mimi.you';
        const jsonLd = buildSharedEditionJsonLd({
          zine,
          visibility: vis,
          shareToken: cleanToken,
          shareUrl: `${origin}/s/${encodeURIComponent(cleanToken)}`,
          publishedAt: publication?.publishedAt || zine.publicationDate || zine.timestamp,
        });
        syncPublicationJsonLdInDocumentHead(jsonLd);
      } catch {
        syncPublicationJsonLdInDocumentHead(null);
      }
      return () => {
        syncPublicationJsonLdInDocumentHead(null);
      };
    }
    const eligibility = evaluateSemanticEditionEligibility({
      visibility: vis,
      slug: publication?.slug || zine.slug,
      isPersisted: Boolean(publication || zine.edition === 'foundational' || zine.edition === 'staple' || zine.isPublic),
      publishedUrl: publication?.canonicalUrl,
      title: zine.title,
    });
    if (!eligibility.eligible) {
      syncPublicationJsonLdInDocumentHead(null);
      return;
    }
    try {
      const jsonLd = buildPublicPublicationJsonLd({
        zine,
        visibility: vis,
        isPersisted: true,
        publishedAt: publication?.publishedAt || zine.publicationDate || zine.timestamp,
        slug: eligibility.canonicalSlug,
      });
      syncPublicationJsonLdInDocumentHead(jsonLd);
    } catch {
      syncPublicationJsonLdInDocumentHead(null);
    }
    return () => {
      syncPublicationJsonLdInDocumentHead(null);
    };
  }, [zine, publication, isEmbedMode, slugOrToken]);

  // Keep unlisted /s/ share links strictly non-indexable even on client-side navigation
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isUnlistedView =
      String(slugOrToken || '').startsWith('shr_') ||
      window.location.pathname.startsWith('/s/') ||
      publication?.visibility === 'unlisted' ||
      zine?.visibility === 'unlisted';

    const existingMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="robots"][data-mimi-unlisted="true"]'
    );
    if (isUnlistedView) {
      if (!existingMeta) {
        const meta = document.createElement('meta');
        meta.name = 'robots';
        meta.content = 'noindex, nofollow, noarchive';
        meta.setAttribute('data-mimi-unlisted', 'true');
        document.head.appendChild(meta);
      } else {
        existingMeta.content = 'noindex, nofollow, noarchive';
      }
    } else if (existingMeta) {
      existingMeta.remove();
    }

    return () => {
      const cleanupMeta = document.querySelector<HTMLMetaElement>(
        'meta[name="robots"][data-mimi-unlisted="true"]'
      );
      if (cleanupMeta) cleanupMeta.remove();
    };
  }, [slugOrToken, publication?.visibility, zine?.visibility]);

  useEffect(() => {
    const handleScroll = () => {
      const winScroll = document.documentElement.scrollTop;
      const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const scrolled = height > 0 ? (winScroll / height) * 100 : 0;
      setScrollProgress(scrolled);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Keyboard navigation in Spread / Flip & Lightbox modes with directional motion & coherent haptics
  useEffect(() => {
    if (viewStyle !== 'spread' && viewStyle !== 'lightbox') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const totalPlates = manifestPlateCountRef.current || zine?.content?.pages?.length || 0;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSpreadDirection(1);
        setActivePlateIdx((prev) => {
          if (totalPlates > 0 && prev >= totalPlates - 1) {
            setSpreadBoundaryPulse((p) => p + 1);
            triggerEditorialHaptic('boundary_resist', {
              enabled: editionPresentationTokens.hapticsEnabled,
            });
            return prev;
          }
          triggerEditorialHaptic('page_turn', {
            enabled: editionPresentationTokens.hapticsEnabled,
          });
          return prev + 1;
        });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSpreadDirection(-1);
        setActivePlateIdx((prev) => {
          if (prev <= 0) {
            setSpreadBoundaryPulse((p) => p + 1);
            triggerEditorialHaptic('boundary_resist', {
              enabled: editionPresentationTokens.hapticsEnabled,
            });
            return 0;
          }
          triggerEditorialHaptic('page_turn', {
            enabled: editionPresentationTokens.hapticsEnabled,
          });
          return prev - 1;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewStyle, zine?.content?.pages?.length, editionPresentationTokens.hapticsEnabled]);

  const hasAutoScrolledMarketRef = useRef(false);
  useEffect(() => {
    if (
      hasAutoScrolledMarketRef.current ||
      !zine?.content?.marketResearchPlate ||
      isEmbedMode ||
      typeof window === 'undefined'
    ) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const wantsMarket =
      params.get('plate') === 'market' || window.location.hash === '#market-research-brief';
    if (!wantsMarket) return;
    if (viewStyle !== 'monograph') {
      setViewStyle('monograph');
      return;
    }
    hasAutoScrolledMarketRef.current = true;
    const timer = window.setTimeout(() => {
      const target = document.getElementById('market-research-brief');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [zine?.id, zine?.content?.marketResearchPlate, isEmbedMode, viewStyle]);

  if (!zine && isCheckingCloud) {
    return (
      <div className="min-h-screen bg-white text-[#0A0A0A] flex items-center justify-center p-6">
        <div className="text-center space-y-4">
          <Loader2 size={24} className="animate-spin text-[#0D7A53] mx-auto" />
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-neutral-500">
            RESOLVING CANONICAL EDITION ({slugOrToken})...
          </p>
        </div>
      </div>
    );
  }

  if (!zine) {
    return (
      <div className="min-h-screen bg-white text-[#0A0A0A] flex items-center justify-center p-6">
        <div className="max-w-lg w-full p-8 sm:p-10 border border-neutral-200 bg-white text-center space-y-5">
          <div className="flex justify-center">
            <MimiWordmark height={32} variant="ink" />
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#6E1E24] block">
            {embedBlockedNotice
              ? '403 · EMBED ACCESS REVOKED OR DISABLED'
              : isUnavailable
              ? 'PUBLICATION TEMPORARILY UNAVAILABLE'
              : '404 · EDITION NOT FOUND OR PRIVATE'}
          </span>
          <h1 className="font-serif italic text-3xl sm:text-4xl">
            {embedBlockedNotice ? 'Embed Unavailable' : 'Unresolved Publication'}
          </h1>
          <p className="font-sans text-sm text-neutral-600 leading-relaxed">
            {embedBlockedNotice
              ? embedBlockedNotice
              : isUnavailable
              ? 'The publication service could not confirm access. Check your connection and retry; no cached private edition has been substituted.'
              : <>The requested zine edition (<span className="font-mono text-[#0A0A0A]">{slugOrToken}</span>) is private, withdrawn from public circulation, or does not exist in the Proscenium archive.</>}
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {onOpenFieldGuide && (
              <button
                type="button"
                onClick={() => onOpenFieldGuide()}
                className="min-h-[44px] px-5 py-2.5 bg-[#109E6C] text-white font-mono text-[10px] uppercase tracking-widest flex items-center gap-1.5 hover:bg-[#0D7A53] transition-colors cursor-pointer"
              >
                <Compass size={13} />
                <span>Browse Field Guide</span>
              </button>
            )}
            {onExitReader && (
              <button
                type="button"
                onClick={onExitReader}
                className="min-h-[44px] px-5 py-2.5 bg-[#0A0A0A] text-white font-mono text-[10px] uppercase tracking-widest hover:opacity-90 transition-opacity cursor-pointer"
              >
                Enter Curatorial Studio
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const rawSemioticTouchpoints =
    zine.content.semioticTouchpoints ||
    buildDefaultSemioticTouchpoints(zine.title, zine.tone, zine.content.seedPrompt);
  const semioticTouchpoints = enrichSemioticTouchpointsWithGroundingLinks(
    rawSemioticTouchpoints,
    (zine.content.referenceLedger || []).map((r) => ({ title: r.title, uri: r.uri }))
  );
  const celestialCalibration =
    zine.content.celestialCalibration?.enabled === false
      ? zine.content.celestialCalibration
      : isAuthorizedCelestialPlate(zine.content.celestialCalibration)
        ? zine.content.celestialCalibration!
        : buildIssueCreationCelestialPlate({
            createdAtMs: zine.timestamp,
            zineTitle: zine.title,
            zineArchetype: zine.content.archetype_identity,
            zineTone: zine.tone,
            seedPrompt: zine.content.seedPrompt,
            includedInPublication: true,
          });
  const screenwritePlate =
    zine.content.screenwritePlate ||
    buildDefaultScreenwritePlate(
      zine.title,
      zine.content.seedPrompt || '',
      zine.tone
    );
  const resolvedProvocation = resolveEditionProvocation({
    ...zine.content,
    title: zine.title,
  });
  const conclusionPlate =
    zine.content.conclusionPlate ||
    buildDefaultConclusionPlate(
      zine.title,
      zine.content.structuralConclusion,
      resolvedProvocation,
      zine.content.seedPrompt || ''
    );

  const effectiveVisibility =
    publication?.visibility ||
    (zine.visibility as any) ||
    (zine.isPublic ? 'public' : 'unlisted');

  const manifest = buildEditionManifestFromZine(
    {
      ...zine,
      content: {
        ...zine.content,
        semioticTouchpoints,
        celestialCalibration,
        screenwritePlate,
        conclusionPlate,
      },
    },
    effectiveVisibility
  );
  manifestPlateCountRef.current = manifest.plates.length;

  if (effectiveVisibility === 'unlisted') {
    manifest.shareToken = String(slugOrToken).replace(/^\/?s\//, '');
  }
  const confirmedReaderPath = effectiveVisibility === 'public' ? `/z/${manifest.slug}` : `/s/${manifest.shareToken}`;

  const relatedEditions = (zine.relatedPublicationIds || [])
    .map((id) => resolvePublishedZineBySlugOrToken(id)?.zine)
    .filter((item): item is ZineMetadata => Boolean(item));

  const handleCopyReaderLink = async () => {
    const runtimeOrigin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://www.mimi.you';
    const livePath =
      effectiveVisibility === 'public'
        ? `/z/${manifest.slug || zine.slug || zine.id}`
        : `/s/${String(slugOrToken).replace(/^\/?s\//, '')}`;
    const liveShareUrl = `${runtimeOrigin}${livePath}`;

    const outcome = await executeZineWebShare({
      zine,
      publishedUrl: liveShareUrl,
    });
    if (outcome.status === 'shared' || outcome.status === 'fallback-copied') {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  const handleToggleTrackAudio = () => {
    const audio = audioElRef.current;
    if (!audio) return;
    if (isPlayingTrack) {
      audio.pause();
      setIsPlayingTrack(false);
    } else {
      audio.play().then(() => setIsPlayingTrack(true)).catch(() => {});
    }
  };

  const effectiveAudioUrl =
    resolvedEffectiveAudioUrl ||
    (manifest.sonicSignature?.audioAssetUrl &&
    !manifest.sonicSignature.audioAssetUrl.startsWith('idb-audio://')
      ? manifest.sonicSignature.audioAssetUrl
      : manifest.soundtrackUrl && !manifest.soundtrackUrl.startsWith('idb-audio://')
      ? manifest.soundtrackUrl
      : null);

  const handleShareTrackAudio = async () => {
    if (!effectiveAudioUrl) return;
    const trackTitle =
      manifest.sonicSignature?.audioTrackTitle || `${manifest.title} — Soundtrack`;
    const shareTarget = /^https?:\/\//i.test(effectiveAudioUrl)
      ? effectiveAudioUrl
      : typeof window !== 'undefined'
      ? window.location.href
      : effectiveAudioUrl;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: trackTitle, url: shareTarget });
        return;
      } catch {
        // Fall back to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareTarget);
    } catch {
      await downloadAudioAsset(effectiveAudioUrl, trackTitle);
    }
  };

  const handleDownloadTrackAudio = async () => {
    if (!effectiveAudioUrl) return;
    const trackTitle =
      manifest.sonicSignature?.audioTrackTitle || `${manifest.title}-soundtrack`;
    await downloadAudioAsset(effectiveAudioUrl, trackTitle);
  };

  const handleDownloadMonograph = () => {
    downloadA4MonographHtml(manifest, zine);
  };

  const handleSaveToPocket = async () => {
    if (isSavingPocket || !zine) return;
    setIsSavingPocket(true);
    try {
      await addToPocket(uid, 'zine_card', {
        zineId: zine.id,
        zineTitle: zine.title,
        imageUrl: zine.coverImageUrl || zine.content.coverMediaUrl || undefined,
        prompt: zine.content.oracular_mirror || zine.abstract || zine.title,
        tags: [zine.tone, 'Published Zine'],
      });
      setIsSavedToPocket(true);
    } catch (err) {
      console.warn('Could not save published zine to pocket:', err);
    } finally {
      setIsSavingPocket(false);
    }
  };

  if (isEmbedMode) {
    const embedPlates = resolveExportPlatesWithImages(manifest, zine);
    const boundedIdx = Math.min(activePlateIdx, Math.max(0, embedPlates.length - 1));
    const currentPlate = embedPlates[boundedIdx] || embedPlates[0];
    const isDarkEmbed = embedTheme === 'dark';
    const isVertical9x16 = embedAspect === '9:16';

    return (
      <div
        data-testid="published-zine-embed-view"
        className={`min-h-screen p-3 sm:p-5 flex items-center justify-center ${
          isDarkEmbed ? 'bg-[#121214] text-[#F5F5F7]' : 'bg-[#FAF8F5] text-[#141413]'
        }`}
      >
        {effectiveAudioUrl && (
          <audio
            ref={audioElRef}
            src={effectiveAudioUrl}
            onEnded={() => setIsPlayingTrack(false)}
            preload="none"
          />
        )}
        <div
          className={`w-full rounded-2xl border p-4 sm:p-5 space-y-4 shadow-xl ${
            isDarkEmbed
              ? 'bg-[#18181B] border-zinc-800 text-[#F5F5F7]'
              : 'bg-white border-[#D8D3CA] text-[#141413]'
          } ${isVertical9x16 ? 'max-w-[405px]' : embedAspect === '3:4' ? 'max-w-[540px]' : 'max-w-3xl'}`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-current/10 pb-2.5 font-mono text-[9.5px] uppercase tracking-[0.2em]">
            <span className="truncate opacity-75">MIMI::YOU // {toEditorialTitleCase(manifest.title)}</span>
            <span className="text-[#109E6C] font-bold shrink-0">
              PLATE {String(boundedIdx + 1).padStart(2, '0')} / {String(embedPlates.length).padStart(2, '0')}
            </span>
          </div>

          {currentPlate && (
            <div className="space-y-3">
              {currentPlate.imageUrl && (
                <div
                  className={`w-full overflow-hidden rounded-xl border border-current/15 bg-black/10 ${
                    isVertical9x16 ? 'aspect-[9/11]' : embedAspect === '3:4' ? 'aspect-[3/4]' : 'aspect-[16/10]'
                  }`}
                >
                  <img
                    src={currentPlate.imageUrl}
                    alt={currentPlate.headline}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold block">
                  {currentPlate.subhead || currentPlate.plateCode}
                </span>
                <h2 className="font-serif italic text-2xl sm:text-3xl leading-tight">
                  {toEditorialTitleCase(sanitizeEditorialCopy(currentPlate.headline))}
                </h2>
              </div>

              <p className="font-serif italic text-sm sm:text-base opacity-85 leading-relaxed border-l-2 border-[#109E6C] pl-3">
                “{normalizeEditorialSentenceCase(sanitizeEditorialCopy(currentPlate.bodyCopy))}”
              </p>
            </div>
          )}

          {/* Thumbnail Plate Strip with Images */}
          {embedPlates.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-1">
              {embedPlates.map((pl, idx) => (
                <button
                  key={pl.plateCode || idx}
                  type="button"
                  onClick={() => setActivePlateIdx(idx)}
                  aria-label={`Select Plate ${idx + 1}`}
                  className={`shrink-0 rounded-lg overflow-hidden border transition-all cursor-pointer flex items-center gap-1.5 pr-2 ${
                    idx === boundedIdx
                      ? 'border-[#109E6C] ring-1 ring-[#109E6C]'
                      : 'border-current/15 opacity-70 hover:opacity-100'
                  }`}
                >
                  {pl.imageUrl && (
                    <img
                      src={pl.imageUrl}
                      alt={pl.headline}
                      className="w-8 h-8 object-cover"
                    />
                  )}
                  <span className="font-mono text-[9px] uppercase px-1">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </button>
              ))}
            </div>
          )}

          <SonicColophonBar
            spec={manifest.sonicSignature}
            editionCode={manifest.provenanceCode}
            audioUrl={effectiveAudioUrl}
            isPlaying={isPlayingTrack}
            onTogglePlay={handleToggleTrackAudio}
            onShareAudio={effectiveAudioUrl ? () => void handleShareTrackAudio() : undefined}
            onDownloadAudio={effectiveAudioUrl ? () => void handleDownloadTrackAudio() : undefined}
            variant="embed"
          />

          {/* Public Aperture Source Disclosure (Embed View) */}
          {apertureReport && (
            <div
              data-testid="embed-public-aperture-footer"
              className="pt-2 border-t border-current/10 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] opacity-75 tabular-nums">
                <span>
                  Public Aperture · {apertureReport.publicPlatesCount} plates
                  {apertureReport.disclosedSourcesCount > 0
                    ? ` · ${apertureReport.disclosedSourcesCount} disclosed source${
                        apertureReport.disclosedSourcesCount === 1 ? '' : 's'
                      }`
                    : ''}
                </span>
                <span>Public projection only</span>
              </div>
              {apertureReport.disclosedSources.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-sans opacity-80">
                  {apertureReport.disclosedSources.slice(0, 4).map((src) =>
                    src.url ? (
                      <a
                        key={src.id}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline decoration-current/30 hover:decoration-current"
                      >
                        {src.title}
                      </a>
                    ) : (
                      <span key={src.id}>{src.title}</span>
                    )
                  )}
                </div>
              )}
            </div>
          )}

          <div className="pt-2.5 border-t border-current/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActivePlateIdx((p) => Math.max(0, p - 1))}
                disabled={boundedIdx === 0}
                className="p-1.5 rounded-lg border border-current/15 disabled:opacity-35 cursor-pointer"
                aria-label="Previous Plate"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => setActivePlateIdx((p) => Math.min(embedPlates.length - 1, p + 1))}
                disabled={boundedIdx >= embedPlates.length - 1}
                className="p-1.5 rounded-lg border border-current/15 disabled:opacity-35 cursor-pointer"
                aria-label="Next Plate"
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <a
              href={`${typeof window !== 'undefined' ? window.location.origin : 'https://www.mimi.you'}${confirmedReaderPath}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#109E6C] hover:underline flex items-center gap-1"
            >
              <span>OPEN FULL EDITION</span>
              <ExternalLink size={11} />
            </a>
          </div>
        </div>
      </div>
    );
  }

  const publicationStatus = resolveEditionPublicationStatus({
    rawZine,
    effectiveVisibility,
  });
  const activeEmblem = zine.content.editorialEmblem || null;
  const activeEmblemRecipe = activeEmblem?.recipeId
    ? getCuratedTreatmentRecipeById(activeEmblem.recipeId) || null
    : null;
  const isActiveEmblemCollected = Boolean(
    activeEmblem &&
      (savedCollectibleIds[activeEmblem.id] ||
        (activeEmblem.recipeId && savedCollectibleIds[activeEmblem.recipeId]))
  );
  const enclosedSummary = buildEnclosedInstrumentsSummary(zine, manifest.plates.length);
  const enclosureManifest = buildMonographEnclosureManifest(zine);
  const enclosureRecipes = enclosureManifest.treatmentRecipeIds
    .map((id) => getCuratedTreatmentRecipeById(id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));
  const isEnclosureInstrumentsAcquired = Boolean(
    savedCollectibleIds[`enclosure_acquired_${enclosureManifest.id}`] ||
      (enclosureRecipes.length > 0 &&
        enclosureRecipes.every((r) => Boolean(savedCollectibleIds[r.id])))
  );

  const handleCollectEmblemTreatment = async () => {
    if (!activeEmblem) return;
    if (activeEmblemRecipe) {
      await saveCompleteTreatmentRecipe(uid, activeEmblemRecipe);
    }
    setSavedCollectibleIds((prev) => ({
      ...prev,
      [activeEmblem.id]: true,
      ...(activeEmblem.recipeId ? { [activeEmblem.recipeId]: true } : {}),
    }));
  };

  const handleAcquireAllEnclosureInstruments = async () => {
    const recipesToSave = new Map<string, NonNullable<ReturnType<typeof getCuratedTreatmentRecipeById>>>();
    for (const r of enclosureRecipes) {
      recipesToSave.set(r.id, r);
    }
    for (const packId of enclosureManifest.treatmentPackIds || []) {
      for (const r of getCuratedTreatmentRecipesForPack(packId)) {
        recipesToSave.set(r.id, r);
      }
    }
    for (const recipe of recipesToSave.values()) {
      await saveCompleteTreatmentRecipe(uid, recipe);
    }
    try {
      const storedRaw = localStorage.getItem('mimi_acquired_enclosures_v1');
      const stored: Record<string, { urn: string; acquiredAt: string }> = storedRaw
        ? JSON.parse(storedRaw)
        : {};
      stored[enclosureManifest.id] = {
        urn: enclosureManifest.urn,
        acquiredAt: new Date().toISOString(),
      };
      localStorage.setItem('mimi_acquired_enclosures_v1', JSON.stringify(stored));
    } catch {
      // ignore storage quota
    }
    setSavedCollectibleIds((prev) => {
      const next: Record<string, boolean> = {
        ...prev,
        [`enclosure_acquired_${enclosureManifest.id}`]: true,
      };
      for (const recipeId of recipesToSave.keys()) {
        next[recipeId] = true;
      }
      if (activeEmblem) next[activeEmblem.id] = true;
      for (const obj of zine.content.embeddedCollectibleObjects || []) {
        next[obj.id] = true;
      }
      return next;
    });
  };

  const stageStudioEnclosureHandoff = (mode: 'reinterpret' | 'fork_edition') => {
    try {
      const handoff = buildEnclosureHandoffPayload({
        mode,
        zine,
        enclosure: enclosureManifest,
      });
      const resolvedPrompt = handoff.promptSeed.replace(
        /\{\{DOLL_TAG\}\}/g,
        zine.content.dollCastingPlate?.defaultDollPlaceholder || '*Mimi'
      );
      localStorage.setItem('mimi_pending_studio_prompt', resolvedPrompt);
      sessionStorage.setItem('mimi_pending_enclosure_handoff', JSON.stringify(handoff));
      if (mode === 'fork_edition') {
        stagePendingContinuumBridge(
          buildPendingContinuumBridgeFromZine(zine, {
            kind: 'bridged_fork',
            customPrompt: resolvedPrompt,
          })
        );
      }
      if (activeEmblem?.recipeId) {
        const recipeRef = createUniversalReference({
          sourceType: 'darkroom_treatment',
          sourceId: activeEmblem.recipeId,
          sourceVersion: activeEmblem.version || 1,
          displayLabel: activeEmblem.title,
          aliasToken: `@${activeEmblem.title.replace(/[^a-zA-Z0-9]+/g, '')}`,
          intent: 'styling',
          fidelity: 'interpretive',
          authorizedFields: ['directives', 'metadata'],
          publicationPermission: true,
        });
        sessionStorage.setItem(
          'mimi_pending_studio_concordance_refs',
          JSON.stringify([recipeRef])
        );
      }
    } catch {
      // storage unavailable; still navigate
    }
    if (onNavigateToChamber) {
      onNavigateToChamber('open_edit_plates');
    } else {
      onExitReader?.();
    }
  };

  const handleBridgeToContinuum = () => {
    const bridgePayload = buildPendingContinuumBridgeFromZine(zine, {
      kind: 'bridged_fork',
    });
    stagePendingContinuumBridge(bridgePayload);
    try {
      localStorage.setItem('mimi_pending_studio_prompt', bridgePayload.suggestedPrompt);
    } catch {}
    if (onNavigateToChamber) {
      onNavigateToChamber('open_edit_plates');
    } else {
      onExitReader?.();
    }
  };

  const handleReinterpretInStudio = () => {
    stageStudioEnclosureHandoff('reinterpret');
  };

  const handleForkEdition = () => {
    if (!enclosureManifest.permissions.forkable) return;
    stageStudioEnclosureHandoff('fork_edition');
  };

  const handleJumpToCasting = () => {
    if (viewStyle !== 'monograph') {
      setViewStyle('monograph');
    }
    window.setTimeout(() => {
      const el = document.getElementById('doll-passport-casting-plate');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  const handleJumpToEnclosure = () => {
    if (viewStyle !== 'monograph') {
      setViewStyle('monograph');
    }
    window.setTimeout(() => {
      const el = document.getElementById('monograph-enclosure-manifest');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  const handleOpenNativeSemioticInstrument = (inst: NativeSemioticInstrumentRef) => {
    if (
      inst.chamber === 'darkroom' &&
      activeEmblem &&
      (inst.recipeId === activeEmblem.recipeId || inst.targetId === activeEmblem.recipeId)
    ) {
      setIsTreatmentDossierOpen(true);
      return;
    }
    if (onNavigateToChamber) {
      const actionMap: Record<NativeSemioticInstrumentRef['chamber'], StudioFieldGuideActionKind> = {
        darkroom: 'open_darkroom',
        foundry: 'open_foundry',
        doll_passport: 'open_doll_passport',
        wardrobe: 'open_edit_plates',
        studio: 'open_edit_plates',
      };
      onNavigateToChamber(actionMap[inst.chamber]);
    } else {
      onExitReader?.();
    }
  };

  const handleSaveReaderHighlight = async (quoteText: string, cardImageUrl?: string) => {
    const cleanQuote = quoteText.trim();
    if (!cleanQuote) return;
    try {
      await addToPocket(uid, 'script', {
        zineId: zine.id,
        zineTitle: sanitizeEditorialCopy(zine.title),
        scriptHeadline: `${sanitizeEditorialCopy(zine.title)} · Pull-Quote`,
        scriptBody: `“${cleanQuote}”`,
        prompt: cleanQuote,
        imageUrl: cardImageUrl || customCoverUrl || manifest.coverMediaUrl,
        tags: ['pull-quote', zine.tone || 'editorial'],
      });
      setReaderHighlightNotice('Saved highlighted quote to Pocket.');
      window.setTimeout(() => setReaderHighlightNotice(null), 2600);
    } catch (err) {
      console.warn('Failed to save reader highlight to Pocket:', err);
    }
  };

  const handleSaveReaderFootnote = async (fn: EditorialFootnote) => {
    try {
      await addToPocket(uid, 'script', {
        zineId: zine.id,
        zineTitle: `${sanitizeEditorialCopy(zine.title)} · Note ${String(fn.index).padStart(2, '0')} (${fn.category})`,
        scriptHeadline: `${fn.title} (${fn.category})`,
        scriptBody: fn.url ? `${fn.body}\n\nSource: ${fn.url}` : fn.body,
        tags: ['margin-note', fn.category.toLowerCase()],
      });
      setReaderHighlightNotice(`Saved note "${fn.title}" to Pocket.`);
      window.setTimeout(() => setReaderHighlightNotice(null), 2600);
    } catch (err) {
      console.warn('Failed to save reader footnote to Pocket:', err);
    }
  };

  const handleSaveReaderHighlightToScry = async (quoteText: string) => {
    const cleanQuote = quoteText.trim();
    if (!cleanQuote) return;
    try {
      const { alreadySaved } = saveHighlightToScry({
        uid,
        excerpt: cleanQuote,
        zineId: zine.id,
        zineTitle: sanitizeEditorialCopy(zine.title),
      });
      setReaderHighlightNotice(
        alreadySaved
          ? 'Highlighted excerpt already tracked in Scry.'
          : 'Saved highlighted excerpt to Scry.'
      );
      window.setTimeout(() => setReaderHighlightNotice(null), 2600);
    } catch (err) {
      console.warn('Failed to save reader highlight to Scry:', err);
    }
  };

  const handleSaveReaderFootnoteToScry = async (fn: EditorialFootnote) => {
    try {
      const { alreadySaved } = saveLinkedDefinitionToScry({
        uid,
        footnote: fn,
        zineId: zine.id,
        zineTitle: sanitizeEditorialCopy(zine.title),
      });
      setReaderHighlightNotice(
        alreadySaved
          ? `"${fn.title}" is already tracked in Scry.`
          : `Saved linked definition "${fn.title}" to Scry.`
      );
      window.setTimeout(() => setReaderHighlightNotice(null), 2600);
    } catch (err) {
      console.warn('Failed to save reader footnote to Scry:', err);
    }
  };

  const handleSaveReaderHighlightToIdiolect = async (quoteText: string) => {
    const cleanQuote = quoteText.trim();
    if (!cleanQuote) return;
    if (isGhostVisitor) {
      setReaderHighlightNotice('Sign in to save standout lines to your Idiolect.');
      setIsReaderAuthModalOpen(true);
      window.setTimeout(() => setReaderHighlightNotice(null), 2600);
      return;
    }
    try {
      const currentSig = getLocalLinguisticSignature(uid);
      const { updated, added } = appendStandoutLineToSignature(currentSig, {
        text: cleanQuote,
        zineId: zine.id,
        zineTitle: sanitizeEditorialCopy(zine.title),
        uid,
      });
      if (added) {
        await saveCompleteIdiolect(uid, updated);
      }
      setReaderHighlightNotice(
        added
          ? 'Saved standout line to Account Dossier Idiolect.'
          : 'This line is already saved in your Idiolect.'
      );
      window.setTimeout(() => setReaderHighlightNotice(null), 2600);
    } catch (err) {
      console.warn('Failed to save reader highlight to Idiolect:', err);
    }
  };

  const hasLivingMotionCover = Boolean(
    zine.mediaBindings?.livingCoverEnabled &&
      isMotionVideoUrl(zine.mediaBindings?.trailerOrAudioUrl)
  );

  return (
    <div ref={readerContainerRef} className="min-h-screen bg-white text-[#0A0A0A] pb-28">
      <FloatingSelectionPin
        containerRef={readerContainerRef}
        onSaveToIdiolect={(quote) => handleSaveReaderHighlightToIdiolect(quote)}
        onSaveToScry={(quote) => handleSaveReaderHighlightToScry(quote)}
        onCreateQuoteCard={(quote) => setQuoteCardDraft(quote)}
        onSaveToPocket={(quote) => handleSaveReaderHighlight(quote)}
      />
      {readerHighlightNotice && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-[220] px-4 py-2.5 rounded-xl bg-[#0A0A0A] text-white font-mono text-[10px] uppercase tracking-[0.14em] shadow-lg border border-white/15"
        >
          {readerHighlightNotice}
        </div>
      )}
      <SonicDecouplingPlayer isActive={true} />
      {effectiveAudioUrl && (
        <audio
          ref={audioElRef}
          src={effectiveAudioUrl}
          onEnded={() => setIsPlayingTrack(false)}
          preload="none"
        />
      )}

      {/* Stark-White Sticky Header (Mobile-Native 1-Row Bar + Toggleable Drawer; Desktop Full Toolbar) */}
      <header
        data-testid="reader-top-bar"
        data-title-bar-layout={titleBarLayout}
        className={`zine-title-bar no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-neutral-200 px-4 sm:px-6 lg:px-8 transition-all duration-150 ${
          titleBarLayout === 'compact'
            ? 'sm:py-1.5'
            : titleBarLayout === 'expanded'
            ? 'sm:py-3'
            : 'sm:py-2.5'
        }`}
      >
        {/* Reading Progress Bar */}
        <div className="absolute top-0 left-0 w-full h-[2px] bg-neutral-200/70">
          <div
            className="h-full bg-[#0A0A0A] transition-all duration-150"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>

        {/* Mobile-First Single-Row Portfolio Top Bar (< 640px, 52px height) */}
        <div className="sm:hidden h-[52px] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenInZineReader ? handleOpenInZineReadView : onExitReader}
            aria-label="Open Mimi"
            className="min-h-[44px] flex items-center gap-2 pr-2 cursor-pointer"
          >
            <MimiWordmark height={17} variant="ink" className="shrink-0" />
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="reader-mobile-summary-toggle"
              aria-expanded={isExecutiveSummaryOpen}
              aria-controls="reader-executive-summary-drawer"
              onClick={() => {
                triggerEditorialHaptic('ui_detent', {
                  enabled: editionPresentationTokens.hapticsEnabled,
                });
                setIsMobileControlsOpen(false);
                setIsExecutiveSummaryOpen((prev) => !prev);
              }}
              className={`min-h-[38px] px-2.5 rounded-lg border font-mono text-[10px] uppercase tracking-[0.14em] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                isExecutiveSummaryOpen
                  ? 'border-[#5C3A52] bg-[#5C3A52] text-white'
                  : 'border-neutral-300 bg-white text-[#0A0A0A] active:bg-neutral-100'
              }`}
            >
              <FileText size={12} />
              <span>Summary</span>
            </button>

            <button
              type="button"
              data-testid="reader-mobile-controls-toggle"
              aria-expanded={isMobileControlsOpen}
              aria-controls="reader-mobile-controls-drawer"
              onClick={() => {
                triggerEditorialHaptic('ui_detent', {
                  enabled: editionPresentationTokens.hapticsEnabled,
                });
                setIsExecutiveSummaryOpen(false);
                setIsMobileControlsOpen((prev) => !prev);
              }}
              className={`min-h-[38px] px-2.5 rounded-lg border font-mono text-[10px] uppercase tracking-[0.14em] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                isMobileControlsOpen
                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                  : 'border-neutral-300 bg-white text-[#0A0A0A] active:bg-neutral-100'
              }`}
            >
              {isMobileControlsOpen ? <X size={12} /> : <Sliders size={12} />}
              <span>Controls</span>
            </button>

            {isGhostVisitor ? (
              <button
                type="button"
                data-testid="reader-header-signin-btn"
                onClick={() => setIsReaderAuthModalOpen(true)}
                className="min-h-[38px] px-3 rounded-sm bg-[#0A0A0A] hover:bg-neutral-800 text-white font-mono text-[10px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn size={11} />
                <span>Sign In</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="reader-mobile-open-app-btn"
                onClick={onOpenInZineReader ? handleOpenInZineReadView : onExitReader}
                className="min-h-[38px] px-3 rounded-sm bg-[#0A0A0A] hover:bg-neutral-800 text-white font-mono text-[10px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles size={11} />
                <span>Open App</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Expandable Controls Drawer */}
        {isMobileControlsOpen && (
          <div
            id="reader-mobile-controls-drawer"
            data-testid="reader-mobile-controls-drawer"
            className="sm:hidden border-t border-neutral-200 bg-white py-3.5 space-y-3.5 max-h-[75svh] overflow-y-auto"
          >
            {/* Primary Sign-In or App Handoff */}
            {isGhostVisitor ? (
              <div className="space-y-2 pb-1 border-b border-neutral-100">
                <button
                  type="button"
                  data-testid="reader-mobile-drawer-signin"
                  onClick={() => {
                    setIsMobileControlsOpen(false);
                    setIsReaderAuthModalOpen(true);
                  }}
                  className="w-full min-h-[44px] px-4 rounded-sm bg-[#0A0A0A] text-white font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn size={13} />
                  <span>Sign In · Save &amp; Press on Mimi</span>
                </button>
                <p className="font-sans text-[11px] text-neutral-500 text-center">
                  Save monographs to Pocket, collect standout lines into Idiolect, or compose your own.
                </p>
              </div>
            ) : onOpenInZineReader ? (
              <button
                type="button"
                data-testid="reader-mobile-drawer-open-app"
                onClick={() => {
                  setIsMobileControlsOpen(false);
                  handleOpenInZineReadView();
                }}
                className="w-full min-h-[44px] px-4 rounded-sm bg-[#0A0A0A] text-white font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles size={13} />
                <span>Open in Mimi App</span>
              </button>
            ) : null}

            {/* Reading Format Switcher */}
            <div className="space-y-1.5">
              <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-500">
                Reading Format
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setViewStyle('monograph');
                    setIsMobileControlsOpen(false);
                  }}
                  className={`min-h-[42px] px-2.5 rounded-lg border font-mono text-[10px] uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                    viewStyle === 'monograph'
                      ? 'bg-[#0A0A0A] text-white border-[#0A0A0A] font-semibold'
                      : 'bg-white text-neutral-700 border-neutral-200'
                  }`}
                >
                  Scroll
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewStyle('spread');
                    setIsMobileControlsOpen(false);
                  }}
                  className={`min-h-[42px] px-2.5 rounded-lg border font-mono text-[10px] uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                    viewStyle === 'spread'
                      ? 'bg-[#0A0A0A] text-white border-[#0A0A0A] font-semibold'
                      : 'bg-white text-neutral-700 border-neutral-200'
                  }`}
                >
                  Spread
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewStyle('lightbox');
                    setIsMobileControlsOpen(false);
                  }}
                  className={`min-h-[42px] px-2.5 rounded-lg border font-mono text-[10px] uppercase tracking-[0.12em] tabular-nums cursor-pointer transition-colors ${
                    viewStyle === 'lightbox'
                      ? 'bg-[#0A0A0A] text-white border-[#0A0A0A] font-semibold'
                      : 'bg-white text-neutral-700 border-neutral-200'
                  }`}
                >
                  Plates ({manifest.plates.length})
                </button>
              </div>
            </div>

            {/* Archival Grammar & Type Calibration */}
            <div className="space-y-1.5">
              <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-500">
                Typography &amp; Layout
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ORDERED_ARCHIVAL_GRAMMARS.map((grammar) => {
                  const isSelected =
                    activeGrammarOverride === grammar.id && !readerPresentationOverride;
                  return (
                    <button
                      key={grammar.id}
                      type="button"
                      onClick={() => {
                        triggerEditorialHaptic('preset_select', {
                          enabled: editionPresentationTokens.hapticsEnabled,
                        });
                        setReaderPresentationOverride(null);
                        setActiveGrammarOverride((prev) =>
                          prev === grammar.id ? null : grammar.id
                        );
                      }}
                      className={`min-h-[38px] px-3 rounded-lg border font-mono text-[10px] uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#0A0A0A] text-white border-[#0A0A0A] font-semibold'
                          : 'bg-white text-neutral-700 border-neutral-200'
                      }`}
                    >
                      {grammar.name}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setIsTypographyPanelOpen((prev) => !prev);
                    setIsMobileControlsOpen(false);
                  }}
                  className={`min-h-[38px] px-3 rounded-lg border font-mono text-[10px] uppercase tracking-[0.12em] flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isTypographyPanelOpen
                      ? 'bg-[#0A0A0A] text-white border-[#0A0A0A] font-semibold'
                      : 'bg-white text-neutral-700 border-neutral-200'
                  }`}
                >
                  <Type size={12} />
                  <span>Type &amp; Margins</span>
                </button>
              </div>
            </div>

            {/* Reader Utilities Grid */}
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-neutral-200">
              <button
                type="button"
                onClick={handleSaveToPocket}
                disabled={isSavingPocket}
                className={`min-h-[44px] px-3 rounded-xl border font-mono text-[10px] uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 cursor-pointer ${
                  isSavedToPocket
                    ? 'border-[#0D7A53] bg-[#0D7A53] text-white font-semibold'
                    : 'border-neutral-200 bg-white text-[#0A0A0A]'
                }`}
              >
                {isSavedToPocket ? <Check size={13} /> : <Bookmark size={13} />}
                <span>{isSavedToPocket ? 'Saved' : 'Save Pocket'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleCopyReaderLink();
                }}
                className="min-h-[44px] px-3 rounded-xl border border-neutral-200 bg-white text-[#0A0A0A] font-mono text-[10px] uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedUrl ? <Check size={13} className="text-[#0D7A53]" /> : <Share2 size={13} />}
                <span>{copiedUrl ? 'Link Copied' : 'Share Link'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMobileControlsOpen(false);
                  setIsReadAloudOpen((prev) => !prev);
                }}
                className="min-h-[44px] px-3 rounded-xl border border-neutral-200 bg-white text-[#0A0A0A] font-mono text-[10px] uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookAudio size={13} className="text-[#0D7A53]" />
                <span>{isReadAloudOpen ? 'Close Audio' : 'Read Aloud'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMobileControlsOpen(false);
                  openTranslationModal('app');
                }}
                className="min-h-[44px] px-3 rounded-xl border border-neutral-200 bg-white text-[#0A0A0A] font-mono text-[10px] uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Globe size={13} />
                <span>Translate ({targetLanguage.toUpperCase()})</span>
              </button>

              {(publication?.allowDownload ?? true) && (
                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={async () => {
                    setIsMobileControlsOpen(false);
                    setIsExportingPdf(true);
                    try {
                      const outcome = await exportZineAsPrintReadyPdf({ manifest, zine });
                      if (!outcome.ok) {
                        triggerA4PdfPrint(manifest, zine);
                      }
                    } finally {
                      setIsExportingPdf(false);
                    }
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-neutral-200 bg-white text-[#0A0A0A] font-mono text-[10px] uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isExportingPdf ? (
                    <Loader2 size={13} className="animate-spin text-[#0D7A53]" />
                  ) : (
                    <Printer size={13} />
                  )}
                  <span>Print PDF</span>
                </button>
              )}

              {(onOpenFieldGuide || onExitReader) && (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileControlsOpen(false);
                    if (onOpenFieldGuide) {
                      onOpenFieldGuide();
                    } else if (onExitReader) {
                      onExitReader();
                    }
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-neutral-200 bg-white text-[#0A0A0A] font-mono text-[10px] uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Compass size={13} className="text-[#0D7A53]" />
                  <span>{onOpenFieldGuide ? 'Proscenium' : 'Studio'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Desktop & Tablet Full Reader Toolbar (>= 640px) */}
        <div
          className={`hidden sm:flex ${
            titleBarLayout === 'expanded' ? 'max-w-[1480px]' : 'max-w-[1400px]'
          } mx-auto ${
            titleBarLayout === 'compact'
              ? 'flex-row flex-wrap xl:flex-nowrap items-center justify-between gap-2'
              : 'flex-row flex-wrap xl:flex-nowrap items-center justify-between gap-2.5'
          }`}
        >
          {/* Left Identity & Navigation */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {onOpenFieldGuide && (
              <button
                type="button"
                onClick={() => onOpenFieldGuide()}
                aria-label="Field Guide"
                className="px-2 sm:px-2.5 py-1.5 border border-neutral-200 bg-white hover:border-[#0A0A0A] text-[#0A0A0A] font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Compass size={12} className="text-[#0D7A53]" />
                <span className="hidden sm:inline">Field Guide</span>
              </button>
            )}
            {onExitReader && (
              <button
                type="button"
                onClick={onExitReader}
                aria-label="Studio"
                className="px-2 sm:px-2.5 py-1.5 border border-[#D8D3CA] bg-white hover:border-[#141413] font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft size={12} />
                <span className="hidden sm:inline">Studio</span>
              </button>
            )}
            <MimiWordmark height={20} variant="ink" className="shrink-0 hidden md:block ml-0.5" />
            <div className="min-w-0 pl-0.5 sm:pl-1">
              {titleBarLayout !== 'compact' && (
                <span
                  data-testid="reader-header-status"
                  className="font-mono text-[8.5px] sm:text-[9px] uppercase tracking-[0.2em] text-[#0D7A53] font-semibold block truncate"
                >
                  {publicationStatus.headerLabel}
                </span>
              )}
              <span
                data-testid="reader-title-bar-heading"
                data-text-align={activeTitleTextAlign}
                data-title-color={activeTitleColor}
                data-text-shadow={activeTitleTextShadow ? 'active' : 'none'}
                data-line-height={activeTitleLineHeight.toFixed(2)}
                style={{
                  fontFamily: editionPresentationTokens.fonts.heading,
                  fontWeight: activeTitleFontWeight,
                  textTransform: activeTitleTextTransform,
                  letterSpacing: activeTitleTrackingEm,
                  lineHeight: activeTitleLineHeight,
                  textAlign: activeTitleTextAlign,
                  ...(activeTitleColor ? { color: activeTitleColor } : {}),
                  ...(activeTitleTextShadow ? { textShadow: activeTitleTextShadow } : {}),
                }}
                className={`${editionPresentationTokens.fonts.headingClass} ${
                  titleBarLayout === 'expanded' ? 'text-base sm:text-lg' : 'text-sm sm:text-base'
                } ${activeTitleColor ? '' : 'text-[#141413]'} block truncate`}
              >
                {toEditorialTitleCase(zine.title)}
              </span>
            </div>
          </div>

          {/* Right Four Functional Toolbar Groups */}
          <div className="flex items-center justify-between sm:justify-end flex-wrap gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0">
            {/* Compact Mode Essential Quick Typography Controls */}
            {titleBarLayout === 'compact' && (
              <div
                data-testid="reader-title-bar-compact-controls"
                className="flex items-center flex-wrap gap-1.5 shrink-0"
              >
                <ZineFontPairingSelector
                  value={activeFontPairing}
                  presentation={editionPresentationTokens.presentation}
                  onChange={handleQuickFontPairingChange}
                  onApplyCustomPreset={handleQuickCustomPresetApply}
                  variant="paper"
                  align="right"
                  hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                />
                <ZineFontStyleSelector
                  value={activeFontStyle}
                  onChange={handleQuickFontStyleChange}
                  variant="paper"
                  align="right"
                  hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                />
                <ZineTitleColorPicker
                  value={activeTitleColor}
                  onChange={handleQuickTitleColorChange}
                  variant="paper"
                  align="right"
                  hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                />
              </div>
            )}

            {/* Quick Title Bar Layout Preset Buttons (Compact / Stacked / Expanded) */}
            <ZineTitleBarLayoutSwitcher
              value={titleBarLayout}
              onChange={handleTitleBarLayoutChange}
              variant="paper"
              hapticsEnabled={editionPresentationTokens.hapticsEnabled}
            />
            {/* Group 1: Read Mode */}
            <div
              role="group"
              aria-label="Read mode"
              data-testid="toolbar-group-read"
              className="flex items-center border border-[#D8D3CA] bg-white divide-x divide-[#D8D3CA] shrink-0"
            >
              {manifest.coverComposite && (
                <button
                  type="button"
                  onClick={() => setViewStyle('composite')}
                  className={`hidden sm:inline-flex px-2 py-1.5 font-mono text-[9px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                    viewStyle === 'composite'
                      ? 'bg-[#141413] text-white font-semibold'
                      : 'text-[#6E6A63] hover:text-[#141413]'
                  }`}
                >
                  Cover
                </button>
              )}
              <button
                type="button"
                data-testid="reader-mode-scroll"
                onClick={() => setViewStyle('monograph')}
                className={`px-2 py-1 sm:py-1.5 font-mono text-[9px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                  viewStyle === 'monograph'
                    ? 'bg-[#141413] text-white font-semibold'
                    : 'text-[#6E6A63] hover:text-[#141413]'
                }`}
              >
                Scroll
              </button>
              <button
                type="button"
                data-testid="reader-mode-spread"
                onClick={() => setViewStyle('spread')}
                className={`px-2 py-1 sm:py-1.5 font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  viewStyle === 'spread'
                    ? 'bg-[#141413] text-white font-semibold'
                    : 'text-[#6E6A63] hover:text-[#141413]'
                }`}
              >
                <BookOpen size={11} className="hidden sm:inline" />
                <span>Spread</span>
              </button>
              <button
                type="button"
                data-testid="reader-mode-lightbox"
                onClick={() => setViewStyle('lightbox')}
                className={`px-2 py-1 sm:py-1.5 font-mono text-[9px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  viewStyle === 'lightbox'
                    ? 'bg-[#141413] text-white font-semibold'
                    : 'text-[#6E6A63] hover:text-[#141413]'
                }`}
              >
                <span className="hidden sm:inline">Lightbox</span>
                <span className="sm:hidden">Plates</span> ({manifest.plates.length})
              </button>
            </div>

            {onOpenInZineReader && (
              <button
                type="button"
                data-testid="reader-open-zine-view-btn"
                onClick={handleOpenInZineReadView}
                title="Open in full interactive Zine Read View"
                className="px-2.5 py-1 sm:py-1.5 border border-[#0D7A53]/50 bg-[#E6F7F0] hover:bg-[#0D7A53] text-[#0D7A53] hover:text-white font-mono text-[9px] uppercase tracking-wider font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles size={11} />
                <span>Zine View</span>
              </button>
            )}

            {/* Group 2: Presentation Grammar + Live Optical Scale & Margins */}
            <div className="hidden sm:flex items-center gap-1.5">
              <div
                role="group"
                aria-label="Presentation grammar"
                data-testid="reader-grammar-switcher"
                className="flex items-center border border-[#D8D3CA] bg-white divide-x divide-[#D8D3CA]"
              >
                {ORDERED_ARCHIVAL_GRAMMARS.map((grammar) => {
                  const isSelected = activeGrammarOverride === grammar.id && !readerPresentationOverride;
                  return (
                    <button
                      key={grammar.id}
                      type="button"
                      data-testid={`reader-grammar-${grammar.id}`}
                      onClick={() => {
                        triggerEditorialHaptic('preset_select', {
                          enabled: editionPresentationTokens.hapticsEnabled,
                        });
                        setReaderPresentationOverride(null);
                        setActiveGrammarOverride((prev) => (prev === grammar.id ? null : grammar.id));
                      }}
                      title={`Apply ${grammar.name} grammar (${grammar.eraLabel}) without altering approved text or semantic identity`}
                      className={`px-2 py-1.5 font-mono text-[9px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-[#141413] text-white font-semibold'
                          : 'text-[#6E6A63] hover:text-[#141413]'
                      }`}
                    >
                      {grammar.name}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="reader-typography-margins-btn"
                aria-expanded={isTypographyPanelOpen}
                onClick={() => {
                  triggerEditorialHaptic('ui_detent', {
                    enabled: editionPresentationTokens.hapticsEnabled,
                  });
                  setIsTypographyPanelOpen((prev) => !prev);
                }}
                title="Adjust optical typography scaling, custom plate margins, reading measure, and page haptics"
                className={`px-2 py-1.5 border font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  isTypographyPanelOpen
                    ? 'border-[#141413] bg-[#141413] text-white font-semibold'
                    : 'border-[#D8D3CA] bg-white text-[#141413] hover:border-[#141413]'
                }`}
              >
                <Type size={11} className={isTypographyPanelOpen ? 'text-emerald-300' : 'text-[#0D7A53]'} />
                <span>Type &amp; Margins</span>
              </button>
            </div>

            {/* Group 3 + Group 4 Container (stays aligned cleanly on mobile & desktop) */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Group 3: Collect & Participate */}
              <div
                role="group"
                aria-label="Collect and participate"
                data-testid="toolbar-group-collect"
                className="flex items-center gap-1.5"
              >
                <button
                  type="button"
                  data-testid="reader-header-summary-toggle"
                  aria-expanded={isExecutiveSummaryOpen}
                  aria-controls="reader-executive-summary-drawer"
                  onClick={() => {
                    triggerEditorialHaptic('ui_detent', {
                      enabled: editionPresentationTokens.hapticsEnabled,
                    });
                    setIsExecutiveSummaryOpen((prev) => !prev);
                  }}
                  title="Expand quick executive summary of this zine construct"
                  className={`px-2.5 py-1 sm:py-1.5 rounded-lg border font-mono text-[9px] font-semibold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                    isExecutiveSummaryOpen
                      ? 'border-[#5C3A52] bg-[#5C3A52] text-white'
                      : 'border-[#D8D3CA] bg-white text-[#141413] hover:border-[#5C3A52] hover:text-[#5C3A52]'
                  }`}
                >
                  <FileText size={11} />
                  <span>Summary</span>
                  <ChevronDown
                    size={10}
                    className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isExecutiveSummaryOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <button
                  type="button"
                  data-testid="reader-bridge-continuum-btn"
                  onClick={handleBridgeToContinuum}
                  title="Add this edition to your Studio Continuum to fork or continue it as a bridged version"
                  className="px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-lg border border-[#6E2C5D]/40 bg-[#FAF6F9] text-[#4B1D3F] hover:bg-[#4B1D3F] hover:text-white font-mono text-[9px] font-semibold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <GitBranch size={11} />
                  <span>Bridge / Fork</span>
                </button>

                <button
                  type="button"
                  data-testid="reader-save-pocket"
                  onClick={handleSaveToPocket}
                  disabled={isSavingPocket}
                  aria-pressed={isSavedToPocket}
                  className={`px-2 sm:px-2.5 py-1 sm:py-1.5 border font-mono text-[9px] font-semibold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                    isSavedToPocket
                      ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                      : 'border-[#0D7A53] bg-[#E6F7F0] text-[#0D7A53] hover:bg-[#0D7A53] hover:text-white'
                  }`}
                  title="Save this edition directly to your Pocket"
                >
                  {isSavedToPocket ? <Check size={11} /> : <Bookmark size={11} />}
                  <span>{isSavedToPocket ? 'Saved' : 'Pocket'}</span>
                </button>

                {activeEmblem && (
                  <button
                    type="button"
                    data-testid="toolbar-instruments-btn"
                    onClick={() => setIsTreatmentDossierOpen(true)}
                    className="hidden md:flex px-2 py-1.5 border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] font-mono text-[9px] uppercase tracking-wider items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    title="Inspect enclosed Darkroom treatment and instruments"
                  >
                    <Sliders size={11} className="text-[#0D7A53]" />
                    <span>Instruments</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="toolbar-reinterpret-btn"
                  onClick={handleReinterpretInStudio}
                  className="hidden lg:flex px-2.5 py-1.5 bg-[#141413] hover:bg-black text-white font-mono text-[9px] font-semibold uppercase tracking-wider items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  title="Open a private Studio draft conditioned by this edition"
                >
                  <Sparkles size={11} />
                  <span>Reinterpret</span>
                </button>
              </div>

              {/* Group 4: Export & Utilities Dropdown */}
              <div ref={exportMenuRef} className="relative" data-testid="toolbar-group-export">
                <button
                  type="button"
                  data-testid="toolbar-export-menu-btn"
                  aria-expanded={isExportMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => setIsExportMenuOpen((prev) => !prev)}
                  className="px-2 sm:px-2.5 py-1 sm:py-1.5 border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download size={11} />
                  <span>Export</span>
                  <ChevronDown size={10} />
                </button>

              {isExportMenuOpen && (
                <div
                  role="menu"
                  data-testid="toolbar-export-menu"
                  className="absolute right-0 mt-1.5 w-60 bg-white border border-[#D8D3CA] shadow-md z-50 py-1.5 text-left"
                >
                  {(publication?.allowDownload ?? true) && (
                    <>
                      <div className="px-3.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-[#6E6A63]">
                        Archival Export
                      </div>
                      <button
                        type="button"
                        role="menuitem"
                        data-testid="reader-zip-bundle-btn"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          triggerEditorialHaptic('ui_detent', {
                            enabled: editionPresentationTokens.hapticsEnabled,
                          });
                          setShowZipBundleModal(true);
                        }}
                        className="w-full px-3.5 py-2 hover:bg-[#E6F7F0] text-[#0D7A53] font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <FolderArchive size={12} className="text-[#0D7A53]" />
                          <span>ZIP Bundle + Brand Kit</span>
                        </span>
                        <span className="text-[#0D7A53]">.ZIP</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        data-testid="reader-a4-pdf-btn"
                        disabled={isExportingPdf}
                        onClick={async () => {
                          setIsExportMenuOpen(false);
                          setIsExportingPdf(true);
                          try {
                            const outcome = await exportZineAsPrintReadyPdf({ manifest, zine });
                            if (!outcome.ok) {
                              triggerA4PdfPrint(manifest, zine);
                            }
                          } finally {
                            setIsExportingPdf(false);
                          }
                        }}
                        className="w-full px-3.5 py-2 hover:bg-[#FAF8F5] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <span className="flex items-center gap-2">
                          {isExportingPdf ? (
                            <Loader2 size={12} className="animate-spin text-[#0D7A53]" />
                          ) : (
                            <Printer size={12} className="text-[#0D7A53]" />
                          )}
                          <span>Print-Ready PDF</span>
                        </span>
                        <span className="text-[#6E6A63]">A4</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        data-testid="reader-qr-code-btn"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          triggerEditorialHaptic('ui_detent', {
                            enabled: editionPresentationTokens.hapticsEnabled,
                          });
                          setShowQrModal(true);
                        }}
                        className="w-full px-3.5 py-2 hover:bg-[#FAF8F5] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <QrCode size={12} className="text-[#0D7A53]" />
                          <span>Printable QR Code</span>
                        </span>
                        <span className="text-[#6E6A63]">Print</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        data-testid="reader-plate-png-btn"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          void exportSinglePlatePng({
                            manifest,
                            zine,
                            plateIndex: activePlateIdx,
                            format: 'plate-a4',
                            preferSheet: true,
                          });
                        }}
                        className="w-full px-3.5 py-2 hover:bg-[#FAF8F5] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                      >
                        <ImageIcon size={12} className="text-[#6E6A63]" />
                        <span>Active Plate PNG</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        data-testid="reader-share-9x16-btn"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          openSocialShareCard9x16(buildZineSocialShareSpec(zine, manifest));
                        }}
                        className="w-full px-3.5 py-2 hover:bg-[#FAF8F5] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                      >
                        <Smartphone size={12} className="text-[#0D7A53]" />
                        <span>Story Card (9:16)</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        data-testid="reader-9x16-png-btn"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          void exportSinglePlatePng({
                            manifest,
                            zine,
                            plateIndex: activePlateIdx,
                            format: '9:16',
                            preferSheet: true,
                          });
                        }}
                        className="w-full px-3.5 py-2 hover:bg-[#FAF8F5] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                      >
                        <Smartphone size={12} className="text-[#6E6A63]" />
                        <span>Plate Story PNG</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          handleDownloadMonograph();
                        }}
                        className="w-full px-3.5 py-2 hover:bg-[#FAF8F5] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                      >
                        <Download size={12} className="text-[#6E6A63]" />
                        <span>Download A4 Sheet</span>
                      </button>

                      <div className="my-1.5 border-t border-[#E5E0D8]" />
                    </>
                  )}

                  <div className="px-3.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-[#6E6A63]">
                    Share &amp; Reading Tools
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      handleCopyReaderLink();
                      setIsExportMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 hover:bg-[#FAF8F5] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                  >
                    {copiedUrl ? (
                      <Check size={12} className="text-[#109E6C]" />
                    ) : (
                      <Share2 size={12} className="text-[#6E6A63]" />
                    )}
                    <span>{copiedUrl ? 'Link Copied' : 'Copy Edition Link'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsExportMenuOpen(false);
                      setShowEmbedModal(true);
                    }}
                    className="w-full px-3.5 py-2 hover:bg-[#FAF8F5] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                  >
                    <Code2 size={12} className="text-[#6E6A63]" />
                    <span>Embed Code</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    data-testid="published-read-aloud-btn"
                    onClick={() => {
                      setIsExportMenuOpen(false);
                      setIsReadAloudOpen((prev) => !prev);
                    }}
                    className="w-full px-3.5 py-2 hover:bg-[#FAF8F5] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                  >
                    <BookAudio size={12} className="text-[#0D7A53]" />
                    <span>{isReadAloudOpen ? 'Close Read Aloud' : 'Read Aloud'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    data-testid="published-live-translate-btn"
                    data-no-translate="true"
                    onClick={() => {
                      setIsExportMenuOpen(false);
                      openTranslationModal('app');
                    }}
                    className="w-full px-3.5 py-2 hover:bg-[#FAF8F5] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      {isTranslating ? (
                        <Loader2 size={12} className="animate-spin text-[#0D7A53]" />
                      ) : (
                        <Globe size={12} className="text-[#6E6A63]" />
                      )}
                      <span>Translate Edition</span>
                    </span>
                    <span className="text-[#0D7A53] font-semibold">
                      {targetLanguage.toUpperCase()}
                    </span>
                  </button>

                  {effectiveAudioUrl && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        handleToggleTrackAudio();
                        setIsExportMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 hover:bg-[#FAF8F5] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                    >
                      {isPlayingTrack ? (
                        <Volume2 size={12} className="text-[#109E6C]" />
                      ) : (
                        <VolumeX size={12} className="text-[#6E6A63]" />
                      )}
                      <span>{isPlayingTrack ? 'Pause Score' : 'Play Audio Score'}</span>
                    </button>
                  )}
                </div>
              )}
              </div>
              {isGhostVisitor && (
                <button
                  type="button"
                  data-testid="reader-desktop-signin-btn"
                  onClick={() => setIsReaderAuthModalOpen(true)}
                  className="px-3 py-1.5 bg-[#0A0A0A] hover:bg-neutral-800 text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogIn size={11} />
                  <span>Sign In</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Dedicated Title Typography Row for Stacked and Expanded Layouts (Desktop/Tablet) */}
        {titleBarLayout !== 'compact' && (
          <div
            data-testid="reader-title-bar-typography-row"
            className={`hidden sm:block ${
              titleBarLayout === 'expanded' ? 'max-w-[1480px]' : 'max-w-[1400px]'
            } mx-auto border-t border-neutral-200 transition-all duration-150 ${
              titleBarLayout === 'expanded'
                ? 'mt-2.5 pt-2.5 sm:grid sm:grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 xl:gap-0 xl:divide-x xl:divide-neutral-200 items-start'
                : 'mt-2 pt-2 sm:flex sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2'
            }`}
          >
            {titleBarLayout === 'expanded' ? (
              <>
                <div
                  data-testid="title-bar-zone-typeface"
                  className="flex flex-col gap-1.5 xl:pr-4"
                >
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#6E6A63] select-none">
                    Typeface
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ZineTitlePresetButtons
                      activePresetId={activeTitlePresetId}
                      onSelectPreset={handleQuickTitlePresetSelect}
                      variant="paper"
                      hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                    />
                    <ZineFontPairingSelector
                      value={activeFontPairing}
                      presentation={editionPresentationTokens.presentation}
                      onChange={handleQuickFontPairingChange}
                      onApplyCustomPreset={handleQuickCustomPresetApply}
                      variant="paper"
                      align="left"
                      hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                    />
                    <ZineFontStyleSelector
                      value={activeFontStyle}
                      onChange={handleQuickFontStyleChange}
                      variant="paper"
                      align="left"
                      hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                    />
                    <ZineTitleWeightSlider
                      value={activeTitleFontWeight}
                      onChange={handleQuickTitleFontWeightChange}
                      variant="paper"
                      hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                    />
                    <ZineTitleTransformToggle
                      value={activeTitleTextTransform}
                      onChange={handleQuickTitleTextTransformChange}
                      variant="paper"
                      hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                    />
                  </div>
                </div>
                <div
                  data-testid="title-bar-zone-rhythm"
                  className="flex flex-col gap-1.5 xl:px-4"
                >
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#6E6A63] select-none">
                    Rhythm &amp; Alignment
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ZineTitleTrackingSelector
                      value={activeTitleTracking}
                      onChange={handleQuickTitleTrackingChange}
                      variant="paper"
                      align="left"
                      hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                    />
                    <ZineTitleLineHeightSlider
                      value={activeTitleLineHeight}
                      onChange={handleQuickTitleLineHeightChange}
                      variant="paper"
                      hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                    />
                    <ZineTitleAlignToggle
                      value={activeTitleTextAlign}
                      onChange={handleQuickTitleTextAlignChange}
                      variant="paper"
                      hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                    />
                  </div>
                </div>
                <div
                  data-testid="title-bar-zone-surface"
                  className="flex flex-col gap-1.5 md:col-span-2 xl:col-span-1 xl:pl-4"
                >
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#6E6A63] select-none">
                    Ink &amp; Elevation
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ZineTitleColorPicker
                      value={activeTitleColor}
                      onChange={handleQuickTitleColorChange}
                      variant="paper"
                      align="right"
                      hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                    />
                    <ZineTitleShadowControl
                      intensity={activeTitleShadowIntensity}
                      blur={activeTitleShadowBlur}
                      onChange={handleQuickTitleShadowChange}
                      titleColor={activeTitleColor}
                      variant="paper"
                      align="right"
                      hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#6E6A63] select-none">
                  Title Typography
                </span>
                <div className="flex items-center flex-wrap gap-1.5">
                  <ZineTitlePresetButtons
                    activePresetId={activeTitlePresetId}
                    onSelectPreset={handleQuickTitlePresetSelect}
                    variant="paper"
                    hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                  />
                  <ZineFontPairingSelector
                    value={activeFontPairing}
                    presentation={editionPresentationTokens.presentation}
                    onChange={handleQuickFontPairingChange}
                    onApplyCustomPreset={handleQuickCustomPresetApply}
                    variant="paper"
                    align="right"
                    hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                  />
                  <ZineFontStyleSelector
                    value={activeFontStyle}
                    onChange={handleQuickFontStyleChange}
                    variant="paper"
                    align="right"
                    hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                  />
                  <ZineTitleWeightSlider
                    value={activeTitleFontWeight}
                    onChange={handleQuickTitleFontWeightChange}
                    variant="paper"
                    hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                  />
                  <ZineTitleTransformToggle
                    value={activeTitleTextTransform}
                    onChange={handleQuickTitleTextTransformChange}
                    variant="paper"
                    hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                  />
                  <ZineTitleTrackingSelector
                    value={activeTitleTracking}
                    onChange={handleQuickTitleTrackingChange}
                    variant="paper"
                    align="right"
                    hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                  />
                  <ZineTitleLineHeightSlider
                    value={activeTitleLineHeight}
                    onChange={handleQuickTitleLineHeightChange}
                    variant="paper"
                    hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                  />
                  <ZineTitleAlignToggle
                    value={activeTitleTextAlign}
                    onChange={handleQuickTitleTextAlignChange}
                    variant="paper"
                    hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                  />
                  <ZineTitleColorPicker
                    value={activeTitleColor}
                    onChange={handleQuickTitleColorChange}
                    variant="paper"
                    align="right"
                    hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                  />
                  <ZineTitleShadowControl
                    intensity={activeTitleShadowIntensity}
                    blur={activeTitleShadowBlur}
                    onChange={handleQuickTitleShadowChange}
                    titleColor={activeTitleColor}
                    variant="paper"
                    align="right"
                    hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* Bridged Version / Forked Continuum Lineage Strip */}
        {(() => {
          const readerBridgeLineage = resolveZineContinuumBridge(zine);
          if (!readerBridgeLineage) return null;
          return (
            <div className="max-w-[1400px] mx-auto px-4 sm:px-8 pb-2.5">
              <BridgedVersionBadge
                lineage={readerBridgeLineage}
                variant="reader"
                onBridgeFurther={handleBridgeToContinuum}
              />
            </div>
          );
        })()}

        {/* Expandable Executive Summary Drawer */}
        <ZineExecutiveSummaryDrawer
          zine={zine}
          isOpen={isExecutiveSummaryOpen}
          onClose={() => setIsExecutiveSummaryOpen(false)}
          variant="reader"
          drawerId="reader-executive-summary-drawer"
        />
      </header>

      {zine.content.dispatchRibbon && (
        <EditorialDispatchTicker ribbon={zine.content.dispatchRibbon} />
      )}

      {viewStyle === 'composite' && manifest.coverComposite ? (
        <main className="max-w-5xl mx-auto px-4 sm:px-8 pt-10 space-y-12">
          <div className="grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-6">
              <CoverCompositeMonograph
                composite={manifest.coverComposite}
                zineTitle={manifest.title}
                zineSubtitle={manifest.subtitle || zine.subtitle}
                zineTone={zine.tone}
                titleStyle={zine.content.editorialTitleStyle || manifest.coverComposite?.editorialTitleStyle}
                activeCoverMediaUrl={customCoverUrl || manifest.coverMediaUrl}
                livingCoverVideoUrl={zine.mediaBindings?.trailerOrAudioUrl}
                livingCoverEnabled={hasLivingMotionCover}
                onUpdateCoverMediaUrl={setCustomCoverUrl}
                onOpenSpecimen={() => setViewStyle('lightbox')}
                lyriaMusicUrl={effectiveAudioUrl || undefined}
                customTrackTitle={manifest.sonicSignature?.audioTrackTitle}
                audioSourceType={manifest.sonicSignature?.audioSourceType}
              />
            </div>

            <div className="lg:col-span-6 space-y-6 pt-2">
              <div className="border-b border-[#D8D3CA] pb-5 space-y-3">
                <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53]">
                  {zine.content.tombstone?.accession_note || 'PUBLISHED EDITION'} ·{' '}
                  {effectiveVisibility === 'public'
                    ? `/z/${manifest.slug}`
                    : `/s/${String(slugOrToken).replace(/^\/?s\//, '')}`}
                </div>
                <EditorialZineMasthead
                  title={zine.title}
                  subtitle={manifest.subtitle || zine.subtitle}
                  style={zine.content.editorialTitleStyle}
                  tone={zine.tone}
                  issueNumber={manifest.coverComposite?.issueNumeral || '01'}
                  variant="compact"
                  align={activeTitleTextAlign}
                  fontFamilyStyle={activeFontStyle}
                  headingFontFamily={editionPresentationTokens.fonts.heading}
                  bodyFontFamily={editionPresentationTokens.fonts.body}
                  fontWeight={activeTitleFontWeight}
                  textTransform={activeTitleTextTransform}
                  letterSpacing={activeTitleTrackingEm}
                  lineHeight={activeTitleLineHeight}
                  verticalRhythm={activeTitleVerticalRhythm}
                  color={activeTitleColor}
                  textShadow={activeTitleTextShadow}
                  className="text-[#141413]"
                />
              </div>

              {(manifest.abstract || zine.abstract) && (
                <p
                  style={{ fontFamily: editionPresentationTokens.fonts.body }}
                  className={`${editionPresentationTokens.fonts.bodyClass} text-sm sm:text-base text-[#262523] leading-relaxed`}
                >
                  {sanitizeEditorialCopy(manifest.abstract || zine.abstract)}
                </p>
              )}

              {(manifest.conceptualThesis || zine.conceptualThesis || zine.content.oracular_mirror) && (
                <blockquote
                  style={{ fontFamily: editionPresentationTokens.fonts.heading }}
                  className={`border-l-2 border-[#109E6C] pl-4 ${editionPresentationTokens.fonts.headingClass} text-lg text-[#524E48] leading-relaxed`}
                >
                  “{normalizeEditorialSentenceCase(
                    sanitizeEditorialCopy(
                      manifest.conceptualThesis || zine.conceptualThesis || zine.content.oracular_mirror
                    )
                  )}”
                </blockquote>
              )}

              {manifest.disciplines && manifest.disciplines.length > 0 && (
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6A63]">
                  DISCIPLINES: {manifest.disciplines.join(' · ')}
                </div>
              )}

              {(() => {
                const compositeLinks = resolveZineFeaturedLinks(zine, manifest.externalLinks);
                if (compositeLinks.length === 0) return null;
                return (
                  <ZineFeaturedLinksSection
                    links={compositeLinks}
                    variant="monograph"
                    authorHandle={zine.userHandle}
                    compact
                  />
                );
              })()}

              <SonicColophonBar
                spec={manifest.sonicSignature}
                editionCode={manifest.provenanceCode}
                audioUrl={effectiveAudioUrl}
                isPlaying={isPlayingTrack}
                onTogglePlay={handleToggleTrackAudio}
                onShareAudio={effectiveAudioUrl ? () => void handleShareTrackAudio() : undefined}
                onDownloadAudio={effectiveAudioUrl ? () => void handleDownloadTrackAudio() : undefined}
                variant="composite"
              />

              <div className="pt-4 border-t border-[#D8D3CA] flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setViewStyle('monograph')}
                  className="px-5 py-2.5 bg-[#141413] text-white font-mono text-[10px] uppercase tracking-widest hover:opacity-90 cursor-pointer"
                >
                  Read Full Monograph ({manifest.plates.length} Plates)
                </button>
                {onOpenInZineReader && (
                  <button
                    type="button"
                    onClick={handleOpenInZineReadView}
                    className="px-5 py-2.5 border border-[#0D7A53] bg-[#E6F7F0] text-[#0D7A53] hover:bg-[#0D7A53] hover:text-white font-mono text-[10px] uppercase tracking-widest font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Sparkles size={12} />
                    <span>Open in Zine Read View</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="reader-hero-save-pocket"
                  onClick={handleSaveToPocket}
                  disabled={isSavingPocket}
                  aria-pressed={isSavedToPocket}
                  className={`px-4 py-2.5 border font-mono text-[10px] font-semibold uppercase tracking-widest flex items-center gap-2 transition-colors cursor-pointer ${
                    isSavedToPocket
                      ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                      : 'border-[#0D7A53] bg-[#E6F7F0] text-[#0D7A53] hover:bg-[#0D7A53] hover:text-white'
                  }`}
                >
                  {isSavedToPocket ? <Check size={13} /> : <Bookmark size={13} />}
                  <span>{isSavedToPocket ? 'Saved in Pocket' : 'Save to Pocket'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsReadAloudOpen(true)}
                  className="px-4 py-2.5 border border-[#0D7A53] bg-[#E6F7F0] text-[#0D7A53] hover:bg-[#0D7A53] hover:text-white font-mono text-[10px] font-semibold uppercase tracking-widest flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <BookAudio size={13} />
                  <span>Read Entire Zine Aloud</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewStyle('lightbox')}
                  className="px-4 py-2.5 border border-[#D8D3CA] bg-white text-[#141413] hover:border-[#141413] font-mono text-[10px] uppercase tracking-widest cursor-pointer"
                >
                  Inspect Proof Lightbox
                </button>
              </div>
            </div>
          </div>

          {relatedEditions.length > 0 && (
            <section className="pt-8 border-t border-[#D8D3CA] space-y-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#6E6A63] block">
                CONNECTED FIELD GUIDE &amp; STAPLE WORKS
              </span>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {relatedEditions.map((rel) => {
                  const relSlug = buildZineSlug(rel.title, rel.id, rel.slug);
                  return (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => onNavigateToSlug?.(relSlug)}
                      className="p-4 border border-[#D8D3CA] bg-white hover:border-[#141413] text-left space-y-1.5 transition-colors cursor-pointer"
                    >
                      <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#0D7A53] block">
                        /z/{relSlug} · {(rel.edition || 'edition').toUpperCase()}
                      </span>
                      <div className="font-serif italic text-xl text-[#141413]">
                        {rel.title}
                      </div>
                      {rel.subtitle && (
                        <div className="font-serif italic text-xs text-[#6E6A63] line-clamp-1">
                          {rel.subtitle}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </main>
      ) : viewStyle === 'lightbox' ? (
        <main className="max-w-4xl mx-auto px-4 sm:px-8 pt-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center justify-center gap-1.5 flex-wrap flex-1">
              {manifest.plates.map((p, idx) => (
                <button
                  key={p.plateCode || p.plateNumber}
                  type="button"
                  onClick={() => {
                    if (idx === activePlateIdx) return;
                    setSpreadDirection(idx > activePlateIdx ? 1 : -1);
                    triggerEditorialHaptic('page_turn', {
                      enabled: editionPresentationTokens.hapticsEnabled,
                    });
                    setActivePlateIdx(idx);
                  }}
                  className={`px-3 py-1.5 border font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                    activePlateIdx === idx
                      ? 'bg-[#141413] text-white border-[#141413] font-bold'
                      : 'bg-white border-[#D8D3CA] text-[#6E6A63] hover:text-[#141413] hover:border-[#141413]/50'
                  }`}
                >
                  {idx + 1}. {p.plateCode}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Plate transition style"
              className="inline-flex items-center rounded-lg border border-[#D8D3CA] bg-[#FAF8F5] p-0.5 shrink-0"
            >
              {(
                [
                  { id: 'book', label: 'Page Turn' },
                  { id: 'slide', label: 'Slide' },
                ] as const
              ).map((opt) => {
                const active = spreadTransitionStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSetSpreadTransitionStyle(opt.id)}
                    className={`relative px-2.5 py-1 rounded-md font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'bg-[#141413] text-white font-semibold' : 'text-[#6E6A63] hover:text-[#141413]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatedSpreadStage
            plateKey={activePlateIdx}
            direction={spreadDirection}
            transitionStyle={spreadTransitionStyle}
            showSpineShadow={false}
            boundaryPulse={spreadBoundaryPulse}
            canTurnPrev={activePlateIdx > 0}
            canTurnNext={activePlateIdx < manifest.plates.length - 1}
            onTurnPrev={() => {
              setSpreadDirection(-1);
              setActivePlateIdx((prev) => Math.max(0, prev - 1));
            }}
            onTurnNext={() => {
              setSpreadDirection(1);
              setActivePlateIdx((prev) => Math.min(manifest.plates.length - 1, prev + 1));
            }}
            hapticsEnabled={editionPresentationTokens.hapticsEnabled}
          >
            <PressProofLightbox
              plate={manifest.plates[activePlateIdx] || manifest.plates[0]}
              totalPlates={manifest.plates.length}
              zineTitle={manifest.title}
              provenanceCode={manifest.provenanceCode || 'NM-001'}
              previewMode="desktop"
              disableInternalTear={true}
              onOpenEmbed={() => setShowEmbedModal(true)}
              dollPassportOverrideUrl={dollPassportPlateOverrides[activePlateIdx]}
              onUseDollPassport={
                isOmniLoopZine(zine) &&
                (manifest.plates[activePlateIdx] || manifest.plates[0])?.imageUrl
                  ? () => {
                      const pl = manifest.plates[activePlateIdx] || manifest.plates[0];
                      if (!pl?.imageUrl) return;
                      setDollPassportTarget({
                        plateKey: `${zine?.slug || zine?.id || 'omni'}-plate-${activePlateIdx}`,
                        plateKind: 'plate',
                        plateIndex: activePlateIdx,
                        plateCode: pl.plateCode,
                        headline: pl.headline,
                        subhead: pl.subhead,
                        imagePrompt: pl.imagePrompt,
                        baseImageUrl: pl.imageUrl,
                        aspectRatio: '3:4',
                        editionSlug: zine?.slug,
                        editionTitle: manifest.title,
                      });
                    }
                  : undefined
              }
            />
          </AnimatedSpreadStage>
        </main>
      ) : viewStyle === 'spread' ? (
        <main
          data-testid="published-reader-spread-view"
          style={editionPresentationTokens.margins.canvasMarginStyle}
          className="max-w-6xl mx-auto pt-8 sm:pt-12 space-y-6"
        >
          {isTypographyPanelOpen && (
            <div className="pb-2">
              <EditorialPresentationControl
                value={editionPresentationTokens.presentation}
                onChange={(next) => setReaderPresentationOverride(next)}
                source="reader-restyle"
                compact
                showReadingMode={false}
                title="Optical Typography & Custom Plate Margins"
                subtitle="Live reader calibration — scales display/body hierarchy, tracking, leading, and custom margins across every plate."
              />
            </div>
          )}

          {(() => {
            const boundedPlateIdx = Math.min(
              Math.max(0, activePlateIdx),
              Math.max(0, manifest.plates.length - 1)
            );
            const activePlate = manifest.plates[boundedPlateIdx] || manifest.plates[0];
            if (!activePlate) return null;

            const turnSpread = (delta: 1 | -1) => {
              setSpreadDirection(delta);
              const target = boundedPlateIdx + delta;
              if (target < 0 || target >= manifest.plates.length) {
                setSpreadBoundaryPulse((p) => p + 1);
                triggerEditorialHaptic('boundary_resist', {
                  enabled: editionPresentationTokens.hapticsEnabled,
                });
                return;
              }
              triggerEditorialHaptic('page_turn', {
                enabled: editionPresentationTokens.hapticsEnabled,
              });
              setActivePlateIdx(target);
            };

            const jumpToSpread = (targetIdx: number) => {
              if (targetIdx === boundedPlateIdx || targetIdx < 0 || targetIdx >= manifest.plates.length) {
                return;
              }
              setSpreadDirection(targetIdx > boundedPlateIdx ? 1 : -1);
              triggerEditorialHaptic('page_turn', {
                enabled: editionPresentationTokens.hapticsEnabled,
              });
              setActivePlateIdx(targetIdx);
            };

            const spreadProgressRatio =
              manifest.plates.length > 0 ? (boundedPlateIdx + 1) / manifest.plates.length : 1;

            return (
              <section className="border border-neutral-200 bg-white overflow-hidden">
                <div className="relative px-4 sm:px-8 py-3 border-b border-neutral-200 bg-white flex flex-wrap items-center justify-between gap-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-500">
                  <span className="truncate">
                    {toEditorialTitleCase(zine.title)} · {editionPresentationTokens.presetDef.name}
                  </span>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    {/* Book-like Page Turn vs. Exhibition Slide Toggle */}
                    <div
                      role="group"
                      aria-label="Spread page transition style"
                      data-testid="spread-transition-mode-toggle"
                      className="inline-flex items-center rounded-md border border-neutral-200 bg-white p-0.5 tracking-wider"
                    >
                      {(
                        [
                          { id: 'book', label: 'Page Turn', Icon: BookOpen },
                          { id: 'slide', label: 'Slide', Icon: GalleryHorizontal },
                        ] as const
                      ).map(({ id, label, Icon }) => {
                        const isActive = spreadTransitionStyle === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            data-testid={`spread-transition-${id}`}
                            aria-pressed={isActive}
                            onClick={() => handleSetSpreadTransitionStyle(id)}
                            className={`relative px-2.5 py-1 rounded-[4px] font-mono text-[9.5px] uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                              isActive
                                ? 'text-white font-semibold'
                                : 'text-neutral-500 hover:text-[#0A0A0A]'
                            }`}
                          >
                            {isActive && (
                              <motion.span
                                layoutId="published-spread-transition-pill"
                                aria-hidden="true"
                                transition={
                                  prefersReducedMotion
                                    ? { duration: 0 }
                                    : { duration: 0.18, ease: ARCHIVAL_EASE }
                                }
                                className="absolute inset-0 rounded-[4px] bg-[#0A0A0A]"
                              />
                            )}
                            <Icon size={11} className="relative z-10 shrink-0" aria-hidden="true" />
                            <span className="relative z-10">{label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <span className="text-[#0D7A53] font-semibold tabular-nums whitespace-nowrap">
                      SPREAD {String(boundedPlateIdx + 1).padStart(2, '0')} /{' '}
                      {String(manifest.plates.length).padStart(2, '0')} ·{' '}
                      {editionPresentationTokens.optical.scalePct}%
                    </span>
                  </div>

                  {/* Subtle Compositor-Only Reading Depth Hairline */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-neutral-200/70 overflow-hidden"
                  >
                    <motion.div
                      className="h-full w-full bg-[#0A0A0A] origin-left"
                      animate={{ scaleX: spreadProgressRatio }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { duration: 0.34, ease: ARCHIVAL_EASE }
                      }
                    />
                  </div>
                </div>

                <AnimatedSpreadStage
                  plateKey={boundedPlateIdx}
                  direction={spreadDirection}
                  transitionStyle={spreadTransitionStyle}
                  showSpineShadow={spreadTransitionStyle === 'book'}
                  spineOffsetClassName="lg:left-[58.333%]"
                  boundaryPulse={spreadBoundaryPulse}
                  canTurnPrev={boundedPlateIdx > 0}
                  canTurnNext={boundedPlateIdx < manifest.plates.length - 1}
                  onTurnPrev={() => turnSpread(-1)}
                  onTurnNext={() => turnSpread(1)}
                  hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                >
                  {/* Two-Page Spread on Desktop/Landscape Tablet; Single-Sheet Flip on Mobile Portrait */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px] bg-white">
                    <div
                      style={editionPresentationTokens.margins.platePaddingStyle}
                      className="lg:col-span-7 border-b lg:border-b-0 lg:border-r border-neutral-200 bg-neutral-50 flex flex-col justify-between gap-4"
                    >
                      {activePlate.imageUrl ? (
                        <figure className="space-y-2.5 my-auto">
                          <div className="relative overflow-hidden rounded-[14px] border border-[#E5E0D8] bg-neutral-950">
                            <OracleManifestImage
                              src={dollPassportPlateOverrides[boundedPlateIdx] || activePlate.imageUrl}
                              alt={activePlate.headline}
                              manifestKey={`reader-spread-${zine.id}-${boundedPlateIdx}`}
                              className="w-full max-h-[460px] object-cover block"
                            />
                            {isOmniLoopZine(zine) && (
                              <UseDollPassportTag
                                hasOverride={Boolean(dollPassportPlateOverrides[boundedPlateIdx])}
                                onClick={() =>
                                  setDollPassportTarget({
                                    plateKey: `${zine?.slug || zine?.id || 'omni'}-plate-${boundedPlateIdx}`,
                                    plateKind: 'plate',
                                    plateIndex: boundedPlateIdx,
                                    plateCode: activePlate.plateCode,
                                    headline: activePlate.headline,
                                    subhead: activePlate.subhead,
                                    imagePrompt: activePlate.imagePrompt,
                                    baseImageUrl: activePlate.imageUrl!,
                                    aspectRatio: '3:4',
                                    editionSlug: zine?.slug,
                                    editionTitle: manifest.title,
                                  })
                                }
                                className="absolute top-3 left-3 z-10"
                              />
                            )}
                          </div>
                          <figcaption
                            style={editionPresentationTokens.optical.captionStyle}
                            className="font-serif italic text-neutral-500"
                          >
                            Fig. {String(activePlate.plateNumber).padStart(2, '0')} —{' '}
                            {activePlate.subhead || activePlate.plateCode}
                          </figcaption>
                        </figure>
                      ) : (
                        <div className="my-auto p-10 border border-dashed border-neutral-300 text-center font-serif italic text-neutral-500">
                          {activePlate.plateCode}
                        </div>
                      )}
                    </div>

                    <div
                      style={editionPresentationTokens.margins.platePaddingStyle}
                      className="lg:col-span-5 flex flex-col justify-between gap-6 transition-[padding] duration-300"
                    >
                      <div className="space-y-5">
                        <div
                          style={editionPresentationTokens.optical.kickerStyle}
                          className="font-mono uppercase text-[#0D7A53]"
                        >
                          {activePlate.plateCode}
                        </div>
                        <h2
                          style={editionPresentationTokens.optical.plateHeadlineStyle}
                          className={`${editionPresentationTokens.fonts.headingClass} text-[#141413]`}
                        >
                          {toEditorialTitleCase(sanitizeEditorialCopy(activePlate.headline))}
                        </h2>
                        <div className="h-px w-16 bg-[#D8D3CA]" />
                        <InlineFootnoteProse
                          paragraphs={normalizeEditorialSentenceCase(
                            sanitizeEditorialCopy(activePlate.bodyCopy)
                          ).split(/\n\n+/)}
                          footnotes={editionFootnotes}
                          plateIndex={boundedPlateIdx}
                          revealKey={`reader-spread-${zine.id}-${boundedPlateIdx}`}
                          surfaceTone="paper"
                          bodyStyle={editionPresentationTokens.optical.bodyStyle}
                          bodyClassName={`${editionPresentationTokens.fonts.bodyClass} text-[#262523]`}
                          dropCapClassName={`first-letter:text-[3.1em] ${editionPresentationTokens.fonts.dropCapFontClass} first-letter:float-left first-letter:mr-2.5 first-letter:leading-[0.82]`}
                          onSaveFootnoteToPocket={handleSaveReaderFootnote}
                          onSaveFootnoteToScry={handleSaveReaderFootnoteToScry}
                          referenceManifest={sanitizeReferenceManifestForPublic(
                            ((zine.referenceManifest || (zine.content as any)?.referenceManifest || []) as ZineReferenceSnapshot[])
                          )}
                          isAuthorView={zine.userId === uid}
                          onInspectReference={(snap) => setInspectedReaderRef(snap)}
                        />
                      </div>

                      <div className="pt-4 border-t border-[#E5E0D8] space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <TactileEditorialButton
                            type="button"
                            hapticCue="page_turn"
                            hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                            data-testid="spread-prev-btn"
                            disabled={boundedPlateIdx === 0}
                            onClick={() => turnSpread(-1)}
                            className="group px-4 py-2 border border-[#D8D3CA] bg-[#FAF8F5] hover:border-[#141413] disabled:opacity-35 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <ChevronLeft
                              size={13}
                              className="transition-transform duration-150 group-hover:-translate-x-0.5"
                            />
                            <span>Previous</span>
                          </TactileEditorialButton>

                          <span className="font-mono text-[10px] text-[#6E6A63] hidden sm:inline">
                            ← / → keys or swipe
                          </span>

                          <TactileEditorialButton
                            type="button"
                            hapticCue="page_turn"
                            hapticsEnabled={editionPresentationTokens.hapticsEnabled}
                            data-testid="spread-next-btn"
                            disabled={boundedPlateIdx >= manifest.plates.length - 1}
                            onClick={() => turnSpread(1)}
                            className="group px-4 py-2 bg-[#141413] text-white hover:opacity-90 disabled:opacity-35 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap"
                          >
                            <span>Next Spread</span>
                            <ChevronRight
                              size={13}
                              className="transition-transform duration-150 group-hover:translate-x-0.5"
                            />
                          </TactileEditorialButton>
                        </div>

                        {manifest.plates.length > 1 && (
                          <nav
                            aria-label="Jump to spread plate"
                            data-testid="spread-folio-nav"
                            className="flex items-center justify-center gap-1.5 flex-wrap pt-1"
                          >
                            {manifest.plates.map((plateItem, idx) => {
                              const isCurrent = idx === boundedPlateIdx;
                              return (
                                <button
                                  key={plateItem.plateCode || idx}
                                  type="button"
                                  aria-current={isCurrent ? 'page' : undefined}
                                  aria-label={`Turn to spread ${idx + 1}: ${plateItem.headline}`}
                                  onClick={() => jumpToSpread(idx)}
                                  className={`min-w-[28px] h-7 px-2 font-mono text-[10px] tabular-nums border transition-colors cursor-pointer whitespace-nowrap ${
                                    isCurrent
                                      ? 'bg-[#141413] text-white border-[#141413] font-semibold'
                                      : 'bg-[#FAF8F5] text-[#6E6A63] border-[#E5E0D8] hover:border-[#141413]/60 hover:text-[#141413]'
                                  }`}
                                >
                                  {String(idx + 1).padStart(2, '0')}
                                </button>
                              );
                            })}
                          </nav>
                        )}
                      </div>
                    </div>
                  </div>
                </AnimatedSpreadStage>
              </section>
            );
          })()}
        </main>
      ) : (
        <main
          data-testid="published-reader-scroll-view"
          data-presentation-preset={editionPresentationTokens.presentation.preset}
          data-optical-scale={editionPresentationTokens.optical.scalePct}
          data-margin-preset={editionPresentationTokens.margins.preset}
          style={editionPresentationTokens.margins.canvasMarginStyle}
          className={`max-w-5xl mx-auto bg-white pt-4 sm:pt-10 ${editionPresentationTokens.spacing.sectionGapClass}`}
        >
          {isTypographyPanelOpen && (
            <div className="pb-2">
              <EditorialPresentationControl
                value={editionPresentationTokens.presentation}
                onChange={(next) => setReaderPresentationOverride(next)}
                source="reader-restyle"
                compact
                showReadingMode={false}
                title="Optical Typography & Custom Plate Margins"
                subtitle="Live reader calibration — scales display/body hierarchy, tracking, leading, and custom margins across every plate."
              />
            </div>
          )}
          {publicationStatus.noticeText && (
            <div
              data-testid="reader-unpublished-draft-banner"
              className="border-b border-neutral-200 pb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] tracking-[0.14em] text-neutral-600"
            >
              <span className="uppercase font-semibold text-[#0A0A0A]">
                {publicationStatus.badgeLabel}
              </span>
              <span className="font-sans text-xs text-neutral-600">
                {publicationStatus.noticeText}
              </span>
            </div>
          )}

          {(zine.content?.sessionProvenance?.effortMode === 'lite' ||
            zine.content?.studioConfig?.studio?.mode === 'lite' ||
            (zine.content as { __mimiEffortMode?: string })?.__mimiEffortMode === 'lite') && (
            <div
              data-testid="reader-outline-mode-banner"
              className="rounded-2xl border border-black/10 bg-[#FAF8F5] px-4 py-3 flex flex-wrap items-center justify-between gap-2"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-[#0D7A53]">
                Outline Mode · Writer’s Template
              </span>
              <span className="font-sans text-xs text-neutral-700">
                Composed as a structured draft scaffold (thesis, key beat &amp; prompt) to expand in your own voice.
              </span>
            </div>
          )}

          {Boolean((zine.content as { __mimiSummaryTruncated?: boolean })?.__mimiSummaryTruncated) && (
            <div
              data-testid="reader-summary-truncated-banner"
              className="rounded-2xl border border-amber-300/60 bg-amber-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-amber-900">
                Cloud Summary Preview
              </span>
              <span className="font-sans text-xs text-amber-900/90">
                Showing a shortened legacy cloud summary; open on the authoring device to view the full unfragmented draft.
              </span>
            </div>
          )}

          {/* Edition Masthead + Narrative Essay (or Image-Forward Monograph Threshold when authored) */}
          {zine.content.archiveFrontispiece ? (
            <EditorialArchiveFrontispieceCard
              title={zine.title}
              subtitle={manifest.subtitle || zine.subtitle}
              publisherHeader={zine.content.publisherHeader}
              issueFraction={zine.content.issueFraction}
              episodeCode={zine.content.episodeCode}
              editorialRegister={zine.content.editorialRegister}
              userHandle={zine.userHandle || 'omni_loop'}
              statusBadgeLabel={publicationStatus.badgeLabel}
              coverImageUrl={customCoverUrl || manifest.coverMediaUrl || zine.coverImageUrl || undefined}
              emblem={activeEmblem || undefined}
              isTreatmentCollected={isActiveEmblemCollected}
              enclosedSummaryLine={enclosedSummary.formattedLine}
              hasCastingScene={Boolean(zine.content.dollCastingPlate)}
              isSavedToPocket={isSavedToPocket}
              platesCount={manifest.plates.length}
              tombstone={zine.content.tombstone}
              oracularMirror={zine.content.oracular_mirror}
              narrativeHeading={zine.content.narrativeHeading}
              expandedReflection={zine.content.expanded_reflection || ''}
              frontispiece={zine.content.archiveFrontispiece}
              headingFontFamily={editionPresentationTokens.fonts.heading}
              headingFontClass={editionPresentationTokens.fonts.headingClass}
              headingFontWeight={activeTitleFontWeight}
              headingTextTransform={activeTitleTextTransform}
              headingLetterSpacing={activeTitleTrackingEm}
              headingLineHeight={activeTitleLineHeight}
              headingVerticalRhythm={activeTitleVerticalRhythm}
              headingTextAlign={activeTitleTextAlign}
              headingColor={activeTitleColor}
              headingTextShadow={activeTitleTextShadow}
              bodyFontFamily={editionPresentationTokens.fonts.body}
              bodyFontClass={editionPresentationTokens.fonts.bodyClass}
              onOpenTreatmentDossier={
                activeEmblem ? () => setIsTreatmentDossierOpen(true) : undefined
              }
              onReinterpretInStudio={handleReinterpretInStudio}
              onSaveToPocket={handleSaveToPocket}
              onJumpToCasting={handleJumpToCasting}
              onInspectEnclosure={handleJumpToEnclosure}
            />
          ) : (
            <>
              {/* First Page of Monograph: Stark-White Mobile-Native Editorial Opening */}
              <section
                className={`space-y-5 sm:space-y-8 border-b border-neutral-200 pb-8 sm:pb-12 flex flex-col ${editionPresentationTokens.mastheadAlignClass}`}
              >
                <div className="w-full flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em] sm:tracking-[0.22em] text-neutral-500 border-b border-neutral-200 pb-2.5">
                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                    {zine.userHandle ? (
                      <span className="text-[#0A0A0A] font-semibold truncate">
                        @{zine.userHandle.replace(/^@/, '')}
                      </span>
                    ) : (
                      <span className="text-[#0A0A0A] font-semibold truncate">
                        {zine.content.episodeCode || 'MIMI MONOGRAPH'}
                      </span>
                    )}
                    <span className="hidden sm:inline text-neutral-400">·</span>
                    <span className="hidden sm:inline truncate">
                      {zine.content.episodeCode ||
                        zine.content.tombstone?.accession_note ||
                        'MIMI EDITORIAL EDITION'}
                      {zine.content.editorialRegister ? ` · ${zine.content.editorialRegister}` : ''}
                    </span>
                  </div>
                  <span className="text-[#0D7A53] font-semibold whitespace-nowrap shrink-0 tabular-nums">
                    <span className="hidden sm:inline">
                      {rawZine && !rawZine.isPublic ? 'DRAFT REVIEW' : effectiveVisibility.toUpperCase()} EDITION ·{' '}
                    </span>
                    {manifest.plates.length} {manifest.plates.length === 1 ? 'PLATE' : 'PLATES'}
                  </span>
                </div>

                <div className="space-y-2.5 sm:space-y-3 w-full max-w-4xl">
                  <EditorialZineMasthead
                    title={zine.title}
                    subtitle={manifest.subtitle || zine.subtitle}
                    style={zine.content.editorialTitleStyle}
                    tone={zine.tone}
                    issueNumber={manifest.coverComposite?.issueNumeral || '01'}
                    variant="hero"
                    align={activeTitleTextAlign}
                    fontFamilyStyle={activeFontStyle}
                    headingFontFamily={editionPresentationTokens.fonts.heading}
                    bodyFontFamily={editionPresentationTokens.fonts.body}
                    fontWeight={activeTitleFontWeight}
                    textTransform={activeTitleTextTransform}
                    letterSpacing={activeTitleTrackingEm}
                    lineHeight={activeTitleLineHeight}
                    verticalRhythm={activeTitleVerticalRhythm}
                    color={activeTitleColor}
                    textShadow={activeTitleTextShadow}
                    className="text-[#0A0A0A]"
                  />
                </div>

                {/* Editorial Cover Artwork Showcase — Mobile 5:4 Frame, Desktop 3:4 Monograph Plate */}
                {(() => {
                  const heroCoverImage =
                    customCoverUrl || manifest.coverMediaUrl || zine.coverImageUrl || null;
                  if (!heroCoverImage) return null;
                  const coverPassportKey = `${zine?.slug || zine?.id || 'omni'}-cover`;
                  const coverOverrideUrl = isOmniLoopZine(zine)
                    ? dollPassportKeyOverrides[coverPassportKey]
                    : undefined;
                  return (
                    <figure
                      data-testid="monograph-cover-hero"
                      className="w-full max-w-2xl mx-auto space-y-2.5 pt-0.5 sm:pt-2"
                    >
                      <div className="relative overflow-hidden rounded-xl sm:rounded-2xl border border-neutral-200 bg-neutral-950 aspect-[5/4] sm:aspect-[3/4]">
                        <img
                          src={coverOverrideUrl || heroCoverImage}
                          alt={`${zine.title} cover plate`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                        {isOmniLoopZine(zine) && (
                          <UseDollPassportTag
                            hasOverride={Boolean(coverOverrideUrl)}
                            onClick={() =>
                              setDollPassportTarget({
                                plateKey: coverPassportKey,
                                plateKind: 'cover',
                                plateCode: 'COVER',
                                headline: `${manifest.title} · Cover Plate`,
                                subhead: manifest.provenanceCode,
                                imagePrompt:
                                  zine.coverImagePrompt ||
                                  manifest.plates?.[0]?.imagePrompt ||
                                  manifest.title,
                                baseImageUrl: heroCoverImage,
                                aspectRatio: '3:4',
                                editionSlug: zine?.slug || zine?.id,
                                editionTitle: manifest.title,
                              })
                            }
                            className="absolute bottom-3 left-3 z-20"
                          />
                        )}
                      </div>
                      <figcaption className="flex items-center justify-between gap-3 px-0.5 font-mono text-[9.5px] uppercase tracking-[0.18em] text-neutral-500">
                        <span className="truncate">
                          Cover Plate · {manifest.provenanceCode}
                        </span>
                        {zine.tone && (
                          <span className="shrink-0 text-[#0A0A0A]">
                            {String(zine.tone)}
                          </span>
                        )}
                      </figcaption>
                    </figure>
                  );
                })()}

                {/* Mobile First-Page Thumb-Zone Action Strip (< 640px) */}
                <div
                  data-testid="monograph-mobile-action-strip"
                  className="sm:hidden w-full grid grid-cols-3 gap-2 pt-1"
                >
                  {onOpenInZineReader ? (
                    <button
                      type="button"
                      onClick={handleOpenInZineReadView}
                      className="min-h-[44px] px-2.5 rounded-xl bg-[#0A0A0A] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles size={12} />
                      <span>Open App</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setViewStyle('spread')}
                      className="min-h-[44px] px-2.5 rounded-xl bg-[#0A0A0A] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen size={12} />
                      <span>Spread</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleSaveToPocket}
                    disabled={isSavingPocket}
                    className={`min-h-[44px] px-2.5 rounded-xl border font-mono text-[10px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-1.5 cursor-pointer ${
                      isSavedToPocket
                        ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                        : 'border-neutral-200 bg-white text-[#0A0A0A]'
                    }`}
                  >
                    {isSavedToPocket ? <Check size={12} /> : <Bookmark size={12} />}
                    <span>{isSavedToPocket ? 'Saved' : 'Pocket'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyReaderLink}
                    className="min-h-[44px] px-2.5 rounded-xl border border-neutral-200 bg-white text-[#0A0A0A] font-mono text-[10px] font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedUrl ? <Check size={12} className="text-[#0D7A53]" /> : <Share2 size={12} />}
                    <span>{copiedUrl ? 'Copied' : 'Share'}</span>
                  </button>
                </div>

                {(manifest.abstract || zine.abstract) && (
                  <OracleSelfWritingText
                    as="p"
                    revealKey={`reader-abstract-${zine.id}`}
                    text={sanitizeEditorialCopy(manifest.abstract || zine.abstract)}
                    baseWordDelayMs={30}
                    maxDurationMs={2000}
                    style={{ fontFamily: editionPresentationTokens.fonts.body }}
                    className={`${editionPresentationTokens.fonts.bodyClass} text-[15.5px] sm:text-lg text-neutral-800 ${editionPresentationTokens.spacing.proseLeadingClass} ${editionPresentationTokens.proseMeasureClass}`}
                  />
                )}

                {zine.content.oracular_mirror && (
                  <div className="border-y border-neutral-200 py-5 sm:py-6 max-w-2xl space-y-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#8B1E24]">
                      <FortuneFishSeal size={12} />
                      <span>Oracle Provenance · Fortune Slip</span>
                    </span>
                    <OracleSelfWritingText
                      as="blockquote"
                      data-testid="reader-threshold-quote"
                      revealKey={`reader-oracle-${zine.id}`}
                      prefix="“"
                      suffix="”"
                      text={normalizeEditorialSentenceCase(
                        sanitizeEditorialCopy(zine.content.oracular_mirror)
                      )}
                      baseWordDelayMs={36}
                      maxDurationMs={2100}
                      initialDelayMs={160}
                      style={{ fontFamily: editionPresentationTokens.fonts.heading }}
                      className={`${editionPresentationTokens.fonts.headingClass} text-lg sm:text-2xl md:text-[26px] text-[#0A0A0A] leading-relaxed`}
                    />
                  </div>
                )}

                <SonicColophonBar
                  spec={manifest.sonicSignature}
                  editionCode={manifest.provenanceCode}
                  audioUrl={effectiveAudioUrl}
                  isPlaying={isPlayingTrack}
                  onTogglePlay={handleToggleTrackAudio}
                  onShareAudio={effectiveAudioUrl ? () => void handleShareTrackAudio() : undefined}
                  onDownloadAudio={effectiveAudioUrl ? () => void handleDownloadTrackAudio() : undefined}
                  variant="monograph"
                />
              </section>

              {/* Fiction / Opening Narrative Essay (when authored with multi-sentence prose) */}
              {zine.content.expanded_reflection && zine.content.expanded_reflection.trim().length > 0 && (
                <section
                  data-testid="reader-narrative-essay"
                  className="max-w-2xl mx-auto space-y-5 py-4"
                >
                  <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#6E6A63]">
                    <span>{zine.content.narrativeHeading || 'Editorial Essay'}</span>
                    {zine.content.episodeCode && <span>{zine.content.episodeCode}</span>}
                  </div>
                  <div className="space-y-4">
                    {zine.content.expanded_reflection
                      .split(/\n\s*\n/)
                      .map((paragraph) => paragraph.trim())
                      .filter(Boolean)
                      .map((paragraph, pIdx) => (
                        <p
                          key={pIdx}
                          style={{ fontFamily: editionPresentationTokens.fonts.body }}
                          className={`${editionPresentationTokens.fonts.bodyClass} text-base sm:text-[18px] text-[#262523] leading-[1.85] ${
                            pIdx === 0
                              ? 'first-letter:text-5xl first-letter:font-serif first-letter:float-left first-letter:mr-3 first-letter:leading-none first-letter:text-[#141413]'
                              : ''
                          }`}
                        >
                          <InlineStarTagText
                            text={sanitizeEditorialCopy(paragraph)}
                            referenceManifest={sanitizeReferenceManifestForPublic(
                              ((zine.referenceManifest || (zine.content as any)?.referenceManifest || []) as ZineReferenceSnapshot[])
                            )}
                            isAuthorView={zine.userId === uid}
                            onInspectReference={(snap) => setInspectedReaderRef(snap)}
                          />
                        </p>
                      ))}
                  </div>
                </section>
              )}

              <EditionReferenceColophonStrip
                referenceManifest={sanitizeReferenceManifestForPublic(
                  ((zine.referenceManifest || (zine.content as any)?.referenceManifest || []) as ZineReferenceSnapshot[])
                )}
                isAuthorView={zine.userId === uid}
                onInspectReference={(snap) => setInspectedReaderRef(snap)}
              />
            </>
          )}

          {/* Screenwrite Plate (sequential after Intro & Cover, before Acts) */}
          {screenwritePlate && (screenwritePlate.sceneHeading || screenwritePlate.action) && (
            <section
              data-testid="reader-screenwrite-plate"
              className="border-t border-[#D8D3CA] pt-10 sm:pt-12 space-y-6"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] font-semibold">
                  SCREENWRITE · OPENING SCENE
                </span>
                {screenwritePlate.sensoryAtmosphere && (
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#6E6A63]">
                    {screenwritePlate.sensoryAtmosphere}
                  </span>
                )}
              </div>
              <div className="rounded-[15px] border border-[#D8D3CA]/80 bg-white/80 p-6 sm:p-10 space-y-6 shadow-[0_14px_36px_-28px_rgba(20,20,19,0.28)]">
                {screenwritePlate.sceneHeading && (
                  <h3 className="font-serif italic text-2xl sm:text-3xl md:text-4xl text-[#141413] leading-tight">
                    {sanitizeEditorialCopy(screenwritePlate.sceneHeading)}
                  </h3>
                )}
                {screenwritePlate.setting && (
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#6E6A63]">
                    {sanitizeEditorialCopy(screenwritePlate.setting)}
                  </p>
                )}
                {screenwritePlate.imageUrl && (() => {
                  const swPassportKey = `${zine?.slug || zine?.id || 'omni'}-screenwrite`;
                  const swOverrideUrl = isOmniLoopZine(zine)
                    ? dollPassportKeyOverrides[swPassportKey]
                    : undefined;
                  return (
                    <div className="relative overflow-hidden rounded-[12px] border border-[#E5E0D8] bg-[#121214] aspect-[16/10]">
                      <OracleManifestImage
                        src={swOverrideUrl || screenwritePlate.imageUrl}
                        alt={screenwritePlate.sceneHeading || 'Screenwrite plate'}
                        manifestKey={`reader-screenwrite-${zine.id}`}
                        className="w-full h-full object-cover"
                      />
                      {isOmniLoopZine(zine) && (
                        <UseDollPassportTag
                          hasOverride={Boolean(swOverrideUrl)}
                          onClick={() =>
                            setDollPassportTarget({
                              plateKey: swPassportKey,
                              plateKind: 'screenwrite',
                              plateCode: 'SCREENWRITE',
                              headline: `Screenwrite · ${screenwritePlate.sceneHeading || manifest.title}`,
                              subhead: screenwritePlate.setting || undefined,
                              imagePrompt:
                                screenwritePlate.visualPrompt ||
                                screenwritePlate.action ||
                                screenwritePlate.sceneHeading,
                              baseImageUrl: screenwritePlate.imageUrl!,
                              aspectRatio: '16:9',
                              editionSlug: zine?.slug || zine?.id,
                              editionTitle: manifest.title,
                            })
                          }
                          className="absolute bottom-3 left-3 z-20"
                        />
                      )}
                    </div>
                  );
                })()}
                {screenwritePlate.action && (
                  <p className="font-serif text-base sm:text-[17px] text-[#262523] leading-[1.85] whitespace-pre-wrap max-w-3xl">
                    {sanitizeEditorialCopy(screenwritePlate.action)}
                  </p>
                )}
                {Array.isArray(screenwritePlate.dialogue) && screenwritePlate.dialogue.length > 0 && (
                  <div className="space-y-4 pt-4 border-t border-[#E5E0D8]/80 max-w-2xl">
                    {screenwritePlate.dialogue.map((d, idx) => (
                      <div key={idx} className="pl-5 border-l-2 border-[#0D7A53]/50 space-y-1">
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] font-semibold block">
                          {d.character}
                          {d.parenthetical ? ` (${d.parenthetical})` : ''}
                        </span>
                        <p className="font-serif italic text-base sm:text-lg text-[#141413] leading-relaxed">
                          “{sanitizeEditorialCopy(d.line)}”
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* All Compiled Plates (Acts I–IV) in Full Zine Editorial Spread Choreography */}
          <div className="space-y-14 sm:space-y-20">
            {manifest.plates.map((plate, plateIdx) => {
              const plateGrid = editionPresentationTokens.getPlateGridSpans(plateIdx);
              const isSplit = !plateGrid.isFullPlate;
              const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
              const actRoman = romanNumerals[plateIdx] || String(plateIdx + 1);
              const flipSplitOrder = isSplit && plateIdx % 2 === 1;

              return (
                <ScrollRevealPlate
                  key={plate.plateCode || plate.plateNumber}
                  plateIndex={plateIdx}
                >
                  <article
                    data-plate-variant={plateGrid.variant}
                    data-media-span={plateGrid.mediaSpan}
                    data-optical-scale={editionPresentationTokens.optical.scalePct}
                    data-margin-preset={editionPresentationTokens.margins.preset}
                    style={editionPresentationTokens.margins.platePaddingStyle}
                    className="border-t border-[#D8D3CA] pt-10 sm:pt-12 space-y-8 transition-[padding] duration-300"
                  >
                    <div
                      style={editionPresentationTokens.optical.kickerStyle}
                      className="flex flex-wrap items-baseline justify-between gap-2 font-mono uppercase text-[#6E6A63] pb-1 tabular-nums"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-serif italic text-lg sm:text-xl text-[#141413] normal-case tracking-normal">
                          Act {actRoman}
                        </span>
                        <span className="w-6 h-px bg-[#D8D3CA]" aria-hidden="true" />
                        <span className="text-[#0D7A53] font-semibold tracking-[0.2em]">
                          {plate.subhead || `EDITION PLATE ${plate.plateNumber}`}
                        </span>
                      </div>
                      <span className="tracking-[0.18em]">
                        {plate.plateCode} · {String(plate.plateNumber).padStart(2, '0')}/{String(manifest.plates.length).padStart(2, '0')}
                      </span>
                    </div>

                    {plate.customLayout?.elements && plate.customLayout.elements.length > 0 ? (
                      <div className="relative mx-auto w-full max-w-xl aspect-[3/4] rounded-[12px] border border-[#E5E0D8] bg-[#FBF9F5] overflow-hidden">
                        {plate.customLayout.elements.map((el) => (
                          <div
                            key={el.id}
                            style={{
                              position: 'absolute',
                              top: `${el.style.top}%`,
                              left: `${el.style.left}%`,
                              width: `${el.style.width}%`,
                              height: el.style.height ? `${el.style.height}%` : 'auto',
                              zIndex: el.style.zIndex ?? 1,
                              opacity: el.style.opacity ?? 1,
                            }}
                          >
                            {el.type === 'image' && el.content?.trim() && (
                              <img
                                src={el.content.trim()}
                                alt={plate.headline}
                                className="w-full h-full object-cover"
                              />
                            )}
                            {el.type === 'box' && (
                              <div
                                className="w-full h-full border border-[#D8D3CA]"
                                style={{ backgroundColor: el.style.backgroundColor || '#EBE6DF' }}
                              />
                            )}
                            {el.type === 'text' && (
                              <div
                                className="p-2 break-words"
                                style={{
                                  fontSize: `${el.style.fontSize || 1.2}rem`,
                                  fontFamily: el.style.fontFamily,
                                  color: el.style.color || '#1C1917',
                                  fontStyle: el.style.fontStyle,
                                  fontWeight: el.style.fontWeight,
                                }}
                              >
                                {el.content}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : isSplit && plate.imageUrl ? (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                        <figure
                          className={`${plateGrid.lgMediaColClass} ${
                            flipSplitOrder ? 'lg:order-2' : ''
                          } space-y-2.5`}
                        >
                          <div
                            className={`relative overflow-hidden rounded-[15px] border border-[#D8D3CA] bg-[#121214] shadow-[0_18px_45px_-28px_rgba(20,20,19,0.45)] ${
                              plateGrid.mediaAspectRatio === '4:3' ? 'aspect-[4/3]' : 'aspect-[3/4]'
                            }`}
                          >
                            <OracleManifestImage
                              src={dollPassportPlateOverrides[plateIdx] || plate.imageUrl}
                              alt={plate.headline}
                              manifestKey={`reader-scroll-split-${zine.id}-${plateIdx}`}
                              className="w-full h-full object-cover object-top"
                            />
                            {isOmniLoopZine(zine) && (
                              <UseDollPassportTag
                                hasOverride={Boolean(dollPassportPlateOverrides[plateIdx])}
                                onClick={() =>
                                  setDollPassportTarget({
                                    plateKey: `${zine?.slug || zine?.id || 'omni'}-plate-${plateIdx}`,
                                    plateKind: 'plate',
                                    plateIndex: plateIdx,
                                    plateCode: plate.plateCode,
                                    headline: plate.headline,
                                    subhead: plate.subhead,
                                    imagePrompt: plate.imagePrompt,
                                    baseImageUrl: plate.imageUrl!,
                                    aspectRatio: plateGrid.mediaAspectRatio === '4:3' ? '4:3' : '3:4',
                                    editionSlug: zine?.slug,
                                    editionTitle: manifest.title,
                                  })
                                }
                                className="absolute top-3 left-3 z-10"
                              />
                            )}
                          </div>
                          <figcaption
                            style={editionPresentationTokens.optical.captionStyle}
                            className="font-serif italic text-[#6E6A63] flex items-center justify-between gap-2 pt-0.5"
                          >
                            <span>
                              Fig. {String(plate.plateNumber).padStart(2, '0')} —{' '}
                              {plate.subhead || plate.plateCode}
                            </span>
                            <span className="font-mono not-italic text-[9px] uppercase tracking-[0.16em] text-[#8A857D]">
                              Plate {plate.plateNumber}
                            </span>
                          </figcaption>
                        </figure>

                        <div
                          className={`${plateGrid.lgProseColClass} ${
                            flipSplitOrder ? 'lg:order-1' : ''
                          } space-y-5 flex flex-col ${plateGrid.proseAlignClass}`}
                        >
                          <h2
                            style={editionPresentationTokens.optical.plateHeadlineStyle}
                            className={`${editionPresentationTokens.fonts.headingClass} text-[#141413] leading-tight`}
                          >
                            {toEditorialTitleCase(sanitizeEditorialCopy(plate.headline))}
                          </h2>
                          <InlineFootnoteProse
                            paragraphs={normalizeEditorialSentenceCase(
                              sanitizeEditorialCopy(plate.bodyCopy)
                            ).split(/\n\n+/)}
                            footnotes={editionFootnotes}
                            plateIndex={plateIdx}
                            revealKey={`reader-scroll-split-${zine.id}-${plateIdx}`}
                            surfaceTone="paper"
                            bodyStyle={editionPresentationTokens.optical.bodyStyle}
                            bodyClassName={`${editionPresentationTokens.fonts.bodyClass} text-[#262523]`}
                            dropCapClassName={
                              !plateGrid.proseAlignClass.includes('center')
                                ? `first-letter:text-[3.1em] ${editionPresentationTokens.fonts.dropCapFontClass} first-letter:float-left first-letter:mr-3 first-letter:leading-[0.82] first-letter:text-[#141413]`
                                : ''
                            }
                            onSaveFootnoteToPocket={handleSaveReaderFootnote}
                            onSaveFootnoteToScry={handleSaveReaderFootnoteToScry}
                            referenceManifest={sanitizeReferenceManifestForPublic(
                              ((zine.referenceManifest || (zine.content as any)?.referenceManifest || []) as ZineReferenceSnapshot[])
                            )}
                            isAuthorView={zine.userId === uid}
                            onInspectReference={(snap) => setInspectedReaderRef(snap)}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className={`space-y-5 flex flex-col ${plateGrid.proseAlignClass}`}>
                        <h2
                          style={editionPresentationTokens.optical.plateHeadlineStyle}
                          className={`${editionPresentationTokens.fonts.headingClass} text-[#141413]`}
                        >
                          {toEditorialTitleCase(sanitizeEditorialCopy(plate.headline))}
                        </h2>

                        {plate.imageUrl && (
                          <figure className="space-y-2 w-full">
                            <div
                              className={`relative overflow-hidden rounded-[12px] border border-[#E5E0D8] bg-[#121214] ${
                                plateIdx === 0 ? 'max-w-xl mx-auto aspect-[3/4]' : 'aspect-[16/10]'
                              }`}
                            >
                              <OracleManifestImage
                                src={dollPassportPlateOverrides[plateIdx] || plate.imageUrl}
                                alt={plate.headline}
                                manifestKey={`reader-scroll-stack-${zine.id}-${plateIdx}`}
                                className="w-full h-full object-cover object-top"
                              />
                              {isOmniLoopZine(zine) && (
                                <UseDollPassportTag
                                  hasOverride={Boolean(dollPassportPlateOverrides[plateIdx])}
                                  onClick={() =>
                                    setDollPassportTarget({
                                      plateKey: `${zine?.slug || zine?.id || 'omni'}-plate-${plateIdx}`,
                                      plateKind: 'plate',
                                      plateIndex: plateIdx,
                                      plateCode: plate.plateCode,
                                      headline: plate.headline,
                                      subhead: plate.subhead,
                                      imagePrompt: plate.imagePrompt,
                                      baseImageUrl: plate.imageUrl!,
                                      aspectRatio: plateIdx === 0 ? '3:4' : '16:9',
                                      editionSlug: zine?.slug,
                                      editionTitle: manifest.title,
                                    })
                                  }
                                  className="absolute top-3 left-3 z-10"
                                />
                              )}
                            </div>
                            <figcaption
                              style={editionPresentationTokens.optical.captionStyle}
                              className="font-serif italic text-[#6E6A63]"
                            >
                              Fig. {String(plate.plateNumber).padStart(2, '0')} —{' '}
                              {plate.subhead || plate.plateCode}
                            </figcaption>
                          </figure>
                        )}

                        <InlineFootnoteProse
                          paragraphs={normalizeEditorialSentenceCase(
                            sanitizeEditorialCopy(plate.bodyCopy)
                          ).split(/\n\n+/)}
                          footnotes={editionFootnotes}
                          plateIndex={plateIdx}
                          revealKey={`reader-scroll-stack-${zine.id}-${plateIdx}`}
                          surfaceTone="paper"
                          bodyStyle={editionPresentationTokens.optical.bodyStyle}
                          bodyClassName={`${editionPresentationTokens.fonts.bodyClass} text-[#262523]`}
                          onSaveFootnoteToPocket={handleSaveReaderFootnote}
                          onSaveFootnoteToScry={handleSaveReaderFootnoteToScry}
                          referenceManifest={sanitizeReferenceManifestForPublic(
                            ((zine.referenceManifest || (zine.content as any)?.referenceManifest || []) as ZineReferenceSnapshot[])
                          )}
                          isAuthorView={zine.userId === uid}
                          onInspectReference={(snap) => setInspectedReaderRef(snap)}
                        />
                      </div>
                    )}

                    {(plate.treatmentNegative || manifest.treatmentNegative) && (
                      <div
                        data-testid={`published-plate-negative-${plate.plateNumber}`}
                        className="pt-3 border-t border-[#E5E0D8] font-mono text-[10px] tabular-nums text-[#6E6A63]"
                      >
                        Treatment Negative{' '}
                        <span className="font-semibold text-[#0D7A53]">
                          {(plate.treatmentNegative || manifest.treatmentNegative)?.catalogueCode}
                        </span>{' '}
                        · v{(plate.treatmentNegative || manifest.treatmentNegative)?.treatmentVersion || 1}{' '}
                        · {(plate.treatmentNegative || manifest.treatmentNegative)?.title}
                      </div>
                    )}
                  </article>
                </ScrollRevealPlate>
              );
            })}
          </div>

          {/* Interactive Ready-to-Cast Doll Passport Image Plate (when authored on the edition) */}
          {zine?.content?.dollCastingPlate && (
            <DollPassportCastingPlateCard
              plate={zine.content.dollCastingPlate}
              uid={uid}
              sourceZine={zine}
              enclosure={enclosureManifest || undefined}
              onCastInStudio={() =>
                onNavigateToChamber
                  ? onNavigateToChamber('open_edit_plates')
                  : onExitReader?.()
              }
              onOpenDollPassport={() =>
                onNavigateToChamber
                  ? onNavigateToChamber('open_doll_passport')
                  : onExitReader?.()
              }
            />
          )}

          {/* Scoped Bifocal Plate Grammar Comparison Table (when authored on the edition) */}
          {zine?.content?.bifocalComparisonTable &&
            zine.content.bifocalComparisonTable.rows.length > 0 && (
              <section
                data-testid="reader-bifocal-comparison-table"
                className="rounded-[15px] border border-[#D8D3CA] bg-white overflow-hidden"
              >
                <div className="p-6 sm:p-8 border-b border-[#E5E0D8] space-y-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#6E6A63] block">
                    FOUNDRY PLATE GRAMMAR · BIFOCAL REGISTER
                  </span>
                  <h3 className="font-serif italic text-2xl sm:text-3xl text-[#141413]">
                    {zine.content.bifocalComparisonTable.title}
                  </h3>
                  {zine.content.bifocalComparisonTable.subtitle && (
                    <p className="font-sans text-xs sm:text-sm text-[#524E48] leading-relaxed max-w-2xl">
                      {zine.content.bifocalComparisonTable.subtitle}
                    </p>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E0D8]">
                        <th className="py-3.5 px-5 sm:px-6 font-mono text-[10px] uppercase tracking-[0.2em] text-[#6E6A63] bg-[#FAF8F5] w-[18%]">
                          Register
                        </th>
                        <th className="py-3.5 px-5 sm:px-6 font-mono text-[10px] uppercase tracking-[0.2em] text-[#141413] bg-[#FAF8F5] w-[41%] border-l border-[#E5E0D8]">
                          {zine.content.bifocalComparisonTable.leftColumnLabel}
                        </th>
                        <th className="py-3.5 px-5 sm:px-6 font-mono text-[10px] uppercase tracking-[0.2em] text-[#B79CED] bg-[#0F1011] w-[41%] border-l border-[#B79CED]/30">
                          {zine.content.bifocalComparisonTable.rightColumnLabel}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E0D8]">
                      {zine.content.bifocalComparisonTable.rows.map((row) => (
                        <tr key={row.dimension}>
                          <th
                            scope="row"
                            className="py-4 px-5 sm:px-6 font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#524E48] bg-[#FAF8F5] align-top font-semibold"
                          >
                            {row.dimension}
                          </th>
                          <td className="py-4 px-5 sm:px-6 font-sans text-xs sm:text-sm text-[#262523] leading-relaxed bg-white border-l border-[#E5E0D8] align-top">
                            {row.leftValue}
                          </td>
                          <td className="py-4 px-5 sm:px-6 font-sans text-xs sm:text-sm text-[#F2EFE9]/90 leading-relaxed bg-[#0F1011] border-l border-[#B79CED]/25 align-top">
                            {row.rightValue}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {zine.content.bifocalComparisonTable.footnote && (
                  <div className="px-6 sm:px-8 py-3.5 bg-[#FAF8F5] border-t border-[#E5E0D8] font-mono text-[10px] text-[#6E6A63]">
                    {zine.content.bifocalComparisonTable.footnote}
                  </div>
                )}
              </section>
            )}

          {/* Studio Field Guide — Directly Underneath the Narrative Plates */}
          {zine?.content?.studioFieldGuide && (
            <section
              data-testid="reader-studio-field-guide"
              className="rounded-[15px] border border-[#D8D3CA] bg-white p-6 sm:p-8 space-y-6"
            >
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E0D8] pb-4">
                <div className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] font-semibold block">
                    {zine.content.studioFieldGuide.code}
                  </span>
                  <h3 className="font-serif italic text-2xl sm:text-3xl text-[#141413]">
                    {zine.content.studioFieldGuide.title}
                  </h3>
                </div>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#6E6A63]">
                  Grounded Studio Workflow · User-Controlled Authorship
                </span>
              </div>

              {zine.content.studioFieldGuide.subtitle && (
                <p className="font-sans text-sm text-[#3E3B36] leading-relaxed max-w-2xl">
                  {zine.content.studioFieldGuide.subtitle}
                </p>
              )}

              <ol className="space-y-3.5">
                {zine.content.studioFieldGuide.steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="grid grid-cols-[2.25rem_1fr] gap-3 items-baseline pb-3.5 border-b border-[#E5E0D8]/70 last:border-b-0 last:pb-0"
                  >
                    <span className="font-mono text-[11px] tabular-nums font-semibold text-[#0D7A53]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-sans text-sm text-[#262523] leading-relaxed">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>

              {zine.content.studioFieldGuide.exampleDirectionBody && (
                <div
                  data-testid="reader-field-guide-example-direction"
                  className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-5 space-y-2"
                >
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#524E48] font-semibold block">
                    {zine.content.studioFieldGuide.exampleDirectionTitle || 'Example plate direction'}
                  </span>
                  <p className="font-serif italic text-sm sm:text-base text-[#141413] leading-relaxed">
                    “{zine.content.studioFieldGuide.exampleDirectionBody}”
                  </p>
                </div>
              )}

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#E5E0D8]">
                {zine.content.studioFieldGuide.note && (
                  <p className="font-sans text-xs text-[#6E6A63] leading-relaxed max-w-xl">
                    {zine.content.studioFieldGuide.note}
                  </p>
                )}

                {zine.content.studioFieldGuide.actionKind &&
                  zine.content.studioFieldGuide.actionLabel && (
                    <button
                      type="button"
                      data-testid="reader-field-guide-action"
                      onClick={() => {
                        const action = zine.content.studioFieldGuide!.actionKind!;
                        if (onNavigateToChamber) {
                          onNavigateToChamber(action);
                        } else if (onExitReader) {
                          onExitReader();
                        }
                      }}
                      className="px-5 py-2.5 bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {zine.content.studioFieldGuide.actionLabel}
                    </button>
                  )}
              </div>
            </section>
          )}

          {/* Closing Spec, Provocation & Full Source Prompt follow Semiotic Touchpoints and Special Plates */}

          {Array.isArray(zine?.content?.materialIndex) &&
            zine.content.materialIndex.length > 0 && (
              <MaterialIndexPanel
                entries={zine.content.materialIndex}
                mode="public"
              />
            )}

          {/* Versioned Monograph Enclosure Manifest & Distinct Four-Action Ledger */}
          <MonographEnclosurePanel
            enclosure={enclosureManifest}
            emblem={activeEmblem || undefined}
            recipes={enclosureRecipes}
            isSavedToPocket={isSavedToPocket}
            isInstrumentsAcquired={isEnclosureInstrumentsAcquired}
            onCollectEdition={handleSaveToPocket}
            onAcquireInstruments={handleAcquireAllEnclosureInstruments}
            onReinterpret={handleReinterpretInStudio}
            onForkEdition={handleForkEdition}
            onInspectTreatment={
              activeEmblem ? () => setIsTreatmentDossierOpen(true) : undefined
            }
            onJumpToCasting={zine.content.dollCastingPlate ? handleJumpToCasting : undefined}
            onOpenFoundry={
              onNavigateToChamber ? () => onNavigateToChamber('open_foundry') : undefined
            }
          />

          {/* Generalized Embedded Collectible Instruments & Edit Objects */}
          {Array.isArray(zine?.content?.embeddedCollectibleObjects) &&
            zine.content.embeddedCollectibleObjects.length > 0 && (
              <section
                data-testid="reader-collectible-objects"
                className="p-6 sm:p-8 border border-[#D8D3CA] bg-white space-y-5"
              >
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#E5E0D8] pb-3">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] font-semibold block">
                      COLLECTIBLE INSTRUMENTS · THE EDIT &amp; DARKROOM
                    </span>
                    <h3 className="font-serif italic text-2xl text-[#141413]">
                      Objects &amp; Recipes Embedded in This Edition
                    </h3>
                  </div>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#6E6A63]">
                    Versioned URN references · Editable before execution
                  </span>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  {zine.content.embeddedCollectibleObjects.map((obj) => {
                    const isSaved = Boolean(savedCollectibleIds[obj.id]);
                    const canSaveToDarkroom =
                      obj.targetKind === 'treatment_recipe' ||
                      obj.targetKind === 'treatment_pack';

                    return (
                      <div
                        key={obj.id}
                        data-testid={`reader-collectible-card-${obj.targetId}`}
                        className="border border-[#D8D3CA] bg-[#FAF8F5] p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-[#6E6A63]">
                            <span>{obj.subtitle || obj.targetKind.replace(/_/g, ' ')}</span>
                            <span className="truncate max-w-[220px]" title={obj.targetUrn}>
                              {obj.targetUrn}
                            </span>
                          </div>
                          <h4 className="font-serif italic text-xl text-[#141413]">
                            {obj.title}
                          </h4>
                          <p className="font-sans text-xs text-[#262523] leading-relaxed">
                            <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] font-semibold mr-1.5">
                              Mimi Capability:
                            </span>
                            {obj.capabilityNote}
                          </p>
                          {obj.editorialNote && (
                            <p className="font-serif italic text-xs text-[#6E6A63] pt-1">
                              {obj.editorialNote}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E5E0D8]">
                          {canSaveToDarkroom && (
                            <button
                              type="button"
                              data-testid={`reader-save-collectible-${obj.targetId}`}
                              disabled={isSaved}
                              onClick={async () => {
                                if (obj.targetKind === 'treatment_recipe') {
                                  const recipe = getCuratedTreatmentRecipeById(obj.targetId);
                                  if (recipe) {
                                    await saveCompleteTreatmentRecipe(uid, recipe);
                                    setSavedCollectibleIds((prev) => ({
                                      ...prev,
                                      [obj.id]: true,
                                    }));
                                  }
                                } else if (obj.targetKind === 'treatment_pack') {
                                  const recipes = getCuratedTreatmentRecipesForPack(obj.targetId);
                                  for (const r of recipes) {
                                    await saveCompleteTreatmentRecipe(uid, r);
                                  }
                                  if (recipes.length > 0) {
                                    setSavedCollectibleIds((prev) => ({
                                      ...prev,
                                      [obj.id]: true,
                                    }));
                                  }
                                }
                              }}
                              className="px-3.5 py-2 bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                            >
                              {isSaved ? <Check size={12} /> : <Bookmark size={12} />}
                              <span>
                                {isSaved
                                  ? 'Saved to Darkroom'
                                  : obj.primaryActionLabel || 'Save to Darkroom'}
                              </span>
                            </button>
                          )}
                          {(onNavigateToChamber || onExitReader) && (
                            <button
                              type="button"
                              onClick={() => {
                                if (onNavigateToChamber) {
                                  onNavigateToChamber(
                                    obj.targetKind === 'foundry_preset'
                                      ? 'open_foundry'
                                      : 'open_darkroom'
                                  );
                                } else {
                                  onExitReader?.();
                                }
                              }}
                              className="px-3.5 py-2 border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                            >
                              {obj.targetKind === 'foundry_preset'
                                ? 'Open in Foundry'
                                : 'Open in Darkroom'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

          {/* Generalized Contextual Craft & Conceptual Lexicon (with Scoped Bifocal Register Toggle) */}
          {Array.isArray(zine?.content?.craftVocabulary) &&
            zine.content.craftVocabulary.length > 0 && (() => {
              const hasInterior = zine.content.craftVocabulary.some(
                (entry) => Boolean(entry.interiorTerm || entry.interiorDefinition)
              );
              const isInterior = hasInterior && lexiconRegister === 'interior';
              return (
                <section
                  data-testid="reader-craft-vocabulary"
                  className={`p-6 sm:p-8 border transition-colors space-y-5 ${
                    isInterior
                      ? 'bg-[#0F1011] border-[#B79CED]/45 text-[#F2EFE9]'
                      : 'bg-[#FAF8F5] border-[#D8D3CA] text-[#141413]'
                  }`}
                >
                  <div
                    className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b ${
                      isInterior ? 'border-[#B79CED]/30' : 'border-[#E5E0D8]'
                    }`}
                  >
                    <div>
                      <span
                        className={`font-mono text-[10px] uppercase tracking-[0.22em] font-semibold block ${
                          isInterior ? 'text-[#B79CED]' : 'text-[#0D7A53]'
                        }`}
                      >
                        CONTEXTUAL CRAFT &amp; CONCEPTUAL LEXICON
                      </span>
                      <h3 className="font-serif italic text-2xl">
                        {isInterior ? 'Interior Register · System Glossary' : 'Exterior Register · Craft Vocabulary'}
                      </h3>
                    </div>

                    {hasInterior && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLexiconRegister('exterior')}
                          className={`px-3 py-1.5 font-mono text-[9.5px] uppercase tracking-wider border cursor-pointer ${
                            !isInterior
                              ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                              : 'border-[#B79CED]/40 text-[#9A96A3] hover:text-[#F2EFE9]'
                          }`}
                        >
                          Exterior · Ivory
                        </button>
                        <button
                          type="button"
                          data-testid="reader-lexicon-interior-toggle"
                          onClick={() => setLexiconRegister('interior')}
                          className={`px-3 py-1.5 font-mono text-[9.5px] uppercase tracking-wider border cursor-pointer ${
                            isInterior
                              ? 'bg-[#B79CED] text-[#0F1011] border-[#B79CED] font-semibold'
                              : 'border-[#D8D3CA] text-[#6E6A63] hover:text-[#141413]'
                          }`}
                        >
                          Interior · Obsidian
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    {zine.content.craftVocabulary.map((entry) => (
                      <div
                        key={entry.indexCode + entry.term}
                        className={`p-4 border space-y-1.5 ${
                          isInterior
                            ? 'border-[#B79CED]/30 bg-[#17181C]'
                            : 'border-[#E5E0D8] bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.18em]">
                          <span className={isInterior ? 'text-[#B79CED] font-semibold' : 'text-[#0D7A53] font-semibold'}>
                            {entry.indexCode} · {isInterior && entry.interiorTerm ? entry.interiorTerm : entry.term}
                          </span>
                          {entry.mimiInstrument && (
                            <span className={isInterior ? 'text-[#9A96A3]' : 'text-[#6E6A63]'}>
                              {entry.mimiInstrument}
                            </span>
                          )}
                        </div>
                        <p
                          className={`font-sans text-xs leading-relaxed ${
                            isInterior ? 'text-[#F2EFE9]/85' : 'text-[#262523]'
                          }`}
                        >
                          {isInterior && entry.interiorDefinition
                            ? entry.interiorDefinition
                            : entry.exteriorDefinition}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })()}

          {/* Semiotic Touchpoints (Native Mimi Instrument links or verified external grounding links) */}
          <SemioticTouchpointsPlate
            plate={semioticTouchpoints}
            zineId={zine.id}
            zineTitle={zine.title}
            canLinkWardrobeCommerce={false}
            isReadingMode={true}
            onOpenNativeInstrument={handleOpenNativeSemioticInstrument}
          />

          {/* Linked Touchpoint & Commerce Cards compiled in The Edit */}
          {Array.isArray(zine.content.linkedEditCards) && zine.content.linkedEditCards.length > 0 && (
            <ZineLinkedEditCardsSection
              cards={zine.content.linkedEditCards}
              variant="monograph"
              canManage={false}
            />
          )}

          {/* Optional Biosemiotic Reading (only when opted in for this issue) */}
          {zine.content.biosemioticsPlate && (
            <BiosemioticsPlateComponent
              plate={zine.content.biosemioticsPlate}
              zineTitle={zine.title}
            />
          )}

          {/* Optional Obsidian Mirror Reading (only when opted in for this issue) */}
          {zine.content.mirrorSpecimenPlate && (
            <MirrorSpecimenPlateComponent
              plate={zine.content.mirrorSpecimenPlate}
              zineTitle={zine.title}
              userHandle={zine.userHandle || 'edition'}
            />
          )}

          {/* Optional Live Market & Competitor Research Brief (only when opted in & included) */}
          {zine.content.marketResearchPlate &&
            zine.content.marketResearchPlate.includedInPublication !== false && (
              <MarketResearchPlateComponent
                plate={zine.content.marketResearchPlate}
                zineTitle={zine.title}
                zineTone={zine.tone}
                userHandle={zine.userHandle || 'edition'}
                isReadingMode={true}
              />
            )}

          {/* Optional Celestial Calibration Plate */}
          {celestialCalibration.enabled !== false &&
            celestialCalibration.includedInPublication !== false && (
              <CelestialCalibrationPlate
                plate={celestialCalibration}
                zineTitle={zine.title}
                zineArchetype={zine.content.archetype_identity}
                zineTone={zine.tone}
                seedPrompt={zine.content.seedPrompt}
                createdAtMs={zine.timestamp}
                defaultExpanded={false}
                isReadingMode={true}
              />
            )}

          {/* Optional Creator Taste Reading Added Plate (only when opted in & included; prompt block stripped unless opted in) */}
          {isPublishableTasteReadingPlate(zine.content.tasteReadingPlate) && (
            <TasteReadingCard
              reading={zine.content.tasteReadingPlate}
              variant="plate"
              isReadingMode={true}
              defaultExpanded={false}
            />
          )}

          {/* Creator-Dropped Featured Links & Dispatch (Promotions / References) */}
          {(() => {
            const monographLinks = resolveZineFeaturedLinks(zine, manifest.externalLinks);
            if (monographLinks.length === 0) return null;
            return (
              <ZineFeaturedLinksSection
                links={monographLinks}
                variant="monograph"
                authorHandle={zine.userHandle}
              />
            );
          })()}

          {/* Closing Specification (after Semiotic Touchpoints & Special Plates) */}
          {conclusionPlate && (conclusionPlate.finalEditorialObservation || zine.content.structuralConclusion) && (
            <section
              data-testid="reader-closing-specification"
              className="border-t border-[#D8D3CA] pt-10 space-y-5"
            >
              <div className="rounded-[15px] border border-[#109E6C]/35 bg-white/90 p-7 sm:p-10 space-y-5 shadow-[0_14px_38px_-28px_rgba(13,122,83,0.22)]">
                <div className="border-b border-[#109E6C]/20 pb-3.5 space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] font-semibold block">
                    CLOSING SPECIFICATION
                  </span>
                  <h3 className="font-serif italic text-2xl sm:text-3xl text-[#141413]">
                    {sanitizeEditorialCopy(conclusionPlate.title || 'Structural Conclusion')}
                  </h3>
                </div>
                <p className="font-serif italic text-lg sm:text-xl text-[#171413] leading-relaxed">
                  {sanitizeEditorialCopy(
                    zine.content.structuralConclusion || conclusionPlate.finalEditorialObservation
                  )}
                </p>
                {conclusionPlate.centralQuestionRevisited && (
                  <p className="font-serif text-sm sm:text-base text-[#3E3B36] leading-relaxed pt-3 border-t border-[#E5E0D8]">
                    {sanitizeEditorialCopy(conclusionPlate.centralQuestionRevisited)}
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Mimi's Provocation (after Closing Specification) */}
          {zine?.content?.provocation && (
            <section
              data-testid="reader-editorial-provocation"
              className="py-10 sm:py-14 border-y border-[#D8D3CA] max-w-2xl mx-auto text-center space-y-3"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#8B1E24] font-semibold block">
                MIMI’S PROVOCATION
              </span>
              <p className="font-serif italic text-2xl sm:text-3xl md:text-4xl text-[#141413] leading-snug">
                “{zine.content.provocation}”
              </p>
            </section>
          )}

          {/* Source Notes: Full Source Prompt & Attached Uploads (when creator enabled share visibility) */}
          {(() => {
            const shareNotesAllowed =
              (zine?.shareSourceNotes ?? zine?.content?.shareSourceNotes) !== false;
            const fullSeedPrompt = zine?.content?.seedPrompt?.trim() || '';
            const sharedUploads = resolveZineSourceUploads(zine, { forPublicShare: true });
            if (!shareNotesAllowed || (!fullSeedPrompt && sharedUploads.length === 0)) {
              return null;
            }
            return (
              <section
                data-testid="reader-full-source-prompt"
                className="rounded-[15px] border border-[#D8D3CA] bg-[#F4F1EA]/70 p-6 sm:p-8 space-y-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E0D8] pb-3">
                  <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] font-semibold">
                    SOURCE NOTES
                  </span>
                  {sharedUploads.length > 0 && (
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#6E6A63]">
                      {sharedUploads.length} {sharedUploads.length === 1 ? 'ATTACHED UPLOAD' : 'ATTACHED UPLOADS'}
                    </span>
                  )}
                </div>

                {fullSeedPrompt && (
                  <div className="space-y-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] block">
                      FULL SOURCE PROMPT
                    </span>
                    <p className="font-serif italic text-sm sm:text-base text-[#262523] leading-relaxed whitespace-pre-wrap break-words">
                      {fullSeedPrompt}
                    </p>
                  </div>
                )}

                {sharedUploads.length > 0 && (
                  <div
                    data-testid="reader-source-uploads"
                    className="space-y-3 pt-4 border-t border-[#E5E0D8]"
                  >
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] block">
                      SOURCE UPLOADS
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {sharedUploads.map((upload, idx) => (
                        <div
                          key={`${upload.url}-${idx}`}
                          className="rounded-[12px] border border-[#D8D3CA] bg-white overflow-hidden flex flex-col"
                        >
                          {upload.type === 'image' && upload.url?.trim() && (
                            <a
                              href={upload.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block aspect-[4/3] bg-[#141413] overflow-hidden"
                            >
                              <img
                                src={upload.url.trim()}
                                alt={upload.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                              />
                            </a>
                          )}
                          {upload.type === 'video' && upload.url?.trim() && (
                            <div className="aspect-[16/10] bg-[#141413]">
                              <video
                                src={upload.url.trim()}
                                controls
                                playsInline
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          {upload.type === 'audio' && upload.url?.trim() && (
                            <div className="p-3 bg-[#FAF8F5]">
                              <audio src={upload.url.trim()} controls className="w-full h-9" />
                            </div>
                          )}
                          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-sans text-xs font-medium text-[#141413] truncate">
                                {upload.name}
                              </p>
                              {upload.roleLabel && (
                                <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#6E6A63]">
                                  {upload.roleLabel}
                                </span>
                              )}
                            </div>
                            <a
                              href={upload.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open source file"
                              className="p-1.5 rounded-lg border border-[#D8D3CA] text-[#6E6A63] hover:text-[#141413] shrink-0"
                            >
                              <ExternalLink size={12} />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            );
          })()}

          {Array.isArray(zine.content.continuumDispatches) &&
          zine.content.continuumDispatches.length > 0 ? (
            <ContinuumGossipDispatchesSection
              dispatches={zine.content.continuumDispatches}
              onNavigateToSlug={onNavigateToSlug}
            />
          ) : (
            relatedEditions.length > 0 && (
              <section className="pt-8 border-t border-[#D8D3CA] space-y-4">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#6E6A63] block">
                  CONNECTED FIELD GUIDE &amp; STAPLE WORKS
                </span>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {relatedEditions.map((rel) => {
                    const relSlug = buildZineSlug(rel.title, rel.id, rel.slug);
                    return (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => onNavigateToSlug?.(relSlug)}
                        className="p-4 border border-[#D8D3CA] bg-white hover:border-[#141413] text-left space-y-1.5 transition-colors cursor-pointer"
                      >
                        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#0D7A53] block">
                          /z/{relSlug} · {(rel.edition || 'edition').toUpperCase()}
                        </span>
                        <div className="font-serif italic text-xl text-[#141413]">
                          {rel.title}
                        </div>
                        {rel.subtitle && (
                          <div className="font-serif italic text-xs text-[#6E6A63] line-clamp-1">
                            {rel.subtitle}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )
          )}

          {/* Visitor-to-Creator 60-Second Fortune Slip Bridge */}
          <section
            data-testid="reader-compose-own-edition-bridge"
            aria-label="Compose your own edition in Mimi Studio"
            className="no-print pt-8 border-t border-[#D8D3CA] space-y-4"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-[#8B1E24] font-semibold">
                  <FortuneFishSeal size={12} />
                  <span>Your Turn · Create an Edition in 60s</span>
                </span>
                <h3 className="font-serif italic text-2xl sm:text-3xl text-[#141413] leading-tight text-balance">
                  Draw a fortune slip &amp; compose your own monograph
                </h3>
              </div>
              <button
                type="button"
                data-testid="reader-open-blank-studio-btn"
                onClick={() => {
                  if (onNavigateToChamber) {
                    onNavigateToChamber('open_edit_plates');
                  } else if (onExitReader) {
                    onExitReader();
                  } else if (typeof window !== 'undefined') {
                    window.location.href = '/studio';
                  }
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#141413] bg-white hover:bg-[#141413] hover:text-white text-[#141413] font-mono text-[10px] uppercase tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap"
              >
                Open Blank Studio →
              </button>
            </div>

            <FortuneSlipRitual
              variant="shared_reader"
              onSeedPrompt={(reading) => {
                savePendingFortuneSeed({
                  prompt: reading.editorialSeed,
                  suggestedTone: reading.suggestedTone,
                  coverSubtitleHint: reading.coverSubtitleHint,
                  slipNumber: reading.slipNumber,
                  postureLabel: reading.postureLabel,
                  source: 'published_zine_cta',
                  createdAt: Date.now(),
                });
                if (onNavigateToChamber) {
                  onNavigateToChamber('open_edit_plates');
                } else if (onExitReader) {
                  onExitReader();
                } else if (typeof window !== 'undefined') {
                  window.location.href = '/studio';
                }
              }}
            />
          </section>

          {/* House Press / Brand Space Colophon + Minimalist Archival Colophon Drawer */}
          <footer className="pt-8 border-t border-[#D8D3CA] space-y-6">
            <BrandSpaceColophonSection
              spec={zine.content.brandSpaceColophon}
              enclosure={enclosureManifest}
              governance={enclosureManifest.brandGovernance || zine.content.brandGovernance}
              onStageBrandEnclosureInStudio={() => {
                if (onNavigateToChamber) {
                  onNavigateToChamber('open_edit_plates');
                } else {
                  onExitReader?.();
                }
              }}
              onOpenSuite={
                onOpenFieldGuide
                  ? () =>
                      onOpenFieldGuide(
                        enclosureManifest.suiteSlug ||
                          zine.content.brandSpaceColophon?.suiteSlug
                      )
                  : undefined
              }
            />

            <SonicColophonBar
              spec={manifest.sonicSignature}
              editionCode={manifest.provenanceCode}
              audioUrl={effectiveAudioUrl}
              isPlaying={isPlayingTrack}
              onTogglePlay={handleToggleTrackAudio}
              onShareAudio={effectiveAudioUrl ? () => void handleShareTrackAudio() : undefined}
              onDownloadAudio={effectiveAudioUrl ? () => void handleDownloadTrackAudio() : undefined}
              variant="monograph"
            />

            {/* Durable Reader Sticky Notes Margin */}
            <section
              className="no-print pt-6 border-t border-[#D8D3CA]"
              data-testid="published-zine-sticky-notes-section"
            >
              <AnnotationMargin
                zineId={zine.id}
                zineTitle={zine.title}
                zineCoverImageUrl={
                  typeof zine.coverImageUrl === 'string'
                    ? zine.coverImageUrl
                    : zine.mediaBindings?.coverPlateUrl || undefined
                }
                zineSlug={manifest.slug}
                authorHandle={profile?.handle || 'reader_01'}
              />
            </section>

            {/* Published Reader Comments */}
            {(publication?.allowComments !== false && zine.allowComments !== false) && (
              <div
                className="no-print"
                data-testid="published-zine-comments-section"
              >
                <ZineCommentSection
                  zineMetadata={{
                    ...zine,
                    slug: manifest.slug || zine.slug,
                    visibility: publication?.visibility || zine.visibility || 'public',
                    isPublic:
                      publication?.visibility === 'public' ||
                      zine.isPublic === true ||
                      zine.visibility === 'public',
                  }}
                  publicationRouteKey={slugOrToken || manifest.slug}
                  variant="inline"
                />
              </div>
            )}

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <MimiWordmark height={18} variant="ink" title={null} className="opacity-80" />
                <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-[#6E6A63]">
                  MIMI::YOU ARCHIVAL COLOPHON · {manifest.provenanceCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowColophon((p) => !p)}
                className="font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] underline cursor-pointer"
              >
                {showColophon ? 'Hide Colophon' : 'How This Was Composed →'}
              </button>
            </div>

            {showColophon && (
              <div className="space-y-3">
                <ContextColophonCard
                  colophon={stripPrivateColophonForPublicAperture(
                    manifest.contextColophon ||
                      compileEditionContextColophon({
                        zine,
                        apertureReport,
                        visibility: manifest.visibility || 'public',
                      })
                  )}
                  mode="public"
                />
                <div className="px-4 py-2.5 rounded-[12px] border border-[#D8D3CA] bg-[#F4F0E8] font-mono text-[11px] flex flex-wrap items-center justify-between gap-2 text-[#524E48]">
                  <span>
                    Published via Mimi Editorial Press · Route: {typeof window !== 'undefined' ? window.location.origin : 'https://www.mimi.you'}{publication?.visibility === 'unlisted' ? `/s/${slugOrToken}` : `/z/${manifest.slug}`}
                  </span>
                  <span>
                    Touchpoint Key: {semioticTouchpoints.inquiry.noveltyKey || 'ver_01'}
                  </span>
                </div>
              </div>
            )}
          </footer>
        </main>
      )}

      {/* Reusable Embed Distribution Modal */}
      <EmbedDistributionModal
        isOpen={showEmbedModal}
        onClose={() => setShowEmbedModal(false)}
        heading="Embed Published Zine Monograph"
        isConfirmed={Boolean(publication || zine.edition === 'foundational' || zine.edition === 'staple')}
        manifest={{
          ...manifest,
          allowEmbed: publication?.allowEmbed ?? manifest.allowEmbed ?? true,
        }}
        zine={zine}
        publication={publication}
        activePlateIndex={activePlateIdx}
      />

      {/* Full-Zine Read Aloud Player */}
      <ZineReadAloudPlayer
        zine={zine}
        isOpen={isReadAloudOpen}
        onClose={() => setIsReadAloudOpen(false)}
        onActiveChapterChange={(chapter) => {
          if (chapter.kind === 'plate' && typeof chapter.plateIndex === 'number') {
            setActivePlateIdx(chapter.plateIndex);
            if (viewStyle === 'composite') {
              setViewStyle('monograph');
            }
          }
        }}
      />

      {/* Dedicated Archival ZIP Bundle Modal (Zine Plates + High-Res Brand Identity Assets) */}
      <ZineBundleExportModal
        isOpen={showZipBundleModal}
        onClose={() => setShowZipBundleModal(false)}
        zine={zine}
        presentation={editionPresentationTokens.presentation}
        canonicalUrl={
          typeof window !== 'undefined'
            ? `${window.location.origin}/?zine=${encodeURIComponent(
                manifest.slug || zine.slug || zine.id || 'edition'
              )}`
            : undefined
        }
      />

      {/* Printable QR Code Modal linking directly to this zine's public URL */}
      <PrintableQrCodeModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        zine={zine}
        slug={manifest.slug || zine.slug}
        publishedUrl={
          typeof window !== 'undefined'
            ? `${window.location.origin}/z/${encodeURIComponent(
                manifest.slug || zine.slug || zine.id || 'edition'
              )}`
            : undefined
        }
      />

      {/* Functional Darkroom Treatment Dossier Drawer */}
      {activeEmblem && (
        <TreatmentDossierDrawer
          isOpen={isTreatmentDossierOpen}
          emblem={activeEmblem}
          recipe={activeEmblemRecipe}
          isCollected={isActiveEmblemCollected}
          onClose={() => setIsTreatmentDossierOpen(false)}
          onCollectTreatment={handleCollectEmblemTreatment}
          onApplyInStudio={handleReinterpretInStudio}
          onOpenDarkroom={
            onNavigateToChamber ? () => onNavigateToChamber('open_darkroom') : undefined
          }
        />
      )}
      {/* Highlight-to-Quote-Card Studio Modal */}
      <QuoteCardModal
        isOpen={Boolean(quoteCardDraft)}
        onClose={() => setQuoteCardDraft(null)}
        initialQuote={quoteCardDraft || ''}
        editionTitle={sanitizeEditorialCopy(zine.title)}
        editionCode={
          zine.content.episodeCode ||
          zine.content.issueFraction ||
          zine.content.tombstone?.accession_note
        }
        authorHandle={zine.userHandle || profile?.handle || 'subject_01'}
        plateLabel={
          viewStyle === 'spread'
            ? `Plate ${String(activePlateIdx + 1).padStart(2, '0')}`
            : undefined
        }
        coverImageUrl={customCoverUrl || manifest.coverMediaUrl}
        onSaveToPocket={({ quote, imageDataUrl }) =>
          handleSaveReaderHighlight(quote, imageDataUrl)
        }
      />

      {/* Visibility-Gated Specimen Reference Inspector Modal (Proscenium & Stand Reader Mode) */}
      <SpecimenReferenceInspectorModal
        isOpen={Boolean(inspectedReaderRef)}
        mode="reader"
        reference={inspectedReaderRef}
        onClose={() => setInspectedReaderRef(null)}
      />

      {/* In-Place Stark-White Sign In / Create Account Modal (User Acquisition from Shared Links) */}
      {isReaderAuthModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sign in to Mimi"
          data-testid="reader-auth-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsReaderAuthModalOpen(false);
            }
          }}
          className="no-print fixed inset-0 z-[260] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
        >
          <div className="w-full sm:max-w-lg max-h-[90svh] overflow-y-auto bg-white text-[#0A0A0A] rounded-t-3xl sm:rounded-2xl border border-neutral-200 p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-neutral-200 pb-3.5">
              <div className="space-y-1">
                <MimiWordmark height={20} variant="ink" />
                <p className="font-sans text-xs text-neutral-600">
                  Sign in to save monographs to your Pocket, open in the app, and craft your own issues.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close sign in dialog"
                onClick={() => setIsReaderAuthModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-full border border-neutral-200 flex items-center justify-center text-neutral-600 hover:text-[#0A0A0A] hover:border-[#0A0A0A] transition-colors cursor-pointer shrink-0"
              >
                <X size={16} />
              </button>
            </div>
            <AccountAccessPanel initialAuthMode="signin" />
          </div>
        </div>
      )}

      <UseDollPassportModal
        isOpen={Boolean(dollPassportTarget)}
        target={dollPassportTarget}
        uid={uid}
        creatorHandle={profile?.handle}
        isOwnedIssue={zine.userId === uid}
        currentOverrideUrl={
          dollPassportTarget?.plateIndex !== undefined
            ? dollPassportPlateOverrides[dollPassportTarget.plateIndex]
            : dollPassportTarget?.plateKey
            ? dollPassportKeyOverrides[dollPassportTarget.plateKey]
            : undefined
        }
        onClose={() => setDollPassportTarget(null)}
        onApplyToPlate={(imageUrl) => {
          if (dollPassportTarget) {
            const nextKeys = savePrivatePassportCastOverride(
              uid,
              dollPassportTarget.plateKey,
              imageUrl
            );
            setDollPassportKeyOverrides(nextKeys);
            if (dollPassportTarget.plateIndex !== undefined) {
              setDollPassportPlateOverrides((prev) => ({
                ...prev,
                [dollPassportTarget.plateIndex!]: imageUrl,
              }));
            }
          }
        }}
        onResetPlate={() => {
          if (dollPassportTarget) {
            const nextKeys = removePrivatePassportCastOverride(uid, dollPassportTarget.plateKey);
            setDollPassportKeyOverrides(nextKeys);
            if (dollPassportTarget.plateIndex !== undefined) {
              setDollPassportPlateOverrides((prev) => {
                const next = { ...prev };
                delete next[dollPassportTarget.plateIndex!];
                return next;
              });
            }
          }
        }}
        onSavePlateToIssue={async (imageUrl, doll) => {
          if (!dollPassportTarget) {
            throw new Error('No plate selected to save.');
          }
          return await saveDollPassportPlateToPersonalIssue({
            uid,
            userHandle: profile?.handle,
            sourceZine: zine,
            target: dollPassportTarget,
            imageUrl,
            doll,
            allOverrides: dollPassportKeyOverrides,
          });
        }}
        onOpenSavedIssue={(issue) => {
          stageOpenIssueInStudio(issue);
          if (onNavigateToChamber) {
            onNavigateToChamber('open_edit_plates');
          } else {
            onExitReader?.();
          }
        }}
        onOpenDollPassport={() =>
          onNavigateToChamber
            ? onNavigateToChamber('open_doll_passport')
            : onExitReader?.()
        }
      />

      {/* Mobile One-Hand Thumb-Zone Reading Bar (< 768px, 54px + safe-area) */}
      <nav
        aria-label="Mobile reading controls"
        data-testid="reader-mobile-thumb-bar"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#D8D3CA] bg-[#FAF8F4]/95 backdrop-blur-md px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(20,20,19,0.06)]"
      >
        <div className="max-w-md mx-auto flex items-center justify-between gap-1">
          {viewStyle === 'spread' || viewStyle === 'lightbox' ? (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                aria-label="Previous plate"
                disabled={activePlateIdx <= 0}
                onClick={() => {
                  setSpreadDirection(-1);
                  setActivePlateIdx((idx) => Math.max(0, idx - 1));
                }}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#141413] disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft size={18} />
              </button>
              <span className="font-mono text-[10px] tabular-nums tracking-wider text-[#57534E] px-1">
                {String(activePlateIdx + 1).padStart(2, '0')}/{String(Math.max(1, manifest.plates.length)).padStart(2, '0')}
              </span>
              <button
                type="button"
                aria-label="Next plate"
                disabled={activePlateIdx >= manifest.plates.length - 1}
                onClick={() => {
                  setSpreadDirection(1);
                  setActivePlateIdx((idx) => Math.min(manifest.plates.length - 1, idx + 1));
                }}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#141413] disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsExecutiveSummaryOpen((prev) => !prev)}
              className="min-h-[44px] px-2.5 rounded-xl inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#141413] cursor-pointer"
            >
              <FileText size={14} />
              <span>Brief</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsReadAloudOpen((prev) => !prev)}
            className="min-h-[44px] px-2.5 rounded-xl inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#141413] cursor-pointer"
          >
            <BookAudio size={14} />
            <span>Listen</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyReaderLink()}
            className="min-h-[44px] px-2.5 rounded-xl inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#141413] cursor-pointer"
          >
            {copiedUrl ? <Check size={14} className="text-[#0D7A53]" /> : <Share2 size={14} />}
            <span>{copiedUrl ? 'Copied' : 'Share'}</span>
          </button>

          <button
            type="button"
            data-testid="reader-mobile-thumb-fortune-btn"
            onClick={() => {
              if (viewStyle !== 'monograph') {
                setViewStyle('monograph');
              }
              window.setTimeout(() => {
                const el = document.querySelector('[data-testid="reader-compose-own-edition-bridge"]');
                el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, viewStyle !== 'monograph' ? 120 : 0);
            }}
            className="min-h-[44px] px-3 rounded-xl bg-[#9E2A2B] text-white inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] font-semibold cursor-pointer whitespace-nowrap"
          >
            <FortuneFishSeal size={13} className="text-white" />
            <span>Fortune</span>
          </button>
        </div>
      </nav>
    </div>
  );
};

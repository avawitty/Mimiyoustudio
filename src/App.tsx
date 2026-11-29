import { RecordSaveStatus } from './components/RecordSaveStatus';
import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  AppState,
  BrandLikenessOverlayConfig,
  GenerationFailureState,
  PocketItem,
  StudioInvocationRecord,
  StudioOutputType,
  StudioSessionConfig,
  StudioSessionProvenance,
  ToneTag,
  TreatmentExecutionMode,
  TreatmentRecipe,
  TreatmentStudioScope,
  ZineMetadata,
} from './types';
import {
  PocketObjectHandoff,
  buildPocketObjectHandoff,
} from './utils/interiorContinuity';
import {
  buildRegenerateInvocationRecord,
  createStudioInvocationRecord,
} from './utils/brandLikeness';
import {
  createZine,
  createExplicitFallbackDraft,
  MediaFile,
} from './services/geminiService';
import {
  formatGenerationFailureBanner,
  resolveGenerationMode,
} from './utils/generationConfig';
import {
  EditorialPresentation,
  loadTailorPresentationDefault,
  normalizeEditorialPresentation,
} from './utils/editorialPresentation';
import { saveZineToProfile } from './services/firebase';
import { InputStudio } from './components/InputStudio';
import { AnalysisDisplay } from './components/AnalysisDisplay';
import { ElevatorLoader } from './components/ElevatorLoader';
import { UserProvider, useUser } from './contexts/UserContext';
import { ThemeProvider, useTheme, PALETTES } from './contexts/ThemeContext';
import { OnboardingModal } from './components/OnboardingModal';
import { CliqueRadar } from './components/CliqueRadar';
import { ProsceniumView, ProsceniumTab } from './components/ProsceniumView';
import { ArchiveView } from './components/ArchiveView';
import { UserProfileView } from './components/UserProfileView';
import { ObsidianMirror } from './components/ObsidianMirror';
import { ContinuumPrelude } from './components/ContinuumPrelude';
import { ContinuumAdapter } from './utils/continuumAdapter';
import { CuratorialSalon } from './components/CuratorialSalon';
import { CuratorNote } from './components/CuratorNote';
import { DarkroomView } from './components/DarkroomView';
import { SovereignEscapeModal } from './components/SovereignEscapeModal';
import { IdentityShareModal } from './components/IdentityShareModal';
import { SystemManualModal } from './components/SystemManualModal';
import { AddToHomeScreenModal } from './components/AddToHomeScreenModal';
import { PocketEditionInstallStrip } from './components/PocketEditionInstallStrip';
import { PngExportSheet } from './components/PngExportSheet';
import { PdfExportSheet } from './components/PdfExportSheet';
import { FirstVisitInvitationModal } from './components/FirstVisitInvitationModal';
import { shouldShowSentinelOnMount } from './utils/browserDetection';
import {
  detectAuthoredZinesInStorage,
  markFirstVisitInvitationSeen,
  readFirstVisitSeenFlag,
  requestFocusStudioPrompt,
  shouldShowFirstVisitInvitation,
} from './utils/firstVisitInvitation';
import { NavigationMenu, ViewMode } from './components/NavigationMenu';
import { FolioHeader } from './components/FolioHeader';
import { RibbonIndex } from './components/RibbonIndex';
import { TailorChamber } from './components/TailorChamber';
import { TasteGraphChamber } from './components/TasteGraphChamber';
import { ScryChamber } from './components/ScryChamber';
import {
  getLocalAnchors,
  getLocalTasteVersions,
  buildCanonicalZinePath,
  savePocketItemLocally,
} from './services/localArchive';
import { hydrateOverflowVaultIntoCache } from './services/controlledOverflow';
import { AestheticDossier } from './components/AestheticDossier';
import { TheEditChamber } from './components/TheEditChamber';
import { WardrobeChamber } from './components/WardrobeChamber';
import { StandaloneEmbedView } from './components/StandaloneEmbedView';
import { PublishedZineReader } from './components/PublishedZineReader';
import { SonicDecouplingPlayer } from './components/SonicDecouplingPlayer';
import { ShadowMemoryView } from './components/ShadowMemoryView';
import { ColophonChamber } from './components/ColophonChamber';
import { MembershipUpgradeModal } from './components/MembershipUpgradeModal';
import { MimiWordmark } from './components/MimiWordmark';
import { AudioSessionController } from './components/AudioSessionController';
import { FocusPomodoroTimer } from './components/FocusPomodoroTimer';
import {
  Sun,
  Moon,
  Shield,
  User,
  Palette as PaletteIcon,
  Radio,
  Eye,
  Menu,
  Volume2,
  Compass,
  Network,
  Wand2,
  Search,
  X,
  ArrowRight,
  Share2,
  BookOpen,
  Pin,
  Copy,
  MoreVertical,
  Archive,
  Feather,
} from 'lucide-react';

const MainApp: React.FC = () => {
  const { user, profile, loading: userLoading, isOnboardingOpen, setIsOnboardingOpen } = useUser();
  const { toggleTheme, theme, currentPalette, applyPalette } = useTheme();
  const [pocketPickerRequested, setPocketPickerRequested] = useState(false);
  const [activePocketHandoff, setActivePocketHandoff] = useState<PocketObjectHandoff | null>(null);
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);

  useEffect(() => {
    setActivePocketHandoff(null);
  }, [user?.uid]);
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname;
      const h = window.location.hash;
      const s = window.location.search;
      if (s.includes('stripe_success=true') || s.includes('stripe_cancel=true')) {
        return 'profile';
      }
      if (p.startsWith('/colophon') || h === '#colophon' || h === '#chamber=colophon') {
        return 'colophon';
      }
      if (p.startsWith('/field-guide') || p.startsWith('/proscenium')) {
        return 'clique';
      }
    }
    return 'studio';
  });
  const [prosceniumTab, setProsceniumTab] = useState<ProsceniumTab>(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/proscenium')) {
      return 'stage';
    }
    return 'field-guide';
  });
  const [scrySeed, setScrySeed] = useState<string>('');
  const [zineMetadata, setZineMetadata] = useState<ZineMetadata | null>(null);
  const [previousZineVariant, setPreviousZineVariant] = useState<ZineMetadata | null>(null);
  const [lastStudioInvocation, setLastStudioInvocation] =
    useState<StudioInvocationRecord<MediaFile> | null>(null);
  const [generationError, setGenerationError] = useState<GenerationFailureState | null>(null);
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [isIdentityShareOpen, setIsIdentityShareOpen] = useState(false);
  const [isSentinelOpen, setIsSentinelOpen] = useState(false);
  const [isSystemManualOpen, setIsSystemManualOpen] = useState(false);
  const [isAddToHomeScreenOpen, setIsAddToHomeScreenOpen] = useState(false);
  const [isFirstVisitOpen, setIsFirstVisitOpen] = useState(false);
  const [hasCheckedFirstVisit, setHasCheckedFirstVisit] = useState(false);
  const [patronageModalState, setPatronageModalState] = useState<{
    open: boolean;
    tab: 'plans' | 'mimi-key';
  }>({ open: false, tab: 'plans' });
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [contextMenuTargetId, setContextMenuTargetId] = useState<string | null>(null);
  const [commandStatusMessage, setCommandStatusMessage] = useState<string | null>(null);
  const [useSearchGrounding, setUseSearchGrounding] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [focusTimerSummary, setFocusTimerSummary] = useState<{
    formattedTime: string;
    status: string;
    phase: string;
  } | null>(null);
  const handleFocusTimerStatusChange = useCallback(
    (summary: { formattedTime: string; status: string; phase: string }) => {
      setFocusTimerSummary(summary);
    },
    []
  );
  const [isRailPinned, setIsRailPinned] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('mimi_nav_rail_pinned') === 'true';
    } catch {
      return false;
    }
  });
  const [canDockRail, setCanDockRail] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(min-width: 1024px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => setCanDockRail(e.matches);
    setCanDockRail(mql.matches);
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  const handleToggleRailPin = useCallback(() => {
    setIsRailPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mimi_nav_rail_pinned', String(next));
      } catch {}
      return next;
    });
  }, []);

  const showPinnedRailPadding = Boolean(isRailPinned && canDockRail && !isZenMode && !isFocusMode);

  // Sync /field-guide, /proscenium, and /colophon routes on browser navigation
  useEffect(() => {
    const syncRoute = () => {
      const p = window.location.pathname;
      const h = window.location.hash;
      if (p.startsWith('/colophon') || h === '#colophon' || h === '#chamber=colophon') {
        setViewMode('colophon');
        setAppState(AppState.IDLE);
      } else if (p.startsWith('/field-guide')) {
        setViewMode('clique');
        setProsceniumTab('field-guide');
        setAppState(AppState.IDLE);
      } else if (p.startsWith('/proscenium')) {
        setViewMode('clique');
        setProsceniumTab('stage');
        setAppState(AppState.IDLE);
      }
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  // Cross-chamber bridge listeners (e.g. Wardrobe -> The Edit or Studio)
  useEffect(() => {
    const handleBridgeToEdit = () => {
      setViewMode('the_edit');
    };
    const handleBridgeToStudio = () => {
      setViewMode('studio');
    };
    window.addEventListener('mimi:bridge-to-edit', handleBridgeToEdit);
    window.addEventListener('mimi:bridge-to-studio', handleBridgeToStudio);
    return () => {
      window.removeEventListener('mimi:bridge-to-edit', handleBridgeToEdit);
      window.removeEventListener('mimi:bridge-to-studio', handleBridgeToStudio);
    };
  }, []);

  // Note 01 Requirement: Captive Browser Sentinel triggers ONLY when Mimi detects a qualifying restricted in-app browser
  useEffect(() => {
    if (shouldShowSentinelOnMount()) {
      setIsSentinelOpen(true);
    }
  }, []);

  // Section 6 Launch Readiness: Lightweight editorial First-Visit Invitation (suppressed on ?autostart=1, /z/, /s/, /embed/, or returning users)
  useEffect(() => {
    if (hasCheckedFirstVisit || !user?.uid) return;
    setHasCheckedFirstVisit(true);
    const shouldShow = shouldShowFirstVisitInvitation({
      pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
      search: typeof window !== 'undefined' ? window.location.search : '',
      hash: typeof window !== 'undefined' ? window.location.hash : '',
      viewMode,
      uid: user.uid,
      alreadySeen: readFirstVisitSeenFlag(),
      hasAuthoredZines: detectAuthoredZinesInStorage(user.uid),
      isOnboardingOpen,
      isSentinelOpen: shouldShowSentinelOnMount() || isSentinelOpen,
      hasRevealedZine: appState === AppState.REVEALED,
    });
    if (shouldShow) {
      setIsFirstVisitOpen(true);
    }
  }, [hasCheckedFirstVisit, user?.uid, viewMode, isOnboardingOpen, isSentinelOpen, appState]);

  const handleDismissFirstVisit = useCallback(() => {
    markFirstVisitInvitationSeen();
    setIsFirstVisitOpen(false);
  }, []);

  const handleStartFirstEdition = useCallback(() => {
    markFirstVisitInvitationSeen();
    setIsFirstVisitOpen(false);
    setViewMode('studio');
    setAppState(AppState.IDLE);
    requestFocusStudioPrompt();
  }, []);

  // Read-only startup hydration of any pre-existing verified IndexedDB overflow pointers (never creates DB or auto-migrates localStorage)
  useEffect(() => {
    hydrateOverflowVaultIntoCache().catch(() => {});
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setIsZenMode((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setIsFocusMode((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (isCommandOpen) {
          setIsCommandOpen(false);
        } else if (isZenMode) {
          setIsZenMode(false);
        } else if (isFocusMode) {
          setIsFocusMode(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isZenMode, isFocusMode, isCommandOpen]);

  const [pendingStudioTreatment, setPendingStudioTreatment] =
    useState<TreatmentRecipe | null>(null);

  const handleRefine = useCallback(
    async (
      text: string,
      mediaFiles: MediaFile[],
      tone: ToneTag,
      options: {
        useSearch?: boolean;
        useMaps?: boolean;
        deepThinking?: boolean;
        liteMode?: boolean;
        driftLevel?: number;
        compositionMode?: string;
        activeAnchors?: any[];
        linkedContinuumTitles?: string[];
        activeReferenceBindings?: any[];
        materialReferences?: any[];
        materialIndex?: any[];
        concordanceReferences?: any[];
        concordanceManifest?: any[];
        editorialThesis?: any;
        facadeUrl?: string | null;
        accessions?: any[];
        touchpoints?: any[];
        commentary?: any[];
        activeTreatmentId?: string | null;
        activeTreatment?: any;
        treatmentNegative?: any;
        sonicSignature?: any;
        treatmentIntensity?: number;
        treatmentExecutionMode?: TreatmentExecutionMode;
        treatmentScope?: TreatmentStudioScope;
        treatmentSelectedPlates?: number[];
        worktableTitle?: string;
        worktableSubtitle?: string;
        editorialTitleStyle?: import('./types').EditorialTitleStyle;
        biosemiotics?: any;
        tailorGuide?: any;
        brandLikeness?: boolean;
        brandLikenessOverlay?: BrandLikenessOverlayConfig | null;
        rawModeActive?: boolean;
        directiveProvenance?: any;
        studioConfig?: StudioSessionConfig;
        sessionProvenance?: StudioSessionProvenance;
        outputType?: StudioOutputType;
        editorialPresentation?: EditorialPresentation;
      }
    ) => {
      setGenerationError(null);
      setAppState(AppState.THINKING);
      const invocationRecord = createStudioInvocationRecord({
        text,
        mediaFiles,
        tone,
        options,
        fallbackUseSearch: useSearchGrounding,
      });
      const resolvedOptions = invocationRecord.options;
      setLastStudioInvocation(invocationRecord);
      try {
        setPreviousZineVariant(null);
        const rawContent = await createZine(text, mediaFiles, tone, profile, resolvedOptions);
        const ownerId = user?.uid || 'ghost_user';
        const resolvedPresentation = normalizeEditorialPresentation(
          options.editorialPresentation ||
            rawContent.editorialPresentation ||
            loadTailorPresentationDefault(ownerId)
        );
        const explicitTitle = options.worktableTitle?.trim();
        const explicitSubtitle = options.worktableSubtitle?.trim();
        const explicitTitleStyle = options.editorialTitleStyle;
        const resolvedTitle = explicitTitle || rawContent.title;
        const content = {
          ...rawContent,
          title: resolvedTitle,
          ...(explicitTitleStyle ? { editorialTitleStyle: explicitTitleStyle } : {}),
          ...(rawContent.coverComposite
            ? {
                coverComposite: {
                  ...rawContent.coverComposite,
                  ...(explicitTitleStyle ? { editorialTitleStyle: explicitTitleStyle } : {}),
                  titleHierarchy: {
                    ...rawContent.coverComposite.titleHierarchy,
                    mainTitle: resolvedTitle,
                    ...(explicitSubtitle ? { subtitle: explicitSubtitle } : {}),
                  },
                },
              }
            : {}),
          editorialPresentation: resolvedPresentation,
        };
        const neutralHandle = profile?.handle || 'subject_01';
        const id = await saveZineToProfile(
          ownerId,
          neutralHandle,
          profile?.photoURL,
          content,
          tone,
          undefined,
          options.deepThinking
        );
        setZineMetadata({
          id,
          userId: ownerId,
          userHandle: neutralHandle,
          userAvatar: profile?.photoURL,
          title: content.title,
          ...(explicitSubtitle ? { subtitle: explicitSubtitle } : {}),
          tone,
          coverImageUrl: content.coverMediaUrl || content.pages?.[0]?.originalMediaUrl || null,
          timestamp: Date.now(),
          likes: 0,
          lifecycleState: 'composing',
          revisionNumber: 1,
          editorialPresentation: resolvedPresentation,
          content,
          isDeepThinking: options.deepThinking,
          isPublic: false,
        });
        setAppState(AppState.REVEALED);
      } catch (e) {
        const mode = resolveGenerationMode(resolvedOptions);
        const formatted = formatGenerationFailureBanner(e, mode);
        console.warn('Mimi generation failed:', formatted);
        setGenerationError({
          ...formatted,
          source: 'studio',
          timestamp: Date.now(),
        });
        setAppState(AppState.IDLE);
      }
    },
    [user, profile, useSearchGrounding]
  );

  const handleRefineInStudio = useCallback((zine: ZineMetadata) => {
    try {
      localStorage.setItem(
        'mimi_pending_studio_refine',
        JSON.stringify({
          text: zine.content.seedPrompt || zine.title,
          tone: zine.tone,
          studioConfig: zine.content.studioConfig,
          materialReferences: zine.content.materialReferences || [],
          concordanceReferences: zine.content.concordanceReferences || [],
        })
      );
    } catch {}
    setViewMode('studio');
    setAppState(AppState.IDLE);
  }, []);

  const handleRegenerateZine = useCallback(
    async (currentZine: ZineMetadata) => {
      setGenerationError(null);
      setPreviousZineVariant(currentZine);
      setAppState(AppState.THINKING);
      const regenInvocation = buildRegenerateInvocationRecord({
        baseInvocation: lastStudioInvocation,
        currentZine,
        entropySeed: Date.now(),
      });
      const promptText = regenInvocation.text;
      const files = regenInvocation.mediaFiles;
      const tone = regenInvocation.tone;
      const resolvedOptions = regenInvocation.options;
      setLastStudioInvocation(regenInvocation);
      try {
        const rawContent = await createZine(promptText, files, tone, profile, resolvedOptions);
        const ownerId = user?.uid || 'ghost_user';
        const preservedPresentation = normalizeEditorialPresentation(
          currentZine.editorialPresentation ||
            currentZine.content.editorialPresentation ||
            loadTailorPresentationDefault(ownerId)
        );
        const content = {
          ...rawContent,
          editorialPresentation: preservedPresentation,
        };
        const neutralHandle = profile?.handle || 'subject_01';
        const id = await saveZineToProfile(
          ownerId,
          neutralHandle,
          profile?.photoURL,
          content,
          tone,
          undefined,
          resolvedOptions.deepThinking
        );
        setZineMetadata({
          id,
          userId: ownerId,
          userHandle: neutralHandle,
          userAvatar: profile?.photoURL,
          title: content.title,
          tone,
          coverImageUrl:
            content.coverMediaUrl || content.pages?.[0]?.originalMediaUrl || null,
          timestamp: Date.now(),
          likes: 0,
          lifecycleState: 'composing',
          revisionNumber: (currentZine.revisionNumber || 1) + 1,
          editorialPresentation: preservedPresentation,
          content,
          isDeepThinking: resolvedOptions.deepThinking,
          isPublic: false,
        });
        setAppState(AppState.REVEALED);
      } catch (e) {
        const mode = resolveGenerationMode(resolvedOptions);
        const formatted = formatGenerationFailureBanner(e, mode);
        console.warn('Regenerate failed; preserving existing issue:', formatted);
        setGenerationError({
          ...formatted,
          source: 'regenerate',
          timestamp: Date.now(),
        });
        setAppState(AppState.REVEALED);
      }
    },
    [lastStudioInvocation, profile, user]
  );

  const handleRetryGeneration = useCallback(() => {
    if (generationError?.source === 'regenerate' && zineMetadata) {
      handleRegenerateZine(zineMetadata);
      return;
    }
    if (lastStudioInvocation) {
      handleRefine(
        lastStudioInvocation.text,
        lastStudioInvocation.mediaFiles,
        lastStudioInvocation.tone,
        lastStudioInvocation.options
      );
    }
  }, [generationError, zineMetadata, lastStudioInvocation, handleRegenerateZine, handleRefine]);

  const handleCreateExplicitFallbackDraft = useCallback(async () => {
    const baseReq = lastStudioInvocation;
    const promptText =
      baseReq?.text || zineMetadata?.content.seedPrompt || zineMetadata?.title || 'Editorial Study';
    const files = baseReq?.mediaFiles || [];
    const tone = baseReq?.tone || zineMetadata?.tone || 'Chic';
    const opts = baseReq?.options || {
      studioConfig: zineMetadata?.content.studioConfig,
      sessionProvenance: zineMetadata?.content.sessionProvenance,
    };
    const rawContent = createExplicitFallbackDraft(promptText, files, tone, profile, {
      ...opts,
      fallbackReason: generationError?.message || 'User opened explicit local template draft',
    });
    const ownerId = user?.uid || 'ghost_user';
    const resolvedPresentation = normalizeEditorialPresentation(
      (opts as { editorialPresentation?: EditorialPresentation })?.editorialPresentation ||
        zineMetadata?.editorialPresentation ||
        loadTailorPresentationDefault(ownerId)
    );
    const content = {
      ...rawContent,
      editorialPresentation: resolvedPresentation,
    };
    const neutralHandle = profile?.handle || 'subject_01';
    const id = await saveZineToProfile(
      ownerId,
      neutralHandle,
      profile?.photoURL,
      content,
      tone,
      undefined,
      Boolean(opts?.deepThinking)
    );
    setGenerationError(null);
    setZineMetadata({
      id,
      userId: ownerId,
      userHandle: neutralHandle,
      userAvatar: profile?.photoURL,
      title: content.title,
      tone,
      coverImageUrl: content.coverMediaUrl || content.pages?.[0]?.originalMediaUrl || null,
      timestamp: Date.now(),
      likes: 0,
      lifecycleState: 'composing',
      revisionNumber: zineMetadata ? (zineMetadata.revisionNumber || 1) + 1 : 1,
      editorialPresentation: resolvedPresentation,
      content,
      isDeepThinking: Boolean(opts?.deepThinking),
      isPublic: false,
    });
    setAppState(AppState.REVEALED);
  }, [lastStudioInvocation, zineMetadata, profile, user, generationError]);

  const handleBeginContinuum = useCallback(
    (followUpPrompt: string, tone: ToneTag) => {
      handleRefine(followUpPrompt, [], tone, {
        deepThinking: true,
        driftLevel: 85,
      });
    },
    [handleRefine]
  );

  const handleLaunchScryWithSeed = useCallback((seed: string) => {
    setScrySeed(seed);
    setViewMode('scry');
    setAppState(AppState.IDLE);
  }, []);

  const navItems: { id: ViewMode; label: string; description: string; icon?: React.ReactNode }[] = [
    { id: 'dossier', label: 'DOSSIER', description: 'Living Taste Identity, Cultural Lineages, Dialectics & Provenance', icon: <BookOpen size={10} className="opacity-70" /> },
    { id: 'studio', label: 'STUDIO', description: 'Structural Reading, Royal Edict & Issue Binding' },
    { id: 'wardrobe', label: 'WARDROBE', description: 'Personal Garment Archive, Wear Ledger, CPW & Claim Provenance' },
    { id: 'the_edit', label: 'THE EDIT', description: 'Editorial Intelligence & Commerce Desk' },
    { id: 'tailor', label: 'TAILOR', description: 'Interactive Taste Calibration & Style DNA', icon: <Wand2 size={10} className="opacity-70" /> },
    { id: 'scry', label: 'SCRY', description: '6 Discovery Modes, Visual Directives & Provenance', icon: <Compass size={10} className="opacity-70" /> },
    { id: 'graph', label: 'GRAPH', description: '3D Spatial Constellation & 2D Taste Map', icon: <Network size={10} className="opacity-70" /> },
    { id: 'archive', label: 'STANDS & POCKET', description: 'Folders, Collection Intel, Anchors & Specimen Cabinet' },
    { id: 'mirror', label: 'MIRROR', description: '5-Part Contemplative Daily Synthesis', icon: <Eye size={10} className="opacity-70" /> },
    { id: 'darkroom', label: 'DARKROOM', description: 'Image Reading, Treatment Recipes & Sonic Decoupling' },
    { id: 'clique', label: 'PROSCENIUM', description: 'Public Exhibitions, Curated Works & Private Circles', icon: <Radio size={10} className="opacity-70" /> },
    { id: 'colophon', label: 'COLOPHON', description: 'Mimi, in Several Senses · Origin, Methodology & Chamber Guide', icon: <Feather size={10} className="opacity-70" /> },
  ];

  const uid = user?.uid || profile?.uid || 'ghost_user';
  const commandAnchors = isCommandOpen ? getLocalAnchors(uid).slice(0, 5) : [];
  const lastWorkspaceOwner = useRef<string | null>(null);
  useEffect(() => {
    if (userLoading) return;
    if (lastWorkspaceOwner.current && lastWorkspaceOwner.current !== uid) {
      setZineMetadata(null); setPreviousZineVariant(null); setAppState(AppState.IDLE);
    }
    lastWorkspaceOwner.current = uid;
  }, [uid, userLoading]);

  const commandVersions = isCommandOpen ? getLocalTasteVersions(uid).slice(0, 3) : [];
  const filteredNavItems = navItems.filter(
    (item) =>
      !commandQuery.trim() ||
      item.label.toLowerCase().includes(commandQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(commandQuery.toLowerCase())
  );

  const focusCommandKeywords =
    'focus view mode writing-first writing first center collapse rail hide footer distraction free';
  const focusCommandTokens = commandQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const focusCommandMatch =
    focusCommandTokens.length === 0 ||
    focusCommandTokens.every((token) => focusCommandKeywords.includes(token));

  return (
    <div
      data-focus-mode={isFocusMode ? 'true' : 'false'}
      className={`min-h-screen w-full bg-nous-base text-nous-text flex flex-col overflow-x-hidden transition-[padding] duration-300 ${
        showPinnedRailPadding ? 'lg:pl-[74px]' : ''
      }`}
    >
      <RibbonIndex
        activeView={viewMode}
        onSelectView={(v) => {
          setViewMode(v);
          setAppState(AppState.IDLE);
        }}
        isZenMode={isZenMode}
        isFocusMode={isFocusMode}
        isPinned={isRailPinned}
        canDockRail={canDockRail}
        onTogglePin={handleToggleRailPin}
      />
      <SonicDecouplingPlayer isActive={true} />
      <CuratorNote isOpen={isNoteOpen} onClose={() => setIsNoteOpen(false)} />
      <IdentityShareModal
        isOpen={isIdentityShareOpen}
        onClose={() => setIsIdentityShareOpen(false)}
        userHandle={profile?.handle || 'subject_01'}
        isSwan={profile?.isSwan ?? true}
        onOpenVault={() => {
          setViewMode('profile');
          setAppState(AppState.IDLE);
        }}
      />
      <SovereignEscapeModal
        isOpen={isSentinelOpen}
        onClose={() => setIsSentinelOpen(false)}
        shareTitle={zineMetadata?.title}
      />
      <SystemManualModal
        isOpen={isSystemManualOpen}
        onClose={() => setIsSystemManualOpen(false)}
      />
      <AddToHomeScreenModal
        isOpen={isAddToHomeScreenOpen}
        onClose={() => setIsAddToHomeScreenOpen(false)}
      />
      <FirstVisitInvitationModal
        isOpen={isFirstVisitOpen && !isOnboardingOpen && !isSentinelOpen}
        onStartEdition={handleStartFirstEdition}
        onDismissLater={handleDismissFirstVisit}
        onOpenCalibration={() => {
          handleDismissFirstVisit();
          setViewMode('tailor');
          setAppState(AppState.IDLE);
        }}
      />
      {isOnboardingOpen && <OnboardingModal onClose={() => setIsOnboardingOpen(false)} />}
      {appState === AppState.THINKING && <ElevatorLoader />}

      {/* Command Index Modal (Cmd+K / Quick Chamber & Artifact Switcher) */}
      {isCommandOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-24 px-4"
          onClick={() => setIsCommandOpen(false)}
        >
          <div
            className="w-full max-w-2xl mimi-modal-shell rounded-3xl p-5 sm:p-6 space-y-5 animate-in fade-in duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-nous-border pb-3.5">
              <MimiWordmark height={20} title={null} className="text-nous-text shrink-0" />
              <Search size={15} className="text-[#109E6C] shrink-0" />
              <input
                type="text"
                autoFocus
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (focusCommandMatch && commandQuery.trim().toLowerCase().includes('focus')) {
                      setIsFocusMode((prev) => !prev);
                      setIsCommandOpen(false);
                      setCommandQuery('');
                    } else if (filteredNavItems.length > 0) {
                      setViewMode(filteredNavItems[0].id);
                      setAppState(AppState.IDLE);
                      setIsCommandOpen(false);
                      setCommandQuery('');
                    } else if (focusCommandMatch) {
                      setIsFocusMode((prev) => !prev);
                      setIsCommandOpen(false);
                      setCommandQuery('');
                    }
                  }
                }}
                placeholder="Jump to chamber, toggle Focus mode, search anchors..."
                className="flex-1 bg-transparent font-serif italic text-xl text-nous-text outline-none focus:outline-none focus-visible:outline-none"
              />
              <button
                type="button"
                onClick={() => setIsCommandOpen(false)}
                className="p-1.5 rounded-full hover:bg-black/5 text-nous-subtle"
              >
                <X size={15} />
              </button>
            </div>

            {commandStatusMessage && (
              <div
                role="status"
                className="px-4 py-2.5 rounded-xl bg-[#E6F7F0] border border-[#109E6C]/40 text-[#0D7A53] font-mono text-[10px] flex items-center justify-between gap-2"
              >
                <span>{commandStatusMessage}</span>
                <button type="button" onClick={() => setCommandStatusMessage(null)}>
                  <X size={12} />
                </button>
              </div>
            )}

            <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
              {focusCommandMatch && (
                <div className="space-y-2">
                  <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle">
                    WORKSPACE MODES
                  </span>
                  <button
                    type="button"
                    data-testid="command-focus-mode-btn"
                    onClick={() => {
                      setIsFocusMode((prev) => !prev);
                      setIsCommandOpen(false);
                      setCommandQuery('');
                    }}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                      isFocusMode
                        ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-stone-900'
                        : 'bg-[#FAF8F5] dark:bg-stone-900/70 border-nous-border hover:border-[#109E6C] text-nous-text'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-sans text-[10px] font-bold uppercase tracking-[0.2em]">
                          {isFocusMode ? 'EXIT FOCUS VIEW MODE' : 'ENTER FOCUS VIEW MODE'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-mono text-[8.5px] uppercase tracking-wider ${
                            isFocusMode
                              ? 'bg-[#109E6C] text-white font-bold'
                              : 'bg-white dark:bg-stone-800 border border-nous-border text-nous-subtle'
                          }`}
                        >
                          {isFocusMode ? 'Active · ⌘⇧F' : '⌘⇧F'}
                        </span>
                      </div>
                      <p
                        className={`font-serif italic text-xs mt-0.5 ${
                          isFocusMode ? 'text-white/80 dark:text-stone-600' : 'text-nous-subtle'
                        }`}
                      >
                        Collapse navigation rail, hide footer &amp; center active chamber for writing-first clarity.
                      </p>
                    </div>
                    <ArrowRight size={14} className="shrink-0 opacity-70" />
                  </button>
                </div>
              )}

              <div className="space-y-2">
                <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle">
                  EDITORIAL CHAMBERS ({filteredNavItems.length}) — RIGHT-CLICK OR [⋯] FOR OPTIONS
                </span>
                <div className="grid sm:grid-cols-2 gap-2">
                  {filteredNavItems.map((item) => {
                    const active = viewMode === item.id && appState === AppState.IDLE;
                    const isContextOpen = contextMenuTargetId === item.id;
                    return (
                      <div key={item.id} className="relative">
                        <div
                          className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                            active
                              ? 'bg-[#E6F7F0] dark:bg-emerald-950/60 border-[#109E6C] text-[#0D7A53] dark:text-emerald-300'
                              : 'bg-nous-surface border-nous-border hover:border-nous-text'
                          }`}
                          onClick={() => {
                            setViewMode(item.id);
                            setAppState(AppState.IDLE);
                            setIsCommandOpen(false);
                            setCommandQuery('');
                          }}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-sans text-[10px] font-semibold uppercase tracking-[0.2em] truncate">
                              {item.label}
                            </div>
                            <div className="font-serif italic text-xs text-nous-subtle line-clamp-1">
                              {item.description}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setContextMenuTargetId(isContextOpen ? null : item.id)}
                              aria-label="Result Options"
                              className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-nous-subtle transition-colors cursor-pointer"
                            >
                              <MoreVertical size={14} />
                            </button>
                            <ArrowRight size={13} className="shrink-0 opacity-60" />
                          </div>
                        </div>

                        {/* Context Menu Dropdown */}
                        {isContextOpen && (
                          <div className="absolute right-2 top-14 z-50 w-48 rounded-2xl bg-white dark:bg-zinc-900 border border-nous-border shadow-xl p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-100">
                            <button
                              type="button"
                              onClick={() => {
                                setContextMenuTargetId(null);
                                localStorage.setItem(`mimi_pinned_${item.id}`, 'true');
                                setCommandStatusMessage(`Pinned "${item.label}" to Dashboard.`);
                              }}
                              className="w-full px-3 py-2 rounded-xl text-left font-mono text-[10px] uppercase tracking-wider text-nous-text hover:bg-[#E6F7F0] hover:text-[#0D7A53] flex items-center gap-2 transition-colors cursor-pointer"
                            >
                              <Pin size={12} className="text-[#109E6C]" />
                              <span>Pin to Dashboard</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setContextMenuTargetId(null);
                                const url = `${window.location.origin}/#chamber=${item.id}`;
                                navigator.clipboard.writeText(url);
                                setCommandStatusMessage(`Copied link for "${item.label}" to clipboard.`);
                              }}
                              className="w-full px-3 py-2 rounded-xl text-left font-mono text-[10px] uppercase tracking-wider text-nous-text hover:bg-[#E6F7F0] hover:text-[#0D7A53] flex items-center gap-2 transition-colors cursor-pointer"
                            >
                              <Copy size={12} className="text-[#109E6C]" />
                              <span>Copy Link</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setContextMenuTargetId(null);
                                const publicUrl = `${window.location.origin}/s/pub_${Math.random().toString(36).substring(2, 8)}/${encodeURIComponent(item.id)}`;
                                navigator.clipboard.writeText(publicUrl);
                                setCommandStatusMessage(`Generated & copied public URL for "${item.label}".`);
                              }}
                              className="w-full px-3 py-2 rounded-xl text-left font-mono text-[10px] uppercase tracking-wider text-nous-text hover:bg-[#E6F7F0] hover:text-[#0D7A53] flex items-center gap-2 transition-colors cursor-pointer"
                            >
                              <Share2 size={12} className="text-[#109E6C]" />
                              <span>Share via Web</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setContextMenuTargetId(null);
                                const targetUid = user?.uid || 'ghost_user';
                                const res = savePocketItemLocally(
                                  {
                                    id: `pocket_cmd_${Date.now()}`,
                                    userId: targetUid,
                                    type: 'zine_card',
                                    savedAt: Date.now(),
                                    content: {
                                      zineTitle: item.label,
                                      zineArchetype: item.description,
                                    },
                                  },
                                  targetUid
                                );
                                if (!res.ok) {
                                  setCommandStatusMessage(
                                    `Storage failure (${res.error?.reason || 'write_failed'}): previous Pocket items retained.`
                                  );
                                  return;
                                }
                                setCommandStatusMessage(`Added "${item.label}" to Archive (Pocket).`);
                              }}
                              className="w-full px-3 py-2 rounded-xl text-left font-mono text-[10px] uppercase tracking-wider text-nous-text hover:bg-[#E6F7F0] hover:text-[#0D7A53] flex items-center gap-2 transition-colors cursor-pointer"
                            >
                              <Archive size={12} className="text-[#109E6C]" />
                              <span>Add to Archive</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {commandAnchors.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-nous-border">
                  <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle">
                    ACTIVE SEMANTIC ANCHORS — CLICK TO SCRY LINEAGE
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {commandAnchors.map((anc) => (
                      <button
                        key={anc.id}
                        type="button"
                        onClick={() => {
                          setIsCommandOpen(false);
                          handleLaunchScryWithSeed(anc.label);
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-[#E6F7F0] dark:bg-emerald-950/60 border border-[#109E6C]/35 text-[#0D7A53] dark:text-emerald-300 font-serif italic text-sm flex items-center gap-1.5 hover:bg-[#109E6C] hover:text-white transition-colors"
                      >
                        <Compass size={11} />
                        <span>{anc.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {commandVersions.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-nous-border">
                  <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle">
                    CALIBRATED STYLE DNA VERSIONS
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {commandVersions.map((ver) => (
                      <button
                        key={ver.id}
                        type="button"
                        onClick={() => {
                          setIsCommandOpen(false);
                          setViewMode('tailor');
                          setAppState(AppState.IDLE);
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-nous-surface border border-nous-border text-nous-text font-mono text-[10px] uppercase tracking-wider hover:border-[#109E6C]"
                      >
                        V{ver.versionNumber} · {ver.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Folio Editorial Navigation Header */}
      <div
        className={`sticky top-0 z-50 transition-all duration-500 ease-in-out ${
          isZenMode ? 'opacity-0 pointer-events-none -translate-y-6 h-0 overflow-hidden' : 'opacity-100 h-auto'
        }`}
      >
        <FolioHeader
          activeView={viewMode}
          onSelectView={(v) => {
            setViewMode(v);
            setAppState(AppState.IDLE);
          }}
          userHandle={profile?.handle || 'subject_01'}
          isSwan={profile?.isSwan ?? true}
          onOpenCommand={() => setIsCommandOpen(true)}
          onOpenIdentityShare={() => setIsIdentityShareOpen(true)}
          onOpenSentinel={() => setIsSentinelOpen(true)}
          onOpenCuratorNote={() => setIsNoteOpen(true)}
          onOpenOnboarding={() => setIsOnboardingOpen(true)}
          onOpenSystemManual={() => setIsSystemManualOpen(true)}
          onResetAppState={() => setAppState(AppState.IDLE)}
          onToggleZenMode={() => setIsZenMode((prev) => !prev)}
          isZenMode={isZenMode}
          isRailPinned={isRailPinned}
          canDockRail={canDockRail}
          onTogglePinRail={handleToggleRailPin}
          onOpenPatronageModal={() => setPatronageModalState({ open: true, tab: 'plans' })}
        />
      </div>

      <RecordSaveStatus />

      {/* Main Content Area */}
      <main
        className={`relative flex-1 transition-all duration-500 ease-in-out ${
          isFocusMode ? 'flex flex-col items-center justify-center pt-4 pb-20 sm:pt-8 sm:pb-16' : ''
        }`}
      >
        <div
          className={`w-full transition-all duration-500 ease-in-out ${
            isFocusMode ? 'max-w-4xl mx-auto' : ''
          }`}
        >
        {isFocusMode && !isZenMode && (
          <FocusPomodoroTimer onStatusChange={handleFocusTimerStatusChange} />
        )}
        {userLoading ? (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 xl:px-14 py-6">
            <ContinuumPrelude
              prelude={ContinuumAdapter.adapt({
                sessionPersistence: { ready: false, started: true },
                reducedMotion:
                  typeof window !== 'undefined' &&
                  typeof window.matchMedia === 'function' &&
                  window.matchMedia('(prefers-reduced-motion: reduce)').matches,
              })}
            />
          </div>
        ) : appState === AppState.REVEALED && zineMetadata ? (
          <AnalysisDisplay
            key={zineMetadata.id}
            metadata={zineMetadata}
            previousVariant={previousZineVariant}
            onReset={() => setAppState(AppState.IDLE)}
            onRefineInStudio={handleRefineInStudio}
            onRegenerateZine={handleRegenerateZine}
            onOpenSovereignModal={() => setPatronageModalState({ open: true, tab: 'plans' })}
            onBeginContinuum={handleBeginContinuum}
            onLaunchScry={handleLaunchScryWithSeed}
            generationError={generationError}
            onRetryGeneration={handleRetryGeneration}
            onCreateFallbackDraft={handleCreateExplicitFallbackDraft}
            onDismissGenerationError={() => setGenerationError(null)}
          />
        ) : (
          <div>
            {viewMode === 'dossier' && (
              <AestheticDossier
                onApplyToStudio={() => {
                  setViewMode('studio');
                }}
                onExploreInScry={handleLaunchScryWithSeed}
                onOpenTailor={() => setViewMode('tailor')}
                onOpenPocket={() => setViewMode('archive')}
              />
            )}
            {viewMode === 'studio' && (
              <InputStudio
                    key={uid}
                openPocketPicker={pocketPickerRequested}
                onConsumePocketPickerRequest={() => setPocketPickerRequested(false)}
                onRefine={handleRefine}
                isThinking={appState === AppState.THINKING}
                onOpenTailor={() => setViewMode('tailor')}
                onOpenAnchors={() => setViewMode('archive')}
                onOpenScry={(seedQuery) => handleLaunchScryWithSeed(seedQuery || '')}
                onOpenDossier={() => setViewMode('dossier')}
                isFocusMode={isFocusMode}
                generationError={generationError}
                onRetryGeneration={handleRetryGeneration}
                onCreateFallbackDraft={handleCreateExplicitFallbackDraft}
                onDismissGenerationError={() => setGenerationError(null)}
                initialTreatment={pendingStudioTreatment}
                onConsumeInitialTreatment={() => setPendingStudioTreatment(null)}
              />
            )}
            {viewMode === 'tailor' && (
              userLoading ? (
                <p role="status">Loading your Tailor profile…</p>
              ) : (
                <TailorChamber
                  key={user?.uid}
                  onApplyToStudio={() => setViewMode('studio')}
                  onOpenScry={() => setViewMode('scry')}
                  incomingPocketHandoff={
                    activePocketHandoff?.targetChamber === 'tailor'
                      ? activePocketHandoff
                      : null
                  }
                  onClearPocketHandoff={() => setActivePocketHandoff(null)}
                />
              )
            )}
            {viewMode === 'scry' && (
              <ScryChamber
                initialQuery={scrySeed}
                onOpenTasteGraph={() => setViewMode('graph')}
                onSeedStudioPrompt={(promptText) => {
                  try {
                    localStorage.setItem('mimi_pending_studio_prompt', promptText);
                  } catch {}
                  setViewMode('studio');
                  setAppState(AppState.IDLE);
                  window.dispatchEvent(
                    new CustomEvent('mimi:bridge-to-studio', {
                      detail: { promptText },
                    })
                  );
                }}
              />
            )}
            {viewMode === 'graph' && (
              <TasteGraphChamber
                onExploreInScry={handleLaunchScryWithSeed}
                incomingPocketHandoff={
                  activePocketHandoff?.targetChamber === 'taste_graph'
                    ? activePocketHandoff
                    : null
                }
                onClearPocketHandoff={() => setActivePocketHandoff(null)}
                onCreateBriefInStudio={(promptText) => {
                  try {
                    sessionStorage.setItem(
                      'mimi_pending_studio_prompt',
                      JSON.stringify({ promptText, timestamp: Date.now() })
                    );
                  } catch {}
                  setViewMode('studio');
                  setAppState(AppState.IDLE);
                  window.dispatchEvent(
                    new CustomEvent('mimi:bridge-to-studio', {
                      detail: { promptText },
                    })
                  );
                }}
              />
            )}
            {(viewMode === 'clique' || (viewMode as any) === 'proscenium') && (
              <ProsceniumView
                initialTab={prosceniumTab}
                onSelectZine={(z) => {
                  setZineMetadata(z);
                  setAppState(AppState.REVEALED);
                }}
                onOpenCanonicalReader={(slug) => {
                  if (typeof window !== 'undefined') {
                    window.history.pushState({}, '', buildCanonicalZinePath(slug));
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }
                }}
                onBridgeToStudio={(payload, mode) => {
                  const header =
                    mode === 'zine'
                      ? `[Zine Reference · Seasonal Intelligence ${payload.editionLabel}]`
                      : `[Studio Direction · Seasonal Intelligence ${payload.editionLabel}]`;
                  const promptText = `${header}\nActive Current: ${payload.activeCurrentTitle}\nCuratorial Mandate: ${payload.mandateProposition}\nApplication: ${payload.applicationNote}${
                    payload.semioticTerms.length > 0
                      ? `\nSemiotic Register: ${payload.semioticTerms.join(', ')}`
                      : ''
                  }`;
                  try {
                    localStorage.setItem('mimi_pending_studio_prompt', promptText);
                  } catch {}
                  setViewMode('studio');
                  setAppState(AppState.IDLE);
                  window.dispatchEvent(
                    new CustomEvent('mimi:bridge-to-studio', {
                      detail: { promptText },
                    })
                  );
                }}
                onBridgeToDarkroom={(recipe) => {
                  setPendingStudioTreatment(recipe);
                  setViewMode('darkroom');
                  setAppState(AppState.IDLE);
                }}
                onBridgeToScry={handleLaunchScryWithSeed}
              />
            )}
            {viewMode === 'archive' && (
              <ArchiveView
                onComposeInStudio={() => {
                  setPocketPickerRequested(true);
                  setViewMode('studio');
                  setAppState(AppState.IDLE);
                }}
                onDevelopInDarkroom={(item?: PocketItem) => {
                  setActivePocketHandoff(
                    item
                      ? buildPocketObjectHandoff(item, 'darkroom', user?.uid || profile?.uid || 'ghost_user')
                      : null
                  );
                  setViewMode('darkroom');
                  setAppState(AppState.IDLE);
                }}
                onInspectInTasteGraph={(item?: PocketItem) => {
                  setActivePocketHandoff(
                    item
                      ? buildPocketObjectHandoff(item, 'taste_graph', user?.uid || profile?.uid || 'ghost_user')
                      : null
                  );
                  setViewMode('graph');
                  setAppState(AppState.IDLE);
                }}
                onCalibrateInTailor={(item?: PocketItem) => {
                  setActivePocketHandoff(
                    item
                      ? buildPocketObjectHandoff(item, 'tailor', user?.uid || profile?.uid || 'ghost_user')
                      : null
                  );
                  setViewMode('tailor');
                  setAppState(AppState.IDLE);
                }}
                onSelectZine={(z) => {
                  setZineMetadata(z);
                  setAppState(AppState.REVEALED);
                }}
                onLaunchScry={handleLaunchScryWithSeed}
              />
            )}
            {viewMode === 'mirror' && (
              <ObsidianMirror
                onExploreInScry={handleLaunchScryWithSeed}
                onOpenArticle={(slug) => {
                  if (typeof window !== 'undefined') {
                    window.history.pushState({}, '', buildCanonicalZinePath(slug));
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }
                }}
                onNavigateChamber={(chamber) => {
                  if (chamber === 'proscenium') {
                    setViewMode('clique');
                  } else {
                    setViewMode(chamber);
                  }
                }}
              />
            )}
            {viewMode === 'darkroom' && (
              <DarkroomView
                incomingPocketHandoff={
                  activePocketHandoff?.targetChamber === 'darkroom'
                    ? activePocketHandoff
                    : null
                }
                onClearPocketHandoff={() => setActivePocketHandoff(null)}
                onUseTreatmentInStudio={(recipe) => {
                  setPendingStudioTreatment(recipe);
                  setViewMode('studio');
                  setAppState(AppState.IDLE);
                }}
              />
            )}
            {viewMode === 'salon' && <CuratorialSalon key={uid} />}
            {viewMode === 'the_edit' && !userLoading && (
              <TheEditChamber
                key={uid}
                onSendEditToStudio={(editRef, promptSeed) => {
                  try {
                    localStorage.setItem(
                      'mimi_pending_studio_material_refs',
                      JSON.stringify([editRef])
                    );
                    if (promptSeed) {
                      localStorage.setItem('mimi_pending_studio_prompt', promptSeed);
                    }
                  } catch {}
                  setViewMode('studio');
                  setAppState(AppState.IDLE);
                  window.dispatchEvent(
                    new CustomEvent('mimi:bridge-to-studio', {
                      detail: {
                        materialReferences: [editRef],
                        promptText: promptSeed,
                      },
                    })
                  );
                }}
              />
            )}
            {viewMode === 'wardrobe' && !userLoading && (
              <WardrobeChamber
                key={uid}
                onSendToTheEdit={() => setViewMode('the_edit')}
                onOpenProscenium={(tab) => {
                  setProsceniumTab(tab || 'circulation');
                  setViewMode('clique');
                }}
                onSendToStudio={(items) => {
                  const refs = (items || []).map((w) => ({
                    referenceId: `mref_w_${w.id}_${Date.now().toString(36)}`,
                    sourceType: 'wardrobe_item' as const,
                    sourceId: w.id,
                    sourceVersion: w.version || 1,
                    displayLabel: w.title,
                    intent: 'material' as const,
                    fidelity: 'interpretive' as const,
                    includeImages: false,
                    includeMetadata: true,
                    includeCommentary: Boolean(w.userCommentary || w.stylingNotes),
                    publicationPermission: Boolean(
                      w.publicationAuthorized || w.visibility === 'public'
                    ),
                  }));
                  try {
                    if (refs.length > 0) {
                      localStorage.setItem(
                        'mimi_pending_studio_material_refs',
                        JSON.stringify(refs)
                      );
                    }
                  } catch {}
                  setViewMode('studio');
                  setAppState(AppState.IDLE);
                  if (refs.length > 0) {
                    window.dispatchEvent(
                      new CustomEvent('mimi:bridge-to-studio', {
                        detail: { materialReferences: refs },
                      })
                    );
                  }
                }}
              />
            )}
            {viewMode === 'profile' && (userLoading ? <p role="status">Loading your account…</p> : <UserProfileView key={user?.uid} />)}
            {viewMode === 'shadow_memory' && (
              <ShadowMemoryView
                onExploreInScry={handleLaunchScryWithSeed}
                onSelectView={setViewMode}
              />
            )}
            {viewMode === 'colophon' && (
              <ColophonChamber
                onSelectView={(v) => {
                  setViewMode(v);
                  setAppState(AppState.IDLE);
                }}
                onOpenPatronageModal={(tab = 'plans') =>
                  setPatronageModalState({ open: true, tab })
                }
              />
            )}
          </div>
        )}
        </div>
      </main>

      {/* Global Soundcheck Audio Session Controller */}
      <AudioSessionController sourceId="app_global" variant="floating" />

      {/* Institutional Sub-Footer (Hidden in Zen Mode & Focus Mode) */}
      {!(isZenMode || isFocusMode) && (
      <div className="no-print transition-all duration-500 ease-in-out opacity-100 translate-y-0 h-auto">
        <footer
          data-testid="app-footer"
          className="border-t border-nous-border/60 text-nous-subtle"
        >
          {/* Mobile Editorial Colophon Footer */}
          <div className="md:hidden px-6 pt-6 pb-14 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <MimiWordmark height={18} title="Mimi::you" className="text-nous-text opacity-90 shrink-0" />
                <span className="h-3.5 w-px bg-nous-border/80 shrink-0" aria-hidden="true" />
                <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle truncate">
                  Editorial Desk
                </span>
              </div>
              <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle/75 tabular-nums shrink-0">
                v1.0
              </span>
            </div>

            <nav
              aria-label="Footer navigation"
              className="grid grid-cols-2 gap-x-6 gap-y-1 pt-4 border-t border-nous-border/40 font-mono text-[10px] uppercase tracking-[0.14em]"
            >
              <button
                type="button"
                onClick={() => setIsMenuOpen(true)}
                className="py-2 text-left text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                Directory
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('colophon');
                  setAppState(AppState.IDLE);
                }}
                className="py-2 text-left text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                Colophon
              </button>
              <button
                type="button"
                data-testid="footer-curator-note-mobile"
                onClick={() => setIsNoteOpen(true)}
                className="py-2 text-left text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                Curator’s Note
              </button>
              <button
                type="button"
                onClick={() => setIsFirstVisitOpen(true)}
                className="py-2 text-left text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                How Mimi Works
              </button>
              <button
                type="button"
                onClick={() => setPatronageModalState({ open: true, tab: 'plans' })}
                className="py-2 text-left text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                Patronage
              </button>
              <button
                type="button"
                onClick={() => setIsAddToHomeScreenOpen(true)}
                className="py-2 text-left text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                Home Screen
              </button>
            </nav>
          </div>

          {/* Desktop Editorial Footer */}
          <div className="hidden md:flex items-center justify-between gap-6 px-8 lg:px-12 py-5 text-[10px] font-mono uppercase tracking-[0.15em]">
            <div className="flex items-center gap-3 shrink-0">
              <MimiWordmark height={18} title="Mimi::you" className="text-nous-text opacity-85 shrink-0" />
              <span className="h-3.5 w-px bg-nous-border/80 shrink-0" aria-hidden="true" />
              <span className="text-nous-subtle/90 whitespace-nowrap">
                Taste Intelligence &amp; Editorial Desk · v1.0
              </span>
            </div>

            <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-end gap-x-5 gap-y-2">
              <button
                type="button"
                onClick={() => setIsMenuOpen(true)}
                className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                Directory
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('colophon');
                  setAppState(AppState.IDLE);
                }}
                className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                Colophon
              </button>
              <button
                type="button"
                onClick={() => setViewMode('dossier')}
                className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                Dossier
              </button>
              <button
                type="button"
                onClick={() => setViewMode('tailor')}
                className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                Tailor
              </button>
              <button
                type="button"
                onClick={() => setViewMode('scry')}
                className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                Scry
              </button>
              <button
                type="button"
                onClick={() => setIsIdentityShareOpen(true)}
                className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                Share
              </button>
              <button
                type="button"
                data-testid="footer-curator-note-desktop"
                onClick={() => setIsNoteOpen(true)}
                className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                Curator’s Note
              </button>
              <button
                type="button"
                onClick={() => setIsFirstVisitOpen(true)}
                className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                How Mimi Works
              </button>
              <button
                type="button"
                onClick={() => setPatronageModalState({ open: true, tab: 'plans' })}
                className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                Patronage
              </button>
              <button
                type="button"
                onClick={() => setIsAddToHomeScreenOpen(true)}
                className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
              >
                Home Screen
              </button>
              <span className="text-[#109E6C] font-semibold whitespace-nowrap">
                Zen (⌘⇧Z)
              </span>
            </nav>
          </div>
        </footer>
      </div>
      )}

      {/* Floating Focus Mode Exit Pill when Focus Mode Active */}
      {isFocusMode && !isZenMode && (
        <div className="fixed bottom-5 right-5 z-50 animate-in fade-in zoom-in-95 duration-200">
          <button
            type="button"
            data-testid="exit-focus-mode-btn"
            onClick={() => setIsFocusMode(false)}
            className="px-4 py-2 rounded-full bg-white/95 dark:bg-[#161514]/95 border border-nous-border hover:border-[#109E6C] shadow-lg backdrop-blur-md text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer tabular-nums"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#109E6C]" />
            <span>
              {focusTimerSummary &&
              (focusTimerSummary.status === 'running' ||
                focusTimerSummary.status === 'paused' ||
                focusTimerSummary.status === 'completed')
                ? `${
                    focusTimerSummary.status === 'completed'
                      ? 'Complete'
                      : focusTimerSummary.formattedTime
                  } · Focus · Exit (Esc)`
                : 'Focus Mode · Exit (Esc)'}
            </span>
          </button>
        </div>
      )}

      {/* Floating Zen Mode Exit Pill when Zen Mode Active */}
      {isZenMode && (
        <div className="fixed top-6 right-6 z-50 animate-in fade-in zoom-in-95 duration-300">
          <button
            type="button"
            onClick={() => setIsZenMode(false)}
            className="px-4 py-2.5 rounded-full bg-nous-surface/90 border border-[#109E6C]/50 shadow-2xl backdrop-blur-md text-nous-text font-mono text-xs uppercase tracking-wider flex items-center gap-2.5 hover:border-[#109E6C] hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/80 transition-all cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-[#109E6C] animate-pulse" />
            <span>Exit Zen Mode (Esc / ⌘⇧Z)</span>
          </button>
        </div>
      )}

      {!isFocusMode && !isZenMode && (
        <PocketEditionInstallStrip
          activeAfterReveal={appState === AppState.REVEALED}
          onOpenInstallGuide={() => setIsAddToHomeScreenOpen(true)}
        />
      )}

      {/* Patronage, Proscenium & Mimi Key Modal */}
      <MembershipUpgradeModal
        isOpen={patronageModalState.open}
        initialTab={patronageModalState.tab}
        onClose={() => setPatronageModalState((prev) => ({ ...prev, open: false }))}
        onOpenKeyVault={() => {
          setViewMode('profile');
          setAppState(AppState.IDLE);
        }}
      />

      {/* Navigation Directory Drawer (Absolute Top-Level Overlay) */}
      <NavigationMenu
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        activeView={viewMode}
        onSelectView={(v) => {
          setViewMode(v);
          setAppState(AppState.IDLE);
        }}
        onOpenIdentityShare={() => setIsIdentityShareOpen(true)}
        onOpenSentinel={() => setIsSentinelOpen(true)}
        onOpenCuratorNote={() => setIsNoteOpen(true)}
        onOpenHowMimiWorks={() => setIsFirstVisitOpen(true)}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
        onOpenSystemManual={() => setIsSystemManualOpen(true)}
        onOpenAddToHomeScreen={() => setIsAddToHomeScreenOpen(true)}
        userHandle={profile?.handle || 'subject_01'}
        isRailPinned={isRailPinned}
        canDockRail={canDockRail}
        onTogglePinRail={handleToggleRailPin}
      />
    </div>
  );
};

const AppRoutes: React.FC = () => {
  const [hashRoute, setHashRoute] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.hash : ''
  );
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : ''
  );
  const [searchQuery, setSearchQuery] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.search : ''
  );

  useEffect(() => {
    const syncLocation = () => {
      setHashRoute(window.location.hash);
      setPathname(window.location.pathname);
      setSearchQuery(window.location.search);
    };
    window.addEventListener('hashchange', syncLocation);
    window.addEventListener('popstate', syncLocation);
    return () => {
      window.removeEventListener('hashchange', syncLocation);
      window.removeEventListener('popstate', syncLocation);
    };
  }, []);

  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(searchQuery) : null;

  if (pathname.startsWith('/embed/edit/')) {
    const token = pathname.replace('/embed/edit/', '').split('/')[0] || '';
    return <StandaloneEmbedView token={token} />;
  }

  const publishedToken =
    pathname.startsWith('/z/')
      ? pathname.replace('/z/', '').split('/')[0]
      : pathname.startsWith('/s/')
      ? pathname.replace('/s/', '').split('/')[0]
      : hashRoute.startsWith('#zine/')
      ? hashRoute.replace('#zine/', '').split('?')[0]
      : searchParams?.get('zine') || '';

  if (publishedToken) {
    return (
      <PublishedZineReader
        slugOrToken={publishedToken}
        onNavigateToSlug={(slug) => {
          if (typeof window !== 'undefined') {
            window.location.hash = '';
            window.history.pushState({}, '', buildCanonicalZinePath(slug));
            window.dispatchEvent(new PopStateEvent('popstate'));
          }
        }}
        onOpenFieldGuide={() => {
          if (typeof window !== 'undefined') {
            window.location.hash = '';
            window.history.pushState({}, '', '/field-guide');
            window.dispatchEvent(new PopStateEvent('popstate'));
          }
        }}
        onExitReader={() => {
          if (typeof window !== 'undefined') {
            window.location.hash = '';
            if (pathname.startsWith('/z/') || pathname.startsWith('/s/')) {
              window.history.pushState({}, '', '/');
            }
            setPathname('/');
            setHashRoute('');
          }
        }}
      />
    );
  }

  return <MainApp />;
};

export default function App() {
  return (
    <ThemeProvider>
      <UserProvider>
        <AppRoutes />
        <PngExportSheet />
        <PdfExportSheet />
      </UserProvider>
    </ThemeProvider>
  );
}


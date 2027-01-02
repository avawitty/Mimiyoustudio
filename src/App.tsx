import { RecordSaveStatus } from './components/RecordSaveStatus';
import { CorpsCornerWidget } from './components/CorpsCornerWidget';
import { OfflineDraftBanner } from './components/OfflineDraftBanner';
import { LiveTranslationProvider, useLiveTranslation } from './contexts/LiveTranslationContext';
import React, { Suspense, lazy, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import type { ScryInquiryContext } from './types/aestheticIntelligence';
import { savePendingScryInquiryContext } from './utils/intelligencePrivacy';
import {
  COLOPHON_SEO_META,
  FIELD_GUIDE_SEO_META,
  PUBLIC_KNOWLEDGE_ORIGIN,
} from './data/publicKnowledgeRegistry';
import {
  buildColophonJsonLd,
  buildFieldGuideIndexJsonLd,
  serializeJsonLdSafe,
} from './utils/publicKnowledgeRenderer';
import {
  AppState,
  BrandLikenessOverlayConfig,
  ContinuumBridgeLineage,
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
  buildPendingContinuumBridgeFromZine,
  compileContinuumBridgeLineage,
  stagePendingContinuumBridge,
} from './utils/continuumBridge';
import { saveZineLocally } from './services/localArchive';
import {
  PocketObjectHandoff,
  buildPocketObjectHandoff,
} from './utils/interiorContinuity';
import {
  buildRegenerateInvocationRecord,
  createStudioInvocationRecord,
} from './utils/brandLikeness';
import type { MediaFile } from './services/geminiService';
import {
  formatGenerationFailureBanner,
  resolveGenerationMode,
} from './utils/generationConfig';
import {
  EditorialPresentation,
  loadTailorPresentationDefault,
  normalizeEditorialPresentation,
} from './utils/editorialPresentation';
import { isCloudUser, saveZineToProfile } from './services/firebase';
import { fetchCompleteIssues } from './services/workspaceRecords';
import {
  OPEN_ZINE_EDITOR_EVENT,
  PENDING_OPEN_ZINE_ID_KEY,
} from './utils/dollPassportIssueSave';
import { ElevatorLoader } from './components/ElevatorLoader';
import { UserProvider, useUser } from './contexts/UserContext';
import { ThemeProvider, useTheme, PALETTES } from './contexts/ThemeContext';
import type { ProsceniumTab } from './components/ProsceniumView';
import { MimiSocialLinks } from './components/MimiSocialLinks';
import { FooterProvenanceIndicator } from './components/FooterProvenanceIndicator';
import { FooterVoiceTranslatorToggle } from './components/FooterVoiceTranslatorToggle';
import { PocketEditionInstallStrip } from './components/PocketEditionInstallStrip';
import { PorcelainCardQuickActions } from './components/PorcelainCardQuickActions';
import { shouldShowSentinelOnMount } from './utils/browserDetection';
import {
  clearBrowserCachesAndServiceWorkers,
  exitSafeBootMode,
  isConstrainedMobileBrowser,
  isSafeBootMode,
  resetBootWatchdog,
} from './utils/mobileRuntime';
import {
  ensureEditorialFontsLoaded,
  scheduleIdleEditorialFontsOnDesktop,
} from './utils/editorialFontLoader';
import {
  detectAuthoredZinesInStorage,
  markFirstVisitInvitationSeen,
  readFirstVisitSeenFlag,
  requestFocusStudioPrompt,
  shouldShowFirstVisitInvitation,
} from './utils/firstVisitInvitation';
import { NavigationMenu, ViewMode } from './components/NavigationMenu';
import {
  getCanonicalChamberPath,
  isPublishedOrStandalonePath,
  resolveChamberFromLocation,
} from './utils/chamberRoutes';
import {
  parsePrefilledStudioParams,
  recordStudioRemixMilestone,
  stageStudioZineAttribution,
} from './utils/zineFeedPrompt';
import { FolioHeader } from './components/FolioHeader';
import { RibbonIndex } from './components/RibbonIndex';
import {
  getLocalAnchors,
  getLocalPocket,
  getLocalTasteVersions,
  getLocalZines,
  buildCanonicalZinePath,
  savePocketItemLocally,
} from './services/localArchive';
import { SonicDecouplingPlayer } from './components/SonicDecouplingPlayer';
import { MimiWordmark } from './components/MimiWordmark';
import { AudioSessionController } from './components/AudioSessionController';
import { FocusPomodoroTimer } from './components/FocusPomodoroTimer';
import { StorageHygieneBanner } from './components/StorageHygieneBanner';
import { AppErrorBoundary } from './components/AppErrorBoundary';

let initialDevViteHashPromise: Promise<string> | null = null;

function readServerDevViteHash(): Promise<string> {
  if (!import.meta.env.DEV || typeof window === 'undefined') {
    return Promise.resolve('');
  }
  return fetch('/__mimi_dev_vite_hash', { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => (typeof data?.browserHash === 'string' ? data.browserHash.trim() : ''))
    .catch(() => '');
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
  initialDevViteHashPromise = readServerDevViteHash();
}

const MODULE_FETCH_ERROR_REGEX =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk [\w-]+ failed/i;

const MODULE_RECOVERY_RELOAD_KEY = 'mimi_module_recovery_reload_ts';

function tryThrottledModuleReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const lastReload = Number(window.sessionStorage.getItem(MODULE_RECOVERY_RELOAD_KEY) || '0');
    const now = Date.now();
    if (now - lastReload > 10_000) {
      window.sessionStorage.setItem(MODULE_RECOVERY_RELOAD_KEY, String(now));
      resetBootWatchdog();
      window.location.reload();
      return true;
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
  return false;
}

function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
  devRetryTarget?: { path: string; exportName?: string }
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    if (import.meta.env.DEV && initialDevViteHashPromise) {
      const [bootHash, currentHash] = await Promise.all([
        initialDevViteHashPromise,
        readServerDevViteHash(),
      ]);
      if (bootHash && currentHash && bootHash !== currentHash) {
        if (tryThrottledModuleReload()) {
          return new Promise<{ default: T }>(() => {});
        }
      }
    }
    return loader().catch(async (firstError) => {
      const message = firstError instanceof Error ? firstError.message : String(firstError || '');
      const isFetchError = MODULE_FETCH_ERROR_REGEX.test(message);
      if (import.meta.env.DEV && isFetchError) {
        const currentHash = await readServerDevViteHash();
        const bootHash = initialDevViteHashPromise ? await initialDevViteHashPromise : '';
        if (currentHash && (!bootHash || bootHash !== currentHash)) {
          if (tryThrottledModuleReload()) {
            return new Promise<{ default: T }>(() => {});
          }
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 350));
      try {
        if (import.meta.env.DEV && isFetchError && devRetryTarget) {
          // Browsers cache rejected dynamic import() specifiers; append a cache-busting query
          // only in dev when the Vite browserHash still matches (preserving the shared React instance).
          const separator = devRetryTarget.path.includes('?') ? '&' : '?';
          const mod = await import(/* @vite-ignore */ `${devRetryTarget.path}${separator}retry=${Date.now()}`);
          const resolved = devRetryTarget.exportName ? mod?.[devRetryTarget.exportName] : mod?.default;
          if (resolved) {
            return { default: resolved as T };
          }
        }
        return await loader();
      } catch (retryError) {
        const retryMsg = retryError instanceof Error ? retryError.message : String(retryError || '');
        if (isFetchError || MODULE_FETCH_ERROR_REGEX.test(retryMsg)) {
          if (tryThrottledModuleReload()) {
            return new Promise<{ default: T }>(() => {});
          }
        }
        throw firstError;
      }
    });
  });
}

const InputStudio = lazyWithRetry(() =>
  import('./components/InputStudio').then((m) => ({ default: m.InputStudio }))
);
const AnalysisDisplay = lazyWithRetry(() =>
  import('./components/AnalysisDisplay').then((m) => ({ default: m.AnalysisDisplay }))
);
const PublishedZineReader = lazyWithRetry(() =>
  import('./components/PublishedZineReader').then((m) => ({ default: m.PublishedZineReader }))
);
const StandaloneEmbedView = lazyWithRetry(() =>
  import('./components/StandaloneEmbedView').then((m) => ({ default: m.StandaloneEmbedView }))
);
const UserStandView = lazyWithRetry(() =>
  import('./components/UserStandView').then((m) => ({ default: m.UserStandView }))
);
const StandEmbedWidget = lazyWithRetry(() =>
  import('./components/StandEmbedWidget').then((m) => ({ default: m.StandEmbedWidget }))
);
const MimiMintEditionView = lazyWithRetry(() =>
  import('./components/MimiMintEditionView').then((m) => ({ default: m.MimiMintEditionView }))
);
const MimiMintEmbedView = lazyWithRetry(() =>
  import('./components/MimiMintEmbedView').then((m) => ({ default: m.MimiMintEmbedView }))
);
const MimiMintProposalModal = lazyWithRetry(() =>
  import('./components/MimiMintProposalModal').then((m) => ({ default: m.MimiMintProposalModal }))
);
import type { MimiMintProposalSourceContext } from './components/MimiMintProposalModal';
const ProsceniumView = lazyWithRetry(() =>
  import('./components/ProsceniumView').then((m) => ({ default: m.ProsceniumView }))
);
const ArchiveView = lazyWithRetry(() =>
  import('./components/ArchiveView').then((m) => ({ default: m.ArchiveView }))
);
const UserProfileView = lazyWithRetry(() =>
  import('./components/UserProfileView').then((m) => ({ default: m.UserProfileView }))
);
const ObsidianMirror = lazyWithRetry(() =>
  import('./components/ObsidianMirror').then((m) => ({ default: m.ObsidianMirror }))
);
const CuratorialSalon = lazyWithRetry(() =>
  import('./components/CuratorialSalon').then((m) => ({ default: m.CuratorialSalon }))
);
const DarkroomView = lazyWithRetry(() =>
  import('./components/DarkroomView').then((m) => ({ default: m.DarkroomView }))
);
const TailorChamber = lazyWithRetry(() =>
  import('./components/TailorChamber').then((m) => ({ default: m.TailorChamber }))
);
const ScryChamber = lazyWithRetry(() =>
  import('./components/ScryChamber').then((m) => ({ default: m.ScryChamber }))
);
const AestheticDossier = lazyWithRetry(
  () => import('./components/AestheticDossier').then((m) => ({ default: m.AestheticDossier })),
  { path: '/src/components/AestheticDossier.tsx', exportName: 'AestheticDossier' }
);
const TheEditChamber = lazyWithRetry(() =>
  import('./components/TheEditChamber').then((m) => ({ default: m.TheEditChamber }))
);
const WardrobeChamber = lazyWithRetry(() =>
  import('./components/WardrobeChamber').then((m) => ({ default: m.WardrobeChamber }))
);
const ShadowMemoryView = lazyWithRetry(() =>
  import('./components/ShadowMemoryView').then((m) => ({ default: m.ShadowMemoryView }))
);
const ColophonChamber = lazyWithRetry(() =>
  import('./components/ColophonChamber').then((m) => ({ default: m.ColophonChamber }))
);
const LegalDocumentView = lazyWithRetry(() =>
  import('./components/LegalDocumentView').then((m) => ({ default: m.LegalDocumentView }))
);
const TheLoomChamber = lazyWithRetry(() =>
  import('./components/TheLoomChamber').then((m) => ({ default: m.TheLoomChamber }))
);
const MoodboardComposer = lazyWithRetry(() =>
  import('./components/MoodboardComposer').then((m) => ({ default: m.MoodboardComposer }))
);
const OmniLoopWorld = lazyWithRetry(() =>
  import('./components/OmniLoopWorld').then((m) => ({ default: m.OmniLoopWorld }))
);
const FoundryChamber = lazyWithRetry(() =>
  import('./components/FoundryChamber').then((m) => ({ default: m.FoundryChamber }))
);
const OnboardingModal = lazyWithRetry(() =>
  import('./components/OnboardingModal').then((m) => ({ default: m.OnboardingModal }))
);
const CuratorNote = lazyWithRetry(() =>
  import('./components/CuratorNote').then((m) => ({ default: m.CuratorNote }))
);
const SovereignEscapeModal = lazyWithRetry(() =>
  import('./components/SovereignEscapeModal').then((m) => ({ default: m.SovereignEscapeModal }))
);
const IdentityShareModal = lazyWithRetry(() =>
  import('./components/IdentityShareModal').then((m) => ({ default: m.IdentityShareModal }))
);
const SystemManualModal = lazyWithRetry(() =>
  import('./components/SystemManualModal').then((m) => ({ default: m.SystemManualModal }))
);
const AddToHomeScreenModal = lazyWithRetry(() =>
  import('./components/AddToHomeScreenModal').then((m) => ({ default: m.AddToHomeScreenModal }))
);
const FirstVisitInvitationModal = lazyWithRetry(() =>
  import('./components/FirstVisitInvitationModal').then((m) => ({
    default: m.FirstVisitInvitationModal,
  }))
);
const MimiQueryModal = lazyWithRetry(() =>
  import('./components/MimiQueryModal').then((m) => ({ default: m.MimiQueryModal }))
);
const MembershipUpgradeModal = lazyWithRetry(() =>
  import('./components/MembershipUpgradeModal').then((m) => ({
    default: m.MembershipUpgradeModal,
  }))
);
const ArchivistOracleModal = lazyWithRetry(() =>
  import('./components/ArchivistOracleModal').then((m) => ({ default: m.ArchivistOracleModal }))
);
const LiveTranslationModal = lazyWithRetry(() =>
  import('./components/LiveTranslationModal').then((m) => ({ default: m.LiveTranslationModal }))
);
const PngExportSheet = lazyWithRetry(() =>
  import('./components/PngExportSheet').then((m) => ({ default: m.PngExportSheet }))
);
const PdfExportSheet = lazyWithRetry(() =>
  import('./components/PdfExportSheet').then((m) => ({ default: m.PdfExportSheet }))
);
import { GoogleDriveSaveModal } from './components/GoogleDriveSaveModal';

const ChamberLoadingFallback: React.FC = () => (
  <div className="max-w-5xl mx-auto px-6 py-16 flex items-center justify-center">
    <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-nous-subtle animate-pulse">
      Opening chamber…
    </span>
  </div>
);

const LazyLiveTranslationModalGate: React.FC = () => {
  const { isModalOpen } = useLiveTranslation();
  const [hasOpened, setHasOpened] = useState(false);

  useEffect(() => {
    if (isModalOpen) setHasOpened(true);
  }, [isModalOpen]);

  if (!hasOpened && !isModalOpen) return null;
  return (
    <Suspense fallback={null}>
      <LiveTranslationModal />
    </Suspense>
  );
};

const LazyExportSheetsGate: React.FC = () => {
  const [pngLoaded, setPngLoaded] = useState(false);
  const [pdfLoaded, setPdfLoaded] = useState(false);

  useEffect(() => {
    const onPngOpen = () => setPngLoaded(true);
    const onPdfOpen = () => setPdfLoaded(true);
    window.addEventListener('mimi:png-export-sheet-open', onPngOpen);
    window.addEventListener('mimi:pdf-export-sheet-open', onPdfOpen);
    return () => {
      window.removeEventListener('mimi:png-export-sheet-open', onPngOpen);
      window.removeEventListener('mimi:pdf-export-sheet-open', onPdfOpen);
    };
  }, []);

  return (
    <>
      {pngLoaded && (
        <Suspense fallback={null}>
          <PngExportSheet />
        </Suspense>
      )}
      {pdfLoaded && (
        <Suspense fallback={null}>
          <PdfExportSheet />
        </Suspense>
      )}
      <GoogleDriveSaveModal />
    </>
  );
};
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
  Layers,
  Stamp,
} from 'lucide-react';

interface MainAppProps {
  initialSharedZine?: ZineMetadata | null;
  sharedZineSharePath?: string;
  onSwitchSharedToMonograph?: () => void;
  onExitSharedZine?: () => void;
}

const MainApp: React.FC<MainAppProps> = ({
  initialSharedZine = null,
  sharedZineSharePath,
  onSwitchSharedToMonograph,
  onExitSharedZine,
}) => {
  const {
    user,
    profile,
    loading: userLoading,
    isOnboardingOpen,
    setIsOnboardingOpen,
    checkoutBanner,
    dismissCheckoutBanner,
    refreshCommerceSnapshot,
    isCommerceLoading,
  } = useUser();
  const { toggleTheme, theme, currentPalette, applyPalette } = useTheme();
  const [pocketPickerRequested, setPocketPickerRequested] = useState(false);
  const [activePocketHandoff, setActivePocketHandoff] = useState<PocketObjectHandoff | null>(null);
  const [appState, setAppState] = useState<AppState>(
    initialSharedZine ? AppState.REVEALED : AppState.IDLE
  );

  useEffect(() => {
    setActivePocketHandoff(null);
  }, [user?.uid]);

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window !== 'undefined') {
      const resolved = resolveChamberFromLocation(window.location);
      if (resolved) return resolved.viewMode === 'graph' ? 'dossier' : resolved.viewMode;
    }
    return 'studio';
  });

  useEffect(() => {
    scheduleIdleEditorialFontsOnDesktop();
  }, []);

  useEffect(() => {
    if (
      appState === AppState.REVEALED ||
      viewMode === 'tailor' ||
      viewMode === 'foundry' ||
      viewMode === 'clique' ||
      (viewMode as string) === 'proscenium' ||
      viewMode === 'archive' ||
      viewMode === 'colophon' ||
      viewMode === 'the_loom' ||
      viewMode === 'moodboard' ||
      viewMode === 'omni_loop'
    ) {
      ensureEditorialFontsLoaded();
    }
  }, [appState, viewMode]);
  const [prosceniumTab, setProsceniumTab] = useState<ProsceniumTab>(() => {
    if (typeof window !== 'undefined') {
      const resolved = resolveChamberFromLocation(window.location);
      if (resolved?.prosceniumTab) return resolved.prosceniumTab;
    }
    return 'field-guide';
  });
  const [scrySeed, setScrySeed] = useState<string>('');
  const [scryContext, setScryContext] = useState<ScryInquiryContext | null>(null);
  const [zineMetadata, setZineMetadata] = useState<ZineMetadata | null>(initialSharedZine);
  const [previousZineVariant, setPreviousZineVariant] = useState<ZineMetadata | null>(null);

  useEffect(() => {
    if (initialSharedZine) {
      setZineMetadata(initialSharedZine);
      setAppState(AppState.REVEALED);
    }
  }, [initialSharedZine]);
  const [pendingLoomZineHandoff, setPendingLoomZineHandoff] = useState<ZineMetadata | null>(null);
  const [moodboardShareToken, setMoodboardShareToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('share');
      return token && token.startsWith('shr_') ? token : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncShareToken = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const token = params.get('share');
        setMoodboardShareToken(token && token.startsWith('shr_') ? token : null);
      } catch {
        setMoodboardShareToken(null);
      }
    };
    window.addEventListener('popstate', syncShareToken);
    return () => window.removeEventListener('popstate', syncShareToken);
  }, []);
  const [omniLoopInviteToken, setOmniLoopInviteToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('invite');
      return token && token.startsWith('shr_') ? token : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncInviteToken = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const token = params.get('invite');
        setOmniLoopInviteToken(token && token.startsWith('shr_') ? token : null);
      } catch {
        setOmniLoopInviteToken(null);
      }
    };
    window.addEventListener('popstate', syncInviteToken);
    return () => window.removeEventListener('popstate', syncInviteToken);
  }, []);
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
    tab: 'plans' | 'compare' | 'mimi-key' | 'byok';
    context?: import('./utils/membershipGating').MembershipReviewContext | null;
  }>({ open: false, tab: 'plans', context: null });

  useEffect(() => {
    const handleOpenPatronage = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          tab?: 'plans' | 'compare' | 'mimi-key' | 'byok';
          context?: import('./utils/membershipGating').MembershipReviewContext | null;
        }>
      ).detail;
      const tab =
        detail?.tab === 'byok' || detail?.tab === 'mimi-key' || detail?.tab === 'compare'
          ? detail.tab
          : 'plans';
      setPatronageModalState({ open: true, tab, context: detail?.context || null });
    };
    window.addEventListener('mimi:open-patronage', handleOpenPatronage);

    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('open') === 'membership') {
        const rawTab = params.get('tab');
        const tab =
          rawTab === 'compare' || rawTab === 'mimi-key' || rawTab === 'byok' ? rawTab : 'plans';
        setPatronageModalState({ open: true, tab, context: null });
      }
    } catch {
      // Ignore URL parsing issues in non-browser contexts
    }

    return () => window.removeEventListener('mimi:open-patronage', handleOpenPatronage);
  }, []);
  const [proposeMintState, setProposeMintState] = useState<{
    open: boolean;
    sourceContext: MimiMintProposalSourceContext | null;
  }>({ open: false, sourceContext: null });

  useEffect(() => {
    const handleOpenProposeMint = (event: Event) => {
      const detail = (event as CustomEvent<MimiMintProposalSourceContext | undefined>).detail;
      setProposeMintState({ open: true, sourceContext: detail || null });
    };
    window.addEventListener('mimi:open-propose-mint', handleOpenProposeMint);
    return () => window.removeEventListener('mimi:open-propose-mint', handleOpenProposeMint);
  }, []);

  useEffect(() => {
    const handleOpenZineEditor = (event: Event) => {
      const detail = (event as CustomEvent<{ zine?: ZineMetadata } | undefined>).detail;
      if (detail?.zine?.id) {
        try {
          window.sessionStorage.removeItem(PENDING_OPEN_ZINE_ID_KEY);
        } catch {
          // ignore storage errors
        }
        setZineMetadata(detail.zine);
        setViewMode('studio');
        setAppState(AppState.REVEALED);
      }
    };
    window.addEventListener(OPEN_ZINE_EDITOR_EVENT, handleOpenZineEditor);

    let cancelled = false;
    if (!userLoading) {
      try {
        const pendingId = window.sessionStorage.getItem(PENDING_OPEN_ZINE_ID_KEY);
        if (pendingId) {
          const activeUid = user?.uid || 'ghost_user';
          void fetchCompleteIssues(activeUid)
            .then((issues) => {
              if (cancelled) return;
              const match = issues.find((z) => z.id === pendingId);
              if (match) {
                try {
                  window.sessionStorage.removeItem(PENDING_OPEN_ZINE_ID_KEY);
                } catch {
                  // ignore storage errors
                }
                setZineMetadata(match);
                setViewMode('studio');
                setAppState(AppState.REVEALED);
              } else {
                try {
                  window.sessionStorage.removeItem(PENDING_OPEN_ZINE_ID_KEY);
                } catch {
                  // ignore storage errors
                }
              }
            })
            .catch(() => {});
        }
      } catch {
        // ignore storage errors
      }
    }

    return () => {
      cancelled = true;
      window.removeEventListener(OPEN_ZINE_EDITOR_EVENT, handleOpenZineEditor);
    };
  }, [user?.uid, userLoading]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncMintDeepLink = () => {
      const sp = new URLSearchParams(window.location.search);
      const mintEdition = sp.get('mintEdition');
      if (!mintEdition) return;
      const componentRev = sp.get('componentRev') || 'v2';
      try {
        window.sessionStorage.setItem(
          'mimi_active_mint_selection',
          JSON.stringify({ editionId: mintEdition, componentRevision: componentRev })
        );
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(
        new CustomEvent('mimi:mint-edition-selected', {
          detail: { editionId: mintEdition, componentRevision: componentRev },
        })
      );
      const targetChamber = sp.get('chamber');
      if (targetChamber === 'foundry') {
        setViewMode('foundry');
        setAppState(AppState.IDLE);
      } else {
        setViewMode('studio');
        setAppState(AppState.IDLE);
      }
    };
    syncMintDeepLink();
    window.addEventListener('popstate', syncMintDeepLink);
    return () => window.removeEventListener('popstate', syncMintDeepLink);
  }, []);

  const hasPrefilledStudioArrivalRef = useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncPrefilledStudioDeepLink = () => {
      const parsed = parsePrefilledStudioParams(window.location.search);
      if (!parsed) return;
      hasPrefilledStudioArrivalRef.current = true;
      try {
        window.localStorage.setItem('mimi_pending_studio_prompt', parsed.prefilledPrompt);
      } catch {
        // Ignore storage errors
      }
      stageStudioZineAttribution(parsed);
      recordStudioRemixMilestone(parsed, 'opened');
      setIsFirstVisitOpen(false);
      setViewMode('studio');
      setAppState(AppState.IDLE);
      window.dispatchEvent(
        new CustomEvent('mimi:bridge-to-studio', {
          detail: {
            promptText: parsed.prefilledPrompt,
            sourceAttribution: parsed,
          },
        })
      );
      requestFocusStudioPrompt();
      try {
        window.history.replaceState({}, '', '/studio');
      } catch {
        // Ignore history errors
      }
    };
    syncPrefilledStudioDeepLink();
    window.addEventListener('popstate', syncPrefilledStudioDeepLink);
    return () => window.removeEventListener('popstate', syncPrefilledStudioDeepLink);
  }, []);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isArchivistOracleOpen, setIsArchivistOracleOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [contextMenuTargetId, setContextMenuTargetId] = useState<string | null>(null);
  const [commandStatusMessage, setCommandStatusMessage] = useState<string | null>(null);
  const [useSearchGrounding, setUseSearchGrounding] = useState(true);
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
  const [isRailExpanded, setIsRailExpanded] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const saved = localStorage.getItem('mimi_nav_rail_expanded');
      if (saved !== null) return saved === 'true';
      return window.matchMedia?.('(min-width: 1280px)').matches ?? false;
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
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleChange);
      return () => mql.removeEventListener('change', handleChange);
    }
    if (typeof mql.addListener === 'function') {
      mql.addListener(handleChange);
      return () => mql.removeListener(handleChange);
    }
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

  const handleToggleRailExpand = useCallback(() => {
    setIsRailExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mimi_nav_rail_expanded', String(next));
      } catch {}
      return next;
    });
  }, []);

  const showPinnedRailPadding = Boolean(isRailPinned && canDockRail && !isZenMode && !isFocusMode);

  // Sync every chamber URL (/studio, /tailor, /pocket, /loom, /scry, /dossier, /proscenium, etc.)
  // bidirectionally with browser history so any chamber page can be shared directly by URL.
  const isInitialRouteSyncRef = useRef(true);
  const currentViewModeRef = useRef(viewMode);
  const currentProsceniumTabRef = useRef(prosceniumTab);
  useEffect(() => {
    currentViewModeRef.current = viewMode;
  }, [viewMode]);
  useEffect(() => {
    currentProsceniumTabRef.current = prosceniumTab;
  }, [prosceniumTab]);

  useEffect(() => {
    const syncRouteFromLocation = () => {
      const resolved = resolveChamberFromLocation(window.location);
      if (!resolved) return;
      const nextViewMode: ViewMode = resolved.viewMode === 'graph' ? 'dossier' : resolved.viewMode;
      const viewChanged = nextViewMode !== currentViewModeRef.current;
      const tabChanged = Boolean(
        resolved.prosceniumTab && resolved.prosceniumTab !== currentProsceniumTabRef.current
      );
      if (!viewChanged && !tabChanged) return;
      if (viewChanged) {
        setViewMode(nextViewMode);
        setAppState(AppState.IDLE);
      }
      if (resolved.prosceniumTab) {
        setProsceniumTab(resolved.prosceniumTab);
      }
    };
    window.addEventListener('popstate', syncRouteFromLocation);
    window.addEventListener('hashchange', syncRouteFromLocation);
    return () => {
      window.removeEventListener('popstate', syncRouteFromLocation);
      window.removeEventListener('hashchange', syncRouteFromLocation);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isPublishedOrStandalonePath(window.location.pathname, window.location.hash)) {
      isInitialRouteSyncRef.current = false;
      return;
    }
    const { path: targetPath, title: targetTitle } = getCanonicalChamberPath(
      viewMode,
      prosceniumTab
    );
    document.title = targetTitle;

    // Keep canonical, description, social metadata, and page JSON-LD aligned with SSR for institutional routes.
    const setMetaContent = (attr: 'name' | 'property', key: string, value: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };
    const setCanonicalHref = (href: string) => {
      let el = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!el) {
        el = document.createElement('link');
        el.setAttribute('rel', 'canonical');
        document.head.appendChild(el);
      }
      el.setAttribute('href', href);
    };
    const existingPageSchema = document.getElementById('mimi-page-schema');
    if (viewMode === 'colophon') {
      document.title = COLOPHON_SEO_META.title;
      setCanonicalHref(COLOPHON_SEO_META.canonicalUrl);
      setMetaContent('name', 'description', COLOPHON_SEO_META.description);
      setMetaContent('property', 'og:title', COLOPHON_SEO_META.title);
      setMetaContent('property', 'og:description', COLOPHON_SEO_META.description);
      setMetaContent('property', 'og:url', COLOPHON_SEO_META.canonicalUrl);
      setMetaContent('property', 'og:image', COLOPHON_SEO_META.ogImage);
      setMetaContent('name', 'twitter:title', COLOPHON_SEO_META.title);
      setMetaContent('name', 'twitter:description', COLOPHON_SEO_META.description);
      setMetaContent('name', 'twitter:image', COLOPHON_SEO_META.ogImage);
      const script = existingPageSchema || document.createElement('script');
      script.id = 'mimi-page-schema';
      script.setAttribute('type', 'application/ld+json');
      script.textContent = serializeJsonLdSafe(buildColophonJsonLd(PUBLIC_KNOWLEDGE_ORIGIN));
      if (!existingPageSchema && document.head) {
        document.head.appendChild(script);
      }
    } else if ((viewMode === 'clique' || viewMode === 'proscenium') && prosceniumTab === 'field-guide') {
      document.title = FIELD_GUIDE_SEO_META.title;
      setCanonicalHref(FIELD_GUIDE_SEO_META.canonicalUrl);
      setMetaContent('name', 'description', FIELD_GUIDE_SEO_META.description);
      setMetaContent('property', 'og:title', FIELD_GUIDE_SEO_META.title);
      setMetaContent('property', 'og:description', FIELD_GUIDE_SEO_META.description);
      setMetaContent('property', 'og:url', FIELD_GUIDE_SEO_META.canonicalUrl);
      setMetaContent('property', 'og:image', FIELD_GUIDE_SEO_META.ogImage);
      setMetaContent('name', 'twitter:title', FIELD_GUIDE_SEO_META.title);
      setMetaContent('name', 'twitter:description', FIELD_GUIDE_SEO_META.description);
      setMetaContent('name', 'twitter:image', FIELD_GUIDE_SEO_META.ogImage);
      const script = existingPageSchema || document.createElement('script');
      script.id = 'mimi-page-schema';
      script.setAttribute('type', 'application/ld+json');
      script.textContent = serializeJsonLdSafe(buildFieldGuideIndexJsonLd(PUBLIC_KNOWLEDGE_ORIGIN));
      if (!existingPageSchema && document.head) {
        document.head.appendChild(script);
      }
    } else if (existingPageSchema) {
      existingPageSchema.remove();
      setCanonicalHref(PUBLIC_KNOWLEDGE_ORIGIN);
    }

    const currentPath =
      window.location.pathname.length > 1
        ? window.location.pathname.replace(/\/+$/, '').toLowerCase()
        : '/';
    const preserveSearch =
      window.location.search.includes('stripe_success=') ||
      window.location.search.includes('stripe_cancel=') ||
      window.location.search.includes('billing_portal_return=') ||
      window.location.search.includes('autostart=') ||
      (viewMode === 'colophon' && window.location.search.includes('tab='))
        ? window.location.search
        : '';

    const nextUrl = `${targetPath}${preserveSearch}`;
    if (currentPath !== targetPath) {
      if (isInitialRouteSyncRef.current || (currentPath === '/' && targetPath === '/studio')) {
        window.history.replaceState({}, '', nextUrl);
      } else {
        window.history.pushState({}, '', nextUrl);
      }
    }
    isInitialRouteSyncRef.current = false;
  }, [viewMode, prosceniumTab]);

  // Cross-chamber bridge listeners (e.g. Wardrobe -> The Edit, Studio, or Dossier Tabs)
  useEffect(() => {
    const handleBridgeToEdit = () => {
      setViewMode('the_edit');
    };
    const handleBridgeToStudio = () => {
      setViewMode('studio');
      setAppState(AppState.IDLE);
      requestFocusStudioPrompt();
    };
    const handleOpenDossierTab = (ev: Event) => {
      const tab = (ev as CustomEvent<{ tab?: string }>).detail?.tab;
      if (tab) {
        try {
          sessionStorage.setItem('mimi_pending_dossier_tab', tab);
        } catch {}
      }
      setAppState(AppState.IDLE);
      setViewMode('dossier');
    };
    window.addEventListener('mimi:bridge-to-edit', handleBridgeToEdit);
    window.addEventListener('mimi:bridge-to-studio', handleBridgeToStudio);
    window.addEventListener('mimi:open-dossier-tab', handleOpenDossierTab);
    return () => {
      window.removeEventListener('mimi:bridge-to-edit', handleBridgeToEdit);
      window.removeEventListener('mimi:bridge-to-studio', handleBridgeToStudio);
      window.removeEventListener('mimi:open-dossier-tab', handleOpenDossierTab);
    };
  }, []);

  // Note 01 Requirement: Captive Browser Sentinel triggers ONLY when Mimi detects a qualifying restricted in-app browser
  useEffect(() => {
    if (shouldShowSentinelOnMount()) {
      setIsSentinelOpen(true);
    }
  }, []);

  // Section 6 Launch Readiness: Lightweight editorial First-Visit Invitation (suppressed on ?autostart=1, ?try_zine=, /z/, /s/, /embed/, or returning users)
  useEffect(() => {
    if (hasCheckedFirstVisit || !user?.uid) return;
    setHasCheckedFirstVisit(true);
    if (hasPrefilledStudioArrivalRef.current) return;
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

  // Read-only startup hydration of recent verified IndexedDB overflow pointers (skipped in Safe Boot, deferred on mobile)
  useEffect(() => {
    if (isSafeBootMode()) return;
    const runHydrate = () => {
      void import('./services/controlledOverflow')
        .then((m) => m.hydrateOverflowVaultIntoCache({ includeRevisions: false }))
        .catch(() => {});
    };
    if (isConstrainedMobileBrowser()) {
      const timer = window.setTimeout(runHydrate, 3500);
      return () => window.clearTimeout(timer);
    }
    runHydrate();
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
  const [pendingStudioShootPlateMode, setPendingStudioShootPlateMode] =
    useState<boolean>(false);
  const generationAbortRef = useRef<AbortController | null>(null);
  const generationRunIdRef = useRef<number>(0);
  const generationReturnStateRef = useRef<AppState>(AppState.IDLE);
  const [elevatorStage, setElevatorStage] = useState<string>(
    'Composing spreads & archival plates…'
  );

  const handleCancelGeneration = useCallback(() => {
    generationRunIdRef.current += 1;
    try {
      generationAbortRef.current?.abort();
    } catch {
      // Ignore abort errors
    }
    generationAbortRef.current = null;
    setGenerationError(null);
    setAppState(generationReturnStateRef.current);
  }, []);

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
        creativeMode?: import('./types').CreativeDirectionMode;
        compositionalIntent?: import('./types').CompositionalIntentInput;
        gatewayPacket?: import('./types').CompositionalGatewayPacket;
        activeAnchors?: any[];
        linkedContinuumTitles?: string[];
        continuumBridge?: ContinuumBridgeLineage;
        parentZineId?: string | null;
        activeReferenceBindings?: any[];
        referenceManifest?: import('./types').ZineReferenceSnapshot[];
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
        obsidianMirror?: { enabled: boolean };
        celestial?: { enabled: boolean };
        marketResearch?: { enabled: boolean; focusTopic?: string };
        tailorGuide?: any;
        brandLikeness?: boolean;
        brandLikenessOverlay?: BrandLikenessOverlayConfig | null;
        rawModeActive?: boolean;
        directiveProvenance?: any;
        studioConfig?: StudioSessionConfig;
        sessionProvenance?: StudioSessionProvenance;
        outputType?: StudioOutputType;
        editorialPresentation?: EditorialPresentation;
        idiolectContext?: import('./utils/idiolectPromptCompiler').IdiolectPromptPacket;
        validatedInquiryId?: string;
        autoRevealImagesOnOpen?: boolean;
        liveCulturalContext?: import('./types').StudioCulturalContextBrief;
        externalLinks?: ZineMetadata['externalLinks'];
        rawUserPrompt?: string;
        sourceArtifacts?: ZineMetadata['content']['sourceArtifacts'];
      }
    ) => {
      generationAbortRef.current?.abort();
      const abortController = new AbortController();
      generationAbortRef.current = abortController;
      const runId = ++generationRunIdRef.current;
      generationReturnStateRef.current = AppState.IDLE;
      setGenerationError(null);
      setElevatorStage('Composing spreads & archival plates…');
      setAppState(AppState.THINKING);
      const invocationRecord = createStudioInvocationRecord({
        text,
        mediaFiles,
        tone,
        options,
        fallbackUseSearch: useSearchGrounding,
      });
      const ownerId = user?.uid || 'ghost_user';
      const resolvedOptions: Record<string, any> = {
        ...(invocationRecord.options || {}),
        foundryUid: ownerId,
      };
      setLastStudioInvocation({
        ...invocationRecord,
        options: resolvedOptions,
      });
      try {
        setPreviousZineVariant(null);
        const activeUserProfile = profile
          ? { ...profile, uid: user?.uid || profile.uid }
          : null;
        const { createZine } = await import('./services/geminiService');
        const rawContent = await createZine(text, mediaFiles, tone, activeUserProfile, {
          ...resolvedOptions,
          signal: abortController.signal,
        });
        if (generationRunIdRef.current !== runId || abortController.signal.aborted) return;
        setElevatorStage('Binding & archiving edition…');
        const resolvedPresentation = normalizeEditorialPresentation(
          options.editorialPresentation ||
            rawContent.editorialPresentation ||
            loadTailorPresentationDefault(ownerId)
        );
        const explicitTitle = options.worktableTitle?.trim();
        const explicitSubtitle = options.worktableSubtitle?.trim();
        const explicitTitleStyle = options.editorialTitleStyle;
        const resolvedTitle = explicitTitle || rawContent.title;
        const explicitRawPrompt = options.rawUserPrompt?.trim();
        const mergedSourceArtifacts =
          Array.isArray(options.sourceArtifacts) && options.sourceArtifacts.length > 0
            ? options.sourceArtifacts
            : rawContent.sourceArtifacts;
        const content = {
          ...rawContent,
          title: resolvedTitle,
          ...(explicitRawPrompt ? { seedPrompt: explicitRawPrompt } : {}),
          ...(Array.isArray(mergedSourceArtifacts) && mergedSourceArtifacts.length > 0
            ? { sourceArtifacts: mergedSourceArtifacts }
            : {}),
          shareSourceNotes: true,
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
          ...(options.compositionalIntent || rawContent.compositionalIntent
            ? { compositionalIntent: options.compositionalIntent || rawContent.compositionalIntent }
            : {}),
          ...(options.gatewayPacket || rawContent.gatewayPacket
            ? { gatewayPacket: options.gatewayPacket || rawContent.gatewayPacket }
            : {}),
          ...(Array.isArray(options.externalLinks) && options.externalLinks.length > 0
            ? { externalLinks: options.externalLinks }
            : {}),
          ...(Array.isArray(options.referenceManifest) && options.referenceManifest.length > 0
            ? { referenceManifest: options.referenceManifest }
            : {}),
          ...(options.continuumBridge ? { continuumBridge: options.continuumBridge } : {}),
          autoRevealImagesOnOpen: options.autoRevealImagesOnOpen ?? false,
          editorialPresentation: resolvedPresentation,
        };
        const neutralHandle = profile?.handle || 'subject_01';
        let id = `zine_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const resolvedParentZineId =
          options.parentZineId ?? options.continuumBridge?.parentZineId ?? null;
        const resolvedBranchLabel = options.continuumBridge
          ? `Bridged from ${options.continuumBridge.parentTitle}`
          : undefined;
        const persistPromise = saveZineToProfile(
          ownerId,
          neutralHandle,
          profile?.photoURL,
          content,
          tone,
          undefined,
          options.deepThinking,
          {
            existingId: id,
            ...(options.validatedInquiryId
              ? { validatedInquiryId: options.validatedInquiryId }
              : {}),
            ...(resolvedParentZineId ? { parentZineId: resolvedParentZineId } : {}),
            ...(resolvedBranchLabel ? { branchLabel: resolvedBranchLabel } : {}),
            ...(options.continuumBridge
              ? { continuumBridge: options.continuumBridge, edition: 'continuum' as const }
              : {}),
          }
        ).catch((saveErr) => {
          console.warn('Mimi zine persistence fell back to in-session edition:', saveErr);
          return id;
        });
        // Never trap the user in the Elevator waiting on slow media uploads or cloud sync once the issue is composed.
        id = await Promise.race([
          persistPromise,
          new Promise<string>((resolve) => setTimeout(() => resolve(id), 3500)),
        ]);
        if (generationRunIdRef.current !== runId || abortController.signal.aborted) return;
        const savedZineMeta: ZineMetadata = {
          id,
          userId: ownerId,
          userHandle: neutralHandle,
          userAvatar: profile?.photoURL,
          title: content.title,
          ...(explicitSubtitle ? { subtitle: explicitSubtitle } : {}),
          tone,
          coverImageUrl: content.coverMediaUrl || content.pages?.[0]?.originalMediaUrl || null,
          coverImagePrompt: content.coverImagePrompt || content.pages?.[0]?.imagePrompt,
          timestamp: Date.now(),
          likes: 0,
          lifecycleState: 'composing',
          revisionNumber: 1,
          ...(resolvedParentZineId ? { parentZineId: resolvedParentZineId } : {}),
          ...(resolvedBranchLabel ? { branchLabel: resolvedBranchLabel } : {}),
          ...(options.continuumBridge
            ? { continuumBridge: options.continuumBridge, edition: 'continuum' as const }
            : {}),
          editorialPresentation: resolvedPresentation,
          shareSourceNotes: true,
          ...(Array.isArray(options.externalLinks) && options.externalLinks.length > 0
            ? { externalLinks: options.externalLinks }
            : {}),
          ...(Array.isArray(options.referenceManifest) && options.referenceManifest.length > 0
            ? { referenceManifest: options.referenceManifest }
            : {}),
          content,
          isDeepThinking: options.deepThinking,
          isPublic: false,
          ...(options.validatedInquiryId
            ? { validatedInquiryId: options.validatedInquiryId }
            : {}),
        };
        setZineMetadata(savedZineMeta);
        setLastStudioInvocation((prev) => (prev ? { ...prev, sourceZineId: id } : prev));
        if (isCloudUser(ownerId)) {
          void Promise.all([
            import('./utils/scryTelemetryAndVectors'),
            import('./services/geminiService'),
          ])
            .then(([{ extractZineSemanticSignals }, { generateSemanticEmbeddings }]) => {
              const semanticDoc = extractZineSemanticSignals(savedZineMeta).semanticDocument;
              if (semanticDoc) {
                return generateSemanticEmbeddings([semanticDoc], {
                  ownerId,
                  artifactType: 'zine',
                  artifactId: id,
                });
              }
            })
            .catch(() => {});
        }
        setAppState(AppState.REVEALED);
      } catch (e) {
        if (generationRunIdRef.current !== runId || abortController.signal.aborted) {
          return;
        }
        const mode = resolveGenerationMode(resolvedOptions);
        const formatted = formatGenerationFailureBanner(e, mode);
        console.warn('Mimi generation failed:', formatted);
        setGenerationError({
          ...formatted,
          source: 'studio',
          timestamp: Date.now(),
        });
        setAppState(AppState.IDLE);
      } finally {
        if (generationAbortRef.current === abortController) {
          generationAbortRef.current = null;
        }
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
          studioPlateBindings: zine.content.studioPlateBindings || [],
        })
      );
    } catch {}
    setViewMode('studio');
    setAppState(AppState.IDLE);
  }, []);

  const handleRegenerateZine = useCallback(
    async (currentZine: ZineMetadata) => {
      generationAbortRef.current?.abort();
      const abortController = new AbortController();
      generationAbortRef.current = abortController;
      const runId = ++generationRunIdRef.current;
      generationReturnStateRef.current = AppState.REVEALED;
      setGenerationError(null);
      setPreviousZineVariant(currentZine);
      setElevatorStage('Re-composing edition spreads…');
      setAppState(AppState.THINKING);
      const regenInvocation = buildRegenerateInvocationRecord({
        baseInvocation: lastStudioInvocation,
        currentZine,
        entropySeed: Date.now(),
      });
      const ownerId = user?.uid || 'ghost_user';
      const promptText = regenInvocation.text;
      const files = regenInvocation.mediaFiles;
      const tone = regenInvocation.tone;
      const resolvedOptions: Record<string, any> = {
        ...(regenInvocation.options || {}),
        foundryUid: ownerId,
      };
      setLastStudioInvocation({
        ...regenInvocation,
        options: resolvedOptions,
      });
      try {
        const activeUserProfile = profile
          ? { ...profile, uid: user?.uid || profile.uid }
          : null;
        const { createZine } = await import('./services/geminiService');
        const rawContent = await createZine(promptText, files, tone, activeUserProfile, {
          ...resolvedOptions,
          signal: abortController.signal,
        });
        if (generationRunIdRef.current !== runId || abortController.signal.aborted) return;
        setElevatorStage('Binding & archiving edition…');
        const preservedPresentation = normalizeEditorialPresentation(
          currentZine.editorialPresentation ||
            currentZine.content.editorialPresentation ||
            loadTailorPresentationDefault(ownerId)
        );
        const preservedExternalLinks =
          currentZine.externalLinks || currentZine.content.externalLinks || resolvedOptions.externalLinks;
        const preservedSourceArtifacts =
          currentZine.content.sourceArtifacts || resolvedOptions.sourceArtifacts;
        const preservedSeedPrompt =
          currentZine.content.seedPrompt?.trim() || resolvedOptions.rawUserPrompt?.trim();
        const preservedShareSourceNotes =
          currentZine.shareSourceNotes ?? currentZine.content.shareSourceNotes ?? true;
        const preservedReferenceManifest =
          currentZine.referenceManifest ||
          currentZine.content.referenceManifest ||
          resolvedOptions.referenceManifest;
        const content = {
          ...rawContent,
          ...(preservedSeedPrompt ? { seedPrompt: preservedSeedPrompt } : {}),
          ...(Array.isArray(preservedSourceArtifacts) && preservedSourceArtifacts.length > 0
            ? { sourceArtifacts: preservedSourceArtifacts }
            : {}),
          shareSourceNotes: preservedShareSourceNotes,
          ...(Array.isArray(preservedExternalLinks) && preservedExternalLinks.length > 0
            ? { externalLinks: preservedExternalLinks }
            : {}),
          ...(Array.isArray(preservedReferenceManifest) && preservedReferenceManifest.length > 0
            ? { referenceManifest: preservedReferenceManifest }
            : {}),
          autoRevealImagesOnOpen: resolvedOptions.autoRevealImagesOnOpen ?? false,
          editorialPresentation: preservedPresentation,
        };
        const neutralHandle = profile?.handle || 'subject_01';
        let id = `zine_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const persistRegenPromise = saveZineToProfile(
          ownerId,
          neutralHandle,
          profile?.photoURL,
          content,
          tone,
          undefined,
          resolvedOptions.deepThinking,
          { existingId: id }
        ).catch((saveErr) => {
          console.warn('Regenerated zine persistence fell back to in-session edition:', saveErr);
          return id;
        });
        id = await Promise.race([
          persistRegenPromise,
          new Promise<string>((resolve) => setTimeout(() => resolve(id), 3500)),
        ]);
        if (generationRunIdRef.current !== runId || abortController.signal.aborted) return;
        const regeneratedZineMeta: ZineMetadata = {
          id,
          userId: ownerId,
          userHandle: neutralHandle,
          userAvatar: profile?.photoURL,
          title: content.title,
          tone,
          coverImageUrl:
            content.coverMediaUrl || content.pages?.[0]?.originalMediaUrl || null,
          coverImagePrompt: content.coverImagePrompt || content.pages?.[0]?.imagePrompt,
          timestamp: Date.now(),
          likes: 0,
          lifecycleState: 'composing',
          revisionNumber: (currentZine.revisionNumber || 1) + 1,
          editorialPresentation: preservedPresentation,
          shareSourceNotes: preservedShareSourceNotes,
          ...(Array.isArray(preservedExternalLinks) && preservedExternalLinks.length > 0
            ? { externalLinks: preservedExternalLinks }
            : {}),
          ...(Array.isArray(preservedReferenceManifest) && preservedReferenceManifest.length > 0
            ? { referenceManifest: preservedReferenceManifest }
            : {}),
          content,
          isDeepThinking: resolvedOptions.deepThinking,
          isPublic: false,
        };
        setZineMetadata(regeneratedZineMeta);
        setLastStudioInvocation((prev) => (prev ? { ...prev, sourceZineId: id } : prev));
        if (isCloudUser(ownerId)) {
          void Promise.all([
            import('./utils/scryTelemetryAndVectors'),
            import('./services/geminiService'),
          ])
            .then(([{ extractZineSemanticSignals }, { generateSemanticEmbeddings }]) => {
              const semanticDoc = extractZineSemanticSignals(regeneratedZineMeta).semanticDocument;
              if (semanticDoc) {
                return generateSemanticEmbeddings([semanticDoc], {
                  ownerId,
                  artifactType: 'zine',
                  artifactId: id,
                });
              }
            })
            .catch(() => {});
        }
        setAppState(AppState.REVEALED);
      } catch (e) {
        if (generationRunIdRef.current !== runId || abortController.signal.aborted) {
          return;
        }
        const mode = resolveGenerationMode(resolvedOptions);
        const formatted = formatGenerationFailureBanner(e, mode);
        console.warn('Regenerate failed; preserving existing issue:', formatted);
        setGenerationError({
          ...formatted,
          source: 'regenerate',
          timestamp: Date.now(),
        });
        setAppState(AppState.REVEALED);
      } finally {
        if (generationAbortRef.current === abortController) {
          generationAbortRef.current = null;
        }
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
    const { createExplicitFallbackDraft } = await import('./services/geminiService');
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
    (followUpPrompt: string, tone: ToneTag, sourceZine?: ZineMetadata) => {
      const parentSource = sourceZine || zineMetadata;
      const bridgeLineage = parentSource
        ? compileContinuumBridgeLineage({
            linkedZines: [parentSource],
            explicitKind: 'bridged_fork',
          })
        : null;
      handleRefine(followUpPrompt, [], tone, {
        deepThinking: true,
        driftLevel: 85,
        ...(bridgeLineage
          ? {
              continuumBridge: bridgeLineage,
              parentZineId: bridgeLineage.parentZineId,
              linkedContinuumTitles: [bridgeLineage.parentTitle],
            }
          : {}),
      });
    },
    [handleRefine, zineMetadata]
  );

  const handleStageContinuumBridge = useCallback(
    (zine: ZineMetadata, options?: { customPrompt?: string; bridgeNote?: string }) => {
      const ownerId = user?.uid || 'ghost_user';
      try {
        saveZineLocally(zine, ownerId);
      } catch {
        // Non-fatal if archive storage is full
      }
      const payload = buildPendingContinuumBridgeFromZine(zine, {
        kind: 'bridged_fork',
        customPrompt: options?.customPrompt,
        bridgeNote: options?.bridgeNote,
      });
      stagePendingContinuumBridge(payload);
      setViewMode('studio');
      setAppState(AppState.IDLE);
      window.setTimeout(() => {
        window.dispatchEvent(
          new CustomEvent('mimi:bridge-to-studio', {
            detail: { promptText: payload.suggestedPrompt },
          })
        );
      }, 30);
    },
    [user?.uid]
  );

  const handleLaunchScryWithSeed = useCallback(
    (seed: string, context?: ScryInquiryContext) => {
      setScrySeed(seed);
      if (context) {
        savePendingScryInquiryContext(context.ownerId, context);
        setScryContext(context);
      } else {
        setScryContext(null);
      }
      setViewMode('scry');
      setAppState(AppState.IDLE);
    },
    []
  );

  const navItems: { id: ViewMode; label: string; description: string; icon?: React.ReactNode }[] = [
    { id: 'dossier', label: 'DOSSIER', description: 'Living Taste Identity, Cultural Lineages, Dialectics & Provenance', icon: <BookOpen size={10} className="opacity-70" /> },
    { id: 'studio', label: 'STUDIO', description: 'Structural Reading, Royal Edict & Issue Binding' },
    { id: 'wardrobe', label: 'WARDROBE', description: 'Personal Garment Archive, Wear Ledger, CPW & Claim Provenance' },
    { id: 'the_edit', label: 'THE EDIT', description: 'Editorial Intelligence & Commerce Desk' },
    { id: 'tailor', label: 'TAILOR', description: 'Interactive Taste Calibration & Style DNA', icon: <Wand2 size={10} className="opacity-70" /> },
    { id: 'scry', label: 'SCRY', description: '6 Discovery Modes, Visual Directives & Provenance', icon: <Compass size={10} className="opacity-70" /> },
    { id: 'archive', label: 'STANDS & POCKET', description: 'Folders, Collection Intel, Anchors & Specimen Cabinet' },
    { id: 'mirror', label: 'MIRROR', description: '5-Part Contemplative Daily Synthesis', icon: <Eye size={10} className="opacity-70" /> },
    { id: 'darkroom', label: 'DARKROOM', description: 'Image Reading, Treatment Recipes & Sonic Decoupling' },
    { id: 'clique', label: 'PROSCENIUM', description: 'Public Exhibitions, Curated Works & Private Circles', icon: <Radio size={10} className="opacity-70" /> },
    { id: 'the_loom', label: 'THE LOOM', description: 'Share Kit Studio, Editorial Share Cards & Styled QR Routing', icon: <Layers size={10} className="opacity-70" /> },
    { id: 'moodboard', label: 'MOODBOARD', description: 'Infinite Canvas, Pocket & Artifact Refs, Refraction Reports & Share Links', icon: <Layers size={10} className="opacity-70" /> },
    { id: 'omni_loop', label: 'OMNI LOOP', description: 'Playable World, Onboarding Trilogy, Solitairian Conditions & Invitations', icon: <Compass size={10} className="opacity-70" /> },
    { id: 'foundry', label: 'THE FOUNDRY', description: 'Grounded Stand-In Plate Architecture, Imprint Signatures & Surface Craft', icon: <Stamp size={10} className="opacity-70" /> },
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
  const globalSalonMetadata = useMemo<ZineMetadata | null>(() => {
    if (!isArchivistOracleOpen) return null;
    if (appState === AppState.REVEALED && zineMetadata) {
      return zineMetadata;
    }
    const recentLocalZine = getLocalZines(uid)[0];
    if (recentLocalZine) {
      return recentLocalZine;
    }
    const activeChamber = navItems.find((item) => item.id === viewMode);
    const chamberTitle = activeChamber?.label || viewMode.replace(/_/g, ' ').toUpperCase();
    const chamberDesc =
      activeChamber?.description ||
      'Editorial workbench chamber for taste study, cultural lineage, and monograph synthesis.';
    const tasteHeadline =
      (profile as any)?.editorialIdentity?.archetype ||
      (profile as any)?.aestheticArchetype ||
      'Editorial Workbench';
    return {
      id: `workbench-salon-${viewMode}`,
      userId: uid,
      userHandle: profile?.handle || 'subject_01',
      title: `${chamberTitle} — Active Workbench`,
      subtitle: chamberDesc,
      tone: 'Chic',
      timestamp: Date.now(),
      likes: 0,
      isPublic: false,
      content: {
        title: `${chamberTitle} — Active Workbench`,
        oracular_mirror: chamberDesc,
        expanded_reflection: chamberDesc,
        seedPrompt: chamberDesc,
        provocation: `What visual or cultural tension inside ${chamberTitle} deserves to be tested next?`,
        voiceoverScript: chamberDesc,
        ambientDirection: 'Quiet archival room tone.',
        pages: [
          {
            pageNumber: 1,
            layoutType: 'editorial-spread',
            headline: chamberTitle,
            subhead: tasteHeadline,
            bodyCopy: chamberDesc,
            imagePrompt: `Editorial workbench study inside ${chamberTitle}: ${chamberDesc}`,
          },
        ],
        analysis: {
          emotionalPalette: ['Measured', 'Curatorial'],
          recurringThemes: [chamberTitle, String(tasteHeadline)],
          centralMetaphor: chamberDesc,
          vibeIndex: ['Archival', 'Live Workbench'],
          visualPalette: ['#141413', '#FBF9F5', '#5C3A52', '#109E6C'],
        },
        tombstone: {
          title: `${chamberTitle} — Active Workbench`,
          temporal_range: new Date().getFullYear().toString(),
          materials: 'Archival workbench notes, living chamber context',
          source: 'Mimi Workbench Session',
          accession_note: chamberDesc,
        },
      },
    };
  }, [isArchivistOracleOpen, appState, zineMetadata, uid, viewMode, profile, navItems]);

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
      className={`min-h-screen w-full bg-nous-base text-nous-text flex flex-col overflow-x-clip transition-[padding] duration-300 ${
        showPinnedRailPadding ? (isRailExpanded ? 'lg:pl-[244px]' : 'lg:pl-[74px]') : ''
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
        isExpanded={isRailExpanded}
        canDockRail={canDockRail}
        onTogglePin={handleToggleRailPin}
        onToggleExpand={handleToggleRailExpand}
        onOpenCommand={() => setIsCommandOpen(true)}
      />
      <SonicDecouplingPlayer isActive={true} />
      {isNoteOpen && (
        <Suspense fallback={null}>
          <CuratorNote isOpen={isNoteOpen} onClose={() => setIsNoteOpen(false)} />
        </Suspense>
      )}
      {isIdentityShareOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}
      {isSentinelOpen && (
        <Suspense fallback={null}>
          <SovereignEscapeModal
            isOpen={isSentinelOpen}
            onClose={() => setIsSentinelOpen(false)}
            shareTitle={zineMetadata?.title}
          />
        </Suspense>
      )}
      {isSystemManualOpen && (
        <Suspense fallback={null}>
          <SystemManualModal
            isOpen={isSystemManualOpen}
            onClose={() => setIsSystemManualOpen(false)}
          />
        </Suspense>
      )}
      {isAddToHomeScreenOpen && (
        <Suspense fallback={null}>
          <AddToHomeScreenModal
            isOpen={isAddToHomeScreenOpen}
            onClose={() => setIsAddToHomeScreenOpen(false)}
          />
        </Suspense>
      )}
      {isFirstVisitOpen && !isOnboardingOpen && !isSentinelOpen && (
        <Suspense fallback={null}>
          <FirstVisitInvitationModal
            isOpen={true}
            onStartEdition={handleStartFirstEdition}
            onDismissLater={handleDismissFirstVisit}
            onOpenCalibration={() => {
              handleDismissFirstVisit();
              setViewMode('tailor');
              setAppState(AppState.IDLE);
            }}
          />
        </Suspense>
      )}
      {proposeMintState.open && (
        <Suspense fallback={null}>
          <MimiMintProposalModal
            isOpen={true}
            sourceContext={proposeMintState.sourceContext}
            onClose={() => setProposeMintState({ open: false, sourceContext: null })}
            onIssued={() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('mimi:mint-edition-issued'));
              }
            }}
            onUseInStudio={(editionId, componentRevision) => {
              setProposeMintState({ open: false, sourceContext: null });
              try {
                window.sessionStorage.setItem(
                  'mimi_active_mint_selection',
                  JSON.stringify({ editionId, componentRevision })
                );
              } catch {
                // Ignore storage errors
              }
              window.dispatchEvent(
                new CustomEvent('mimi:mint-edition-selected', {
                  detail: { editionId, componentRevision },
                })
              );
              setViewMode('studio');
              setAppState(AppState.IDLE);
            }}
          />
        </Suspense>
      )}
      {isOnboardingOpen && (
        <Suspense fallback={null}>
          <OnboardingModal onClose={() => setIsOnboardingOpen(false)} />
        </Suspense>
      )}
      {appState === AppState.THINKING && (
        <ElevatorLoader
          onCancel={handleCancelGeneration}
          stageLabel={elevatorStage}
        />
      )}

      {/* Mimi Query Intelligence v1 — Global Command & Cross-Chamber Query Bar (Cmd+K) */}
      {isCommandOpen && (
        <Suspense fallback={null}>
          <MimiQueryModal
            isOpen={isCommandOpen}
            onClose={() => setIsCommandOpen(false)}
            uid={uid}
            query={commandQuery}
            onQueryChange={setCommandQuery}
            viewMode={viewMode}
            isFocusMode={isFocusMode}
            onToggleFocusMode={() => setIsFocusMode((prev) => !prev)}
            navItems={navItems}
            onSelectChamber={(id) => {
              setViewMode(id);
              setAppState(AppState.IDLE);
            }}
            onLaunchScryWithSeed={handleLaunchScryWithSeed}
            commandAnchors={commandAnchors}
            commandVersions={commandVersions}
          />
        </Suspense>
      )}

      {/* Folio Editorial Navigation Header */}
      <div
        className={`sticky top-0 z-50 pointer-events-none transition-all duration-500 ease-in-out ${
          isZenMode ? 'opacity-0 -translate-y-6 h-0 overflow-hidden' : 'opacity-100 h-auto'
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
          onOpenByokModal={() => setPatronageModalState({ open: true, tab: 'byok' })}
          onOpenArchivistOracle={() => setIsArchivistOracleOpen(true)}
          isArchivistOracleOpen={isArchivistOracleOpen}
          onOpenDirectory={() => setIsMenuOpen(true)}
          isFocusMode={isFocusMode}
        />
      </div>

      <RecordSaveStatus />

      {isSafeBootMode() && !isZenMode && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-amber-500/30 bg-amber-500/10 px-4 sm:px-6 py-2.5 text-nous-text"
        >
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
            <div className="font-sans text-xs text-nous-text/90">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold mr-2">
                Safe Recovery Mode
              </span>
              Background caches and heavy draft media were paused after repeated reloads so your saved work stays safe.
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  void clearBrowserCachesAndServiceWorkers().finally(() => exitSafeBootMode());
                }}
                className="px-3 py-1.5 rounded-lg border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[10px] uppercase tracking-wider text-nous-text cursor-pointer"
              >
                Reset Cache &amp; Resume
              </button>
              <button
                type="button"
                onClick={() => exitSafeBootMode()}
                className="px-3 py-1.5 rounded-lg bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] uppercase tracking-wider cursor-pointer"
              >
                Normal Mode
              </button>
            </div>
          </div>
        </div>
      )}

      {checkoutBanner && !isZenMode && (
        <div
          role="status"
          aria-live="polite"
          data-testid="commerce-checkout-banner"
          className={`border-b px-4 sm:px-6 py-3 transition-colors ${
            checkoutBanner.tone === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-nous-text'
              : checkoutBanner.tone === 'warning'
              ? 'bg-amber-500/10 border-amber-500/30 text-nous-text'
              : checkoutBanner.tone === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-nous-text'
              : 'bg-nous-surface border-nous-border text-nous-text'
          }`}
        >
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-widest font-semibold">
                {checkoutBanner.headline}
              </div>
              <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                {checkoutBanner.detail}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {checkoutBanner.requiresRefresh && (
                <button
                  type="button"
                  disabled={isCommerceLoading}
                  onClick={() => refreshCommerceSnapshot()}
                  className="px-3 py-1.5 rounded-lg border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[10px] uppercase tracking-wider text-nous-text cursor-pointer disabled:opacity-50"
                >
                  {isCommerceLoading ? 'Checking...' : 'Refresh Status'}
                </button>
              )}
              {viewMode !== 'profile' && (
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('profile');
                    setAppState(AppState.IDLE);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                >
                  Open Patronage
                </button>
              )}
              <button
                type="button"
                onClick={dismissCheckoutBanner}
                aria-label="Dismiss membership notice"
                className="px-2.5 py-1.5 rounded-lg border border-nous-border/70 hover:border-nous-text font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main
        className={`relative flex-1 w-full min-w-0 transition-all duration-500 ease-in-out ${
          isFocusMode ? 'flex flex-col items-center justify-center pt-4 pb-20 sm:pt-8 sm:pb-16' : ''
        }`}
      >
        <div
          className={`w-full min-w-0 transition-all duration-500 ease-in-out ${
            isFocusMode ? 'max-w-4xl mx-auto' : ''
          }`}
        >
        {isFocusMode && !isZenMode && (
          <FocusPomodoroTimer onStatusChange={handleFocusTimerStatusChange} />
        )}
        <AppErrorBoundary key={`${viewMode}:${appState}`} scopeLabel={`Chamber · ${viewMode}`}>
        {appState === AppState.REVEALED && zineMetadata ? (
          <div className="w-full">
            {initialSharedZine && onSwitchSharedToMonograph && (
              <div
                data-testid="shared-zine-reader-mode-bar"
                className="no-print max-w-6xl mx-auto px-4 sm:px-6 md:px-10 pt-3 pb-1 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#0D7A53]" />
                  <span>
                    Shared Edition · Zine Read View
                    {sharedZineSharePath ? ` · ${sharedZineSharePath}` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="switch-to-monograph-view-btn"
                    onClick={onSwitchSharedToMonograph}
                    className="px-3 py-1.5 rounded-full border border-nous-border bg-white/85 dark:bg-zinc-900 hover:border-nous-text text-nous-text font-mono text-[9.5px] uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <BookOpen size={11} className="text-[#0D7A53]" />
                    <span>Monograph View</span>
                  </button>
                  {onExitSharedZine && (
                    <button
                      type="button"
                      onClick={onExitSharedZine}
                      className="px-3 py-1.5 rounded-full border border-nous-border/70 bg-transparent hover:border-nous-text text-nous-subtle hover:text-nous-text font-mono text-[9.5px] uppercase tracking-[0.16em] transition-colors cursor-pointer"
                    >
                      Open Studio
                    </button>
                  )}
                </div>
              </div>
            )}
            <Suspense fallback={<ChamberLoadingFallback />}>
              <AnalysisDisplay
                key={zineMetadata.id}
                metadata={zineMetadata}
                previousVariant={previousZineVariant}
                onReset={() => {
                  if (onExitSharedZine) {
                    onExitSharedZine();
                  } else {
                    setAppState(AppState.IDLE);
                  }
                }}
                onRefineInStudio={(z) => {
                  if (onExitSharedZine) {
                    onExitSharedZine();
                  }
                  handleRefineInStudio(z);
                }}
                onRegenerateZine={handleRegenerateZine}
                onOpenSovereignModal={() => setPatronageModalState({ open: true, tab: 'plans' })}
                onBeginContinuum={(prompt, tone) => {
                  if (onExitSharedZine) {
                    onExitSharedZine();
                  }
                  handleBeginContinuum(prompt, tone, zineMetadata);
                }}
                onStageContinuumBridge={(sourceZine) => {
                  if (onExitSharedZine) {
                    onExitSharedZine();
                  }
                  handleStageContinuumBridge(sourceZine);
                }}
                onLaunchScry={(seed) => {
                  if (onExitSharedZine) {
                    onExitSharedZine();
                  }
                  handleLaunchScryWithSeed(seed);
                }}
                onSendToLoom={(zine) => {
                  if (onExitSharedZine) {
                    onExitSharedZine();
                  }
                  setPendingLoomZineHandoff(zine);
                  setAppState(AppState.IDLE);
                  setViewMode('the_loom');
                }}
                onOpenFoundry={() => {
                  if (onExitSharedZine) {
                    onExitSharedZine();
                  }
                  setAppState(AppState.IDLE);
                  setViewMode('foundry');
                }}
                generationError={generationError}
                onRetryGeneration={handleRetryGeneration}
                onCreateFallbackDraft={handleCreateExplicitFallbackDraft}
                onDismissGenerationError={() => setGenerationError(null)}
              />
            </Suspense>
          </div>
        ) : (
          <Suspense fallback={<ChamberLoadingFallback />}>
            <div className="w-full min-w-0">
            {viewMode === 'dossier' && (
              <AestheticDossier
                onApplyToStudio={() => {
                  setViewMode('studio');
                }}
                onExploreInScry={handleLaunchScryWithSeed}
                onOpenTailor={() => setViewMode('tailor')}
                onOpenPocket={() => setViewMode('archive')}
                onOpenFoundry={() => setViewMode('foundry')}
                onOpenLoom={() => setViewMode('the_loom')}
              />
            )}
            {viewMode === 'studio' && (
              userLoading ? (
                <ChamberLoadingFallback />
              ) : (
                <InputStudio
                  key={uid}
                  openPocketPicker={pocketPickerRequested}
                  onConsumePocketPickerRequest={() => setPocketPickerRequested(false)}
                  onRefine={handleRefine}
                  isThinking={appState === AppState.THINKING}
                  onOpenTailor={() => setViewMode('tailor')}
                  onOpenAnchors={() => setViewMode('archive')}
                  onOpenDollPassport={() => {
                    try {
                      sessionStorage.setItem('mimi_pending_archive_tab', 'dolls');
                    } catch {
                      // Ignore storage errors
                    }
                    setViewMode('archive');
                  }}
                  onOpenScry={(seedQuery) => handleLaunchScryWithSeed(seedQuery || '')}
                  onOpenDossier={() => setViewMode('dossier')}
                  onOpenFoundry={() => setViewMode('foundry')}
                  onOpenByokPanel={() => setPatronageModalState({ open: true, tab: 'byok' })}
                  isFocusMode={isFocusMode}
                  generationError={generationError}
                  onRetryGeneration={handleRetryGeneration}
                  onCreateFallbackDraft={handleCreateExplicitFallbackDraft}
                  onDismissGenerationError={() => setGenerationError(null)}
                  initialTreatment={pendingStudioTreatment}
                  onConsumeInitialTreatment={() => setPendingStudioTreatment(null)}
                  initialStudioMode={pendingStudioShootPlateMode ? 'shoot_plate' : 'compose'}
                  onConsumeInitialStudioMode={() => setPendingStudioShootPlateMode(false)}
                />
              )
            )}
            {viewMode === 'tailor' && (
              userLoading ? (
                <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 flex items-center justify-center text-center">
                  <p role="status" className="font-mono text-xs uppercase tracking-[0.2em] text-nous-subtle break-words">
                    Loading your Tailor profile…
                  </p>
                </div>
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
                incomingContext={scryContext}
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
            {(viewMode === 'clique' || (viewMode as any) === 'proscenium') && (
              <ProsceniumView
                initialTab={prosceniumTab}
                onSelectZine={(z) => {
                  setZineMetadata(z);
                  setAppState(AppState.REVEALED);
                  if ((z as any)?.__chunkedCloudRouteKey) {
                    void import('./services/sharedPublicationStore')
                      .then((m) => m.hydrateSelectedSharedZineIfChunked(z))
                      .then((fullZine) => {
                        setZineMetadata((current) =>
                          current && current.id === z.id ? fullZine : current
                        );
                      })
                      .catch(() => {});
                  }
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
                onOpenDollPassport={() => {
                  try {
                    sessionStorage.setItem(
                      'mimi_pending_vault_focus',
                      JSON.stringify({ tab: 'account', sectionId: 'vault-doll-passport' })
                    );
                  } catch {
                    // ignore storage errors
                  }
                  setViewMode('profile');
                  setAppState(AppState.IDLE);
                  window.setTimeout(() => {
                    window.dispatchEvent(
                      new CustomEvent('mimi:open-vault-focus', {
                        detail: { tab: 'account', sectionId: 'vault-doll-passport' },
                      })
                    );
                  }, 150);
                }}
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
                  if ((z as any)?.__chunkedCloudRouteKey) {
                    void import('./services/sharedPublicationStore')
                      .then((m) => m.hydrateSelectedSharedZineIfChunked(z))
                      .then((fullZine) => {
                        setZineMetadata((current) =>
                          current && current.id === z.id ? fullZine : current
                        );
                      })
                      .catch(() => {});
                  }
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
                  setPendingStudioShootPlateMode(false);
                  setViewMode('studio');
                  setAppState(AppState.IDLE);
                }}
                onShootPlateInStudio={(recipe) => {
                  setPendingStudioTreatment(recipe);
                  setPendingStudioShootPlateMode(true);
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
                onNavigatePath={(path) => {
                  if (typeof window !== 'undefined') {
                    window.history.pushState({}, '', path);
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }
                }}
              />
            )}
            {viewMode === 'the_loom' && !userLoading && (
              <TheLoomChamber
                key={uid}
                uid={uid}
                zines={
                  pendingLoomZineHandoff &&
                  !getLocalZines(uid).some((z) => z.id === pendingLoomZineHandoff.id)
                    ? [pendingLoomZineHandoff, ...getLocalZines(uid)]
                    : getLocalZines(uid)
                }
                pocketItems={getLocalPocket(uid)}
                tailorCalibration={(profile as any)?.tailorCalibration || null}
                incomingZineHandoff={pendingLoomZineHandoff}
                onConsumeZineHandoff={() => setPendingLoomZineHandoff(null)}
                onDispatchToChamber={(dispatch) => {
                  setAppState(AppState.IDLE);
                  if (dispatch.targetChamber === 'studio' || dispatch.targetChamber === 'lyria') {
                    try {
                      localStorage.setItem('mimi_pending_studio_prompt', dispatch.directivePrompt);
                    } catch {}
                    setViewMode('studio');
                    window.dispatchEvent(
                      new CustomEvent('mimi:bridge-to-studio', {
                        detail: { promptText: dispatch.directivePrompt },
                      })
                    );
                  } else if (dispatch.targetChamber === 'pocket') {
                    setViewMode('archive');
                  } else if (dispatch.targetChamber === 'darkroom') {
                    setViewMode('darkroom');
                  } else if (dispatch.targetChamber === 'scry') {
                    handleLaunchScryWithSeed(dispatch.directivePrompt);
                  } else if (dispatch.targetChamber === 'tailor') {
                    setViewMode('tailor');
                  } else if (
                    dispatch.targetChamber === 'scribe' ||
                    dispatch.targetChamber === 'the_edit'
                  ) {
                    setViewMode('the_edit');
                  } else if (dispatch.targetChamber === 'proscenium') {
                    setViewMode('clique');
                  } else {
                    setViewMode('dossier');
                  }
                }}
              />
            )}
            {viewMode === 'foundry' && !userLoading && (
              <FoundryChamber
                key={uid}
                onOpenStudio={() => {
                  setViewMode('studio');
                  setAppState(AppState.IDLE);
                }}
                onOpenMembership={(tab = 'plans') =>
                  setPatronageModalState({ open: true, tab })
                }
              />
            )}
            {viewMode === 'moodboard' && (
              <MoodboardComposer
                key={moodboardShareToken ? `share_${moodboardShareToken}` : uid}
                uid={uid}
                authorHandle={
                  (profile as any)?.handle ||
                  (profile as any)?.username ||
                  (profile as any)?.displayName ||
                  'curator'
                }
                sharedToken={moodboardShareToken}
                onClearSharedToken={() => {
                  setMoodboardShareToken(null);
                  if (typeof window !== 'undefined') {
                    window.history.replaceState({}, '', '/moodboard');
                  }
                }}
                onNavigateView={(nextView) => {
                  setViewMode(nextView);
                  setAppState(AppState.IDLE);
                }}
              />
            )}
            {viewMode === 'omni_loop' && (
              <OmniLoopWorld
                key={omniLoopInviteToken ? `invite_${omniLoopInviteToken}` : uid}
                uid={uid}
                authorHandle={
                  (profile as any)?.handle ||
                  (profile as any)?.username ||
                  (profile as any)?.displayName ||
                  'author'
                }
                inviteToken={omniLoopInviteToken}
                onClearInviteToken={() => {
                  setOmniLoopInviteToken(null);
                  if (typeof window !== 'undefined') {
                    window.history.replaceState({}, '', '/omni-loop');
                  }
                }}
                onExit={() => {
                  setViewMode('studio');
                  setAppState(AppState.IDLE);
                }}
                onNavigateView={(nextView) => {
                  setViewMode(nextView);
                  setAppState(AppState.IDLE);
                }}
              />
            )}
            </div>
          </Suspense>
        )}
        </AppErrorBoundary>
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
          <div className="md:hidden px-5 pt-6 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] sm:pb-12 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <MimiWordmark height={18} title="Mimi::you" className="text-nous-text opacity-90 shrink-0" />
                <span className="h-3.5 w-px bg-nous-border/80 shrink-0" aria-hidden="true" />
                <FooterProvenanceIndicator
                  variant="mobile"
                  isCloudAccount={isCloudUser(uid)}
                  onOpenColophon={() => {
                    setViewMode('colophon');
                    setAppState(AppState.IDLE);
                  }}
                />
              </div>
              <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle/75 tabular-nums shrink-0">
                v1.0
              </span>
            </div>

            <nav
              aria-label="Footer navigation"
              className="grid grid-cols-2 gap-x-4 gap-y-0.5 pt-3 border-t border-nous-border/40 font-mono text-[10.5px] uppercase tracking-[0.12em]"
            >
              <button
                type="button"
                onClick={() => setIsMenuOpen(true)}
                className="min-h-[44px] flex items-center text-left text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                Directory
              </button>
              <a className="min-h-[44px] flex items-center hover:underline" href="/explore" target="_blank" rel="noopener noreferrer">Explore editions ↗</a>
              <a
                href="/colophon"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  setViewMode('colophon');
                  setAppState(AppState.IDLE);
                }}
                className="min-h-[44px] flex items-center text-left text-nous-subtle hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer"
              >
                Colophon
              </a>
              <a
                href="/field-guide"
                className="min-h-[44px] flex items-center text-left text-nous-subtle hover:text-nous-text hover:underline underline-offset-4 transition-colors"
              >
                Field Guide
              </a>
              <button
                type="button"
                data-testid="footer-curator-note-mobile"
                onClick={() => setIsNoteOpen(true)}
                className="min-h-[44px] flex items-center text-left text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                Curator’s Note
              </button>
              <button
                type="button"
                onClick={() => setIsFirstVisitOpen(true)}
                className="min-h-[44px] flex items-center text-left text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                How Mimi Works
              </button>
              <button
                type="button"
                onClick={() => setPatronageModalState({ open: true, tab: 'plans' })}
                className="min-h-[44px] flex items-center text-left text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                Patronage
              </button>
              <button
                type="button"
                data-testid="footer-byok-mobile"
                onClick={() => setPatronageModalState({ open: true, tab: 'byok' })}
                className="min-h-[44px] flex items-center text-left text-[#0D7A53] dark:text-emerald-300 font-semibold hover:underline underline-offset-4 transition-colors cursor-pointer"
              >
                BYOK API Key
              </button>
              <button
                type="button"
                onClick={() => setIsAddToHomeScreenOpen(true)}
                className="min-h-[44px] flex items-center text-left text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                Home Screen
              </button>
              <a
                href="/privacy"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  window.history.pushState({}, '', '/privacy');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
                className="min-h-[44px] flex items-center hover:text-nous-text hover:underline transition-colors"
              >
                Privacy
              </a>
              <a
                href="/tos"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  window.history.pushState({}, '', '/tos');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
                className="min-h-[44px] flex items-center hover:text-nous-text hover:underline transition-colors"
              >
                Terms
              </a>
            </nav>

            <div className="pt-3 border-t border-nous-border/40 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                Social
              </span>
              <MimiSocialLinks variant="footer" />
            </div>
          </div>

          {/* Desktop Editorial Footer */}
          <div className="hidden md:flex flex-col gap-3 px-8 lg:px-12 py-5 text-[10px] font-mono uppercase tracking-[0.15em]">
            <div className="flex items-center justify-between gap-6">
              <div className="flex items-center gap-3 shrink-0">
                <MimiWordmark height={18} title="Mimi::you" className="text-nous-text opacity-85 shrink-0" />
                <span className="h-3.5 w-px bg-nous-border/80 shrink-0" aria-hidden="true" />
                <FooterProvenanceIndicator
                  variant="desktop"
                  isCloudAccount={isCloudUser(uid)}
                  onOpenColophon={() => {
                    setViewMode('colophon');
                    setAppState(AppState.IDLE);
                  }}
                />
              </div>

              <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-end gap-x-5 gap-y-2">
                <button
                  type="button"
                  onClick={() => setIsMenuOpen(true)}
                  className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Directory
                </button>
                <a className="py-2 hover:underline" href="/explore" target="_blank" rel="noopener noreferrer">Explore editions ↗</a>
                <a
                  href="/colophon"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    setViewMode('colophon');
                    setAppState(AppState.IDLE);
                  }}
                  className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Colophon
                </a>
                <a
                  href="/field-guide"
                  className="hover:text-nous-text hover:underline underline-offset-4 transition-colors whitespace-nowrap"
                >
                  Field Guide
                </a>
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
                  data-testid="footer-byok-desktop"
                  onClick={() => setPatronageModalState({ open: true, tab: 'byok' })}
                  className="text-[#0D7A53] dark:text-emerald-300 font-semibold hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
                >
                  BYOK Key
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

            <div className="pt-2.5 border-t border-nous-border/40 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 pr-44">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <span className="text-[9.5px] tracking-[0.16em] text-nous-subtle/80">
                  @themimizine · @mimiyoustudio
                </span>
                <span className="h-3 w-px bg-nous-border/70" aria-hidden="true" />
                <MimiSocialLinks variant="footer" />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[9.5px] tracking-[0.14em]">
                <a
                  href="/colophon?tab=licenses"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    window.history.pushState({}, '', '/colophon?tab=licenses');
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }}
                  className="hover:text-nous-text hover:underline underline-offset-4 transition-colors whitespace-nowrap"
                >
                  Licenses
                </a>
                <a
                  href="/privacy"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    window.history.pushState({}, '', '/privacy');
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }}
                  className="hover:text-nous-text hover:underline underline-offset-4 transition-colors whitespace-nowrap"
                >
                  Privacy
                </a>
                <a
                  href="/tos"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    window.history.pushState({}, '', '/tos');
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }}
                  className="hover:text-nous-text hover:underline underline-offset-4 transition-colors whitespace-nowrap"
                >
                  Terms
                </a>
              </div>
            </div>
          </div>
        </footer>
      </div>
      )}

      {/* Floating Focus Mode Exit Pill when Focus Mode Active */}
      {isFocusMode && !isZenMode && (
        <div className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] right-4 sm:right-5 z-50 animate-in fade-in zoom-in-95 duration-200">
          <button
            type="button"
            data-testid="exit-focus-mode-btn"
            onClick={() => setIsFocusMode(false)}
            className="min-h-[44px] px-4 py-2 rounded-full bg-white/95 dark:bg-[#161514]/95 border border-nous-border hover:border-[#109E6C] shadow-lg backdrop-blur-md text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer tabular-nums"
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
        <div className="fixed top-[calc(1rem+env(safe-area-inset-top,0px))] right-4 sm:right-6 z-50 animate-in fade-in zoom-in-95 duration-300">
          <button
            type="button"
            onClick={() => setIsZenMode(false)}
            className="min-h-[44px] px-4 py-2.5 rounded-full bg-nous-surface/90 border border-[#109E6C]/50 shadow-2xl backdrop-blur-md text-nous-text font-mono text-xs uppercase tracking-wider flex items-center gap-2.5 hover:border-[#109E6C] hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/80 transition-all cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-[#109E6C] animate-pulse" />
            <span>Exit Zen Mode</span>
          </button>
        </div>
      )}

      {!isFocusMode && !isZenMode && (
        <PocketEditionInstallStrip
          activeAfterReveal={appState === AppState.REVEALED}
          onOpenInstallGuide={() => setIsAddToHomeScreenOpen(true)}
        />
      )}

      {/* Corner Bug Report & Correspondence Mark ("The Corps" · Spider / Ghost / Swan) */}
      {!isZenMode && <CorpsCornerWidget currentChamber={viewMode} />}

      {/* Floating Expandable Live Voice & Caption Translator Pill (hidden inside Zine Reader where UnifiedReaderActionPill combines both toolbars) */}
      {!(isZenMode || isFocusMode) && !(appState === AppState.REVEALED && zineMetadata) && (
        <FooterVoiceTranslatorToggle />
      )}

      {/* Calm offline notice reassuring creators that drafts continue saving locally */}
      <OfflineDraftBanner />

      {/* Patronage, Proscenium & Mimi Key Modal */}
      {patronageModalState.open && (
        <Suspense fallback={null}>
          <MembershipUpgradeModal
            isOpen={patronageModalState.open}
            initialTab={patronageModalState.tab}
            context={patronageModalState.context || null}
            onClose={() => setPatronageModalState((prev) => ({ ...prev, open: false, context: null }))}
            onOpenKeyVault={() => {
              setViewMode('profile');
              setAppState(AppState.IDLE);
            }}
          />
        </Suspense>
      )}

      {/* Global Header-Accessible Archivist & Oracle Salon Modal */}
      {isArchivistOracleOpen && globalSalonMetadata && (
        <Suspense fallback={null}>
          <ArchivistOracleModal
            isOpen={isArchivistOracleOpen}
            onClose={() => setIsArchivistOracleOpen(false)}
            metadata={globalSalonMetadata}
            standaloneMode={!(appState === AppState.REVEALED && zineMetadata)}
            onSaveSynthesisToEdition={
              appState === AppState.REVEALED && zineMetadata
                ? (synthesis) => {
                    setZineMetadata((prev) => {
                      if (!prev) return prev;
                      const existing = Array.isArray(prev.content.archivistOracleSyntheses)
                        ? prev.content.archivistOracleSyntheses
                        : [];
                      return {
                        ...prev,
                        content: {
                          ...prev.content,
                          archivistOracleSyntheses: [
                            synthesis,
                            ...existing.filter((item) => item.id !== synthesis.id),
                          ].slice(0, 12),
                        },
                      };
                    });
                  }
                : undefined
            }
            onFeedToContinuum={(continuumPrompt) => {
              setIsArchivistOracleOpen(false);
              handleBeginContinuum(continuumPrompt, globalSalonMetadata.tone || 'Chic');
            }}
          />
        </Suspense>
      )}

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

      {/* Hover & Focus Instant Bookmark / Quick Share Actions for .porcelain-card */}
      <PorcelainCardQuickActions />
    </div>
  );
};

const AppRoutes: React.FC = () => {
  const { user } = useUser();
  const [hashRoute, setHashRoute] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.hash : ''
  );
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : ''
  );
  const [searchQuery, setSearchQuery] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.search : ''
  );
  const [sharedZineInApp, setSharedZineInApp] = useState<{
    token: string;
    zine: ZineMetadata;
    sharePath: string;
  } | null>(null);
  const [forcedMonographToken, setForcedMonographToken] = useState<string | null>(null);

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

  const searchParams = useMemo(
    () => (typeof window !== 'undefined' ? new URLSearchParams(searchQuery) : null),
    [searchQuery]
  );

  const hasMimiAppPresence = useMemo(() => {
    if (user && !user.isAnonymous) return true;
    if (typeof window === 'undefined') return false;
    const isStandaloneApp =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      (window.navigator as Navigator & { standalone?: boolean })?.standalone === true;
    if (isStandaloneApp) return true;
    try {
      return Boolean(
        window.localStorage.getItem('mimi_ghost_handle') ||
          window.localStorage.getItem('mimi_user_profile') ||
          window.localStorage.getItem('mimi_local_zines')
      );
    } catch {
      return false;
    }
  }, [user]);

  const handleExitSharedRoute = useCallback(() => {
    setSharedZineInApp(null);
    setForcedMonographToken(null);
    if (typeof window !== 'undefined') {
      window.location.hash = '';
      if (pathname.startsWith('/z/') || pathname.startsWith('/s/')) {
        window.history.pushState({}, '', '/');
      } else if (searchParams?.has('zine')) {
        const nextParams = new URLSearchParams(window.location.search);
        nextParams.delete('zine');
        nextParams.delete('view');
        const nextSearch = nextParams.toString();
        window.history.pushState({}, '', nextSearch ? `/?${nextSearch}` : '/');
      }
      setPathname('/');
      setHashRoute('');
      setSearchQuery('');
    }
  }, [pathname, searchParams]);

  const normalizedLegalPath =
    pathname.length > 1 ? pathname.replace(/\/+$/, '').toLowerCase() : pathname;
  if (normalizedLegalPath === '/privacy' || normalizedLegalPath === '/tos') {
    const legalDoc = normalizedLegalPath === '/privacy' ? 'privacy' : 'tos';
    return (
      <Suspense fallback={<ChamberLoadingFallback />}>
        <LegalDocumentView
          document={legalDoc}
          onNavigate={(targetPath) => {
            if (typeof window !== 'undefined') {
              window.history.pushState({}, '', targetPath);
              window.dispatchEvent(new PopStateEvent('popstate'));
            }
          }}
        />
      </Suspense>
    );
  }

  if (pathname.startsWith('/embed/stand/')) {
    const rest = pathname.replace('/embed/stand/', '').split('/').filter(Boolean);
    const embedHandle = decodeURIComponent(rest[0] || '');
    const embedKind = rest[1] || 'shelf';
    const embedIssueSlug = rest[2] ? decodeURIComponent(rest[2]) : undefined;
    if (embedHandle) {
      return (
        <Suspense fallback={<ChamberLoadingFallback />}>
          <StandEmbedWidget
            mode={embedKind === 'issue' ? 'issue' : 'shelf'}
            handle={embedHandle}
            issueSlug={embedIssueSlug}
          />
        </Suspense>
      );
    }
  }

  if (pathname.startsWith('/embed/edition/')) {
    const slug = decodeURIComponent(pathname.replace('/embed/edition/', '').split('/')[0] || '');
    if (slug) {
      return (
        <Suspense fallback={<ChamberLoadingFallback />}>
          <MimiMintEmbedView editionSlug={slug} />
        </Suspense>
      );
    }
  }

  if (pathname.startsWith('/editions/') || pathname.startsWith('/mint/')) {
    const prefix = pathname.startsWith('/editions/') ? '/editions/' : '/mint/';
    const slug = decodeURIComponent(pathname.replace(prefix, '').split('/')[0] || '');
    if (slug) {
      return (
        <Suspense fallback={<ChamberLoadingFallback />}>
          <MimiMintEditionView
            editionSlug={slug}
            onExit={() => {
              if (typeof window !== 'undefined') {
                window.history.pushState({}, '', '/proscenium');
                setPathname('/proscenium');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }
            }}
          />
        </Suspense>
      );
    }
  }

  if (pathname.startsWith('/embed/edit/')) {
    const token = pathname.replace('/embed/edit/', '').split('/')[0] || '';
    return (
      <Suspense fallback={<ChamberLoadingFallback />}>
        <StandaloneEmbedView token={token} />
      </Suspense>
    );
  }

  if (pathname.startsWith('/@')) {
    const standSegments = pathname.slice(2).split('/').filter(Boolean);
    const standHandle = decodeURIComponent(standSegments[0] || '');
    const standIssueSlug = standSegments[1] ? decodeURIComponent(standSegments[1]) : undefined;
    if (standHandle) {
      return (
        <Suspense fallback={<ChamberLoadingFallback />}>
          <UserStandView handle={standHandle} initialIssueSlug={standIssueSlug} />
        </Suspense>
      );
    }
  }

  if (hashRoute.startsWith('#handshake/')) {
    const rawHandshake = hashRoute.slice('#handshake/'.length).split('?')[0].split('/')[0] || '';
    const handshakeHandle = decodeURIComponent(rawHandshake).replace(/^@+/, '').trim();
    if (handshakeHandle) {
      return (
        <Suspense fallback={<ChamberLoadingFallback />}>
          <UserStandView handle={handshakeHandle} />
        </Suspense>
      );
    }
  }

  const customDomainStandBoot =
    typeof window !== 'undefined'
      ? (window as unknown as {
          __MIMI_CUSTOM_DOMAIN_STAND__?: { handle?: string; resolvedBy?: string };
        }).__MIMI_CUSTOM_DOMAIN_STAND__
      : undefined;

  if (
    customDomainStandBoot?.resolvedBy === 'custom_domain' &&
    customDomainStandBoot.handle &&
    !pathname.startsWith('/z/') &&
    !pathname.startsWith('/s/') &&
    !pathname.startsWith('/embed/')
  ) {
    const customSegments = pathname.split('/').filter(Boolean);
    return (
      <Suspense fallback={<ChamberLoadingFallback />}>
        <UserStandView
          handle={customDomainStandBoot.handle}
          customDomainHost={typeof window !== 'undefined' ? window.location.hostname : undefined}
          initialIssueSlug={customSegments[0] ? decodeURIComponent(customSegments[0]) : undefined}
        />
      </Suspense>
    );
  }

  const publishedToken =
    pathname.startsWith('/z/')
      ? pathname.replace('/z/', '').split('/')[0]
      : pathname.startsWith('/s/')
      ? pathname.replace('/s/', '').split('/')[0]
      : hashRoute.startsWith('#zine/')
      ? hashRoute.replace('#zine/', '').split('?')[0]
      : searchParams?.get('zine') || '';

  const requestedViewParam = (searchParams?.get('view') || '').toLowerCase();
  const isEmbedRequest =
    searchParams?.get('embed') === '1' || searchParams?.get('embed') === 'true';

  const shouldAutoOpenZineReader = Boolean(
    publishedToken &&
      !isEmbedRequest &&
      forcedMonographToken !== publishedToken &&
      requestedViewParam !== 'monograph' &&
      (requestedViewParam === 'zine' || hasMimiAppPresence)
  );

  if (publishedToken) {
    if (sharedZineInApp && sharedZineInApp.token === publishedToken) {
      return (
        <MainApp
          initialSharedZine={sharedZineInApp.zine}
          sharedZineSharePath={sharedZineInApp.sharePath}
          onSwitchSharedToMonograph={() => {
            setForcedMonographToken(publishedToken);
            setSharedZineInApp(null);
          }}
          onExitSharedZine={handleExitSharedRoute}
        />
      );
    }

    return (
      <Suspense fallback={<ChamberLoadingFallback />}>
        <PublishedZineReader
          slugOrToken={publishedToken}
          autoOpenInZineReader={shouldAutoOpenZineReader}
          onOpenInZineReader={(resolvedZine) => {
            setForcedMonographToken(null);
            setSharedZineInApp({
              token: publishedToken,
              zine: resolvedZine,
              sharePath: pathname || `/s/${publishedToken}`,
            });
          }}
          onNavigateToSlug={(slug) => {
            setSharedZineInApp(null);
            setForcedMonographToken(null);
            if (typeof window !== 'undefined') {
              window.location.hash = '';
              window.history.pushState({}, '', buildCanonicalZinePath(slug));
              window.dispatchEvent(new PopStateEvent('popstate'));
            }
          }}
          onOpenFieldGuide={(suiteSlug) => {
            setSharedZineInApp(null);
            if (typeof window !== 'undefined') {
              window.location.hash = '';
              const target = suiteSlug
                ? `/field-guide?suite=${encodeURIComponent(suiteSlug)}`
                : '/field-guide';
              window.history.pushState({}, '', target);
              setPathname('/field-guide');
              setSearchQuery(suiteSlug ? `?suite=${encodeURIComponent(suiteSlug)}` : '');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }
          }}
          onNavigateToChamber={(action) => {
            setSharedZineInApp(null);
            if (typeof window !== 'undefined') {
              const targetPath =
                action === 'open_doll_passport'
                  ? '/profile'
                  : action === 'open_edit_plates'
                  ? '/studio'
                  : action === 'review_edition'
                  ? '/proscenium'
                  : action === 'open_darkroom'
                  ? '/darkroom'
                  : '/foundry';
              window.location.hash = '';
              window.history.pushState({}, '', targetPath);
              setPathname(targetPath);
              setHashRoute('');
              window.dispatchEvent(new PopStateEvent('popstate'));
              if (action === 'open_doll_passport') {
                try {
                  sessionStorage.setItem(
                    'mimi_pending_vault_focus',
                    JSON.stringify({ tab: 'account', sectionId: 'vault-doll-passport' })
                  );
                } catch {
                  // ignore storage errors
                }
                window.setTimeout(() => {
                  window.dispatchEvent(
                    new CustomEvent('mimi:open-vault-focus', {
                      detail: { tab: 'account', sectionId: 'vault-doll-passport' },
                    })
                  );
                }, 150);
              }
            }
          }}
          onExitReader={handleExitSharedRoute}
        />
      </Suspense>
    );
  }

  return <MainApp />;
};

export default function App() {
  return (
    <ThemeProvider>
      <UserProvider>
        <LiveTranslationProvider>
          <AppRoutes />
          <LazyLiveTranslationModalGate />
          <LazyExportSheetsGate />
          <StorageHygieneBanner />
        </LiveTranslationProvider>
      </UserProvider>
    </ThemeProvider>
  );
}


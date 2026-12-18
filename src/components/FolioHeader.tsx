import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Search,
  User,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Square,
  Loader2,
  Sparkles,
  Wand2,
  Compass,
  Network,
  Archive,
  Eye,
  Sliders,
  MessageSquare,
  Radio,
  Share2,
  Info,
  Shield,
  HelpCircle,
  BookOpen,
  ShoppingBag,
  Shirt,
  CheckCircle2,
  Circle,
  ArrowRight,
  Maximize2,
  MoreHorizontal,
  Pin,
  PinOff,
  Feather,
  Key,
  Globe,
  Layers,
  Stamp,
  Menu,
  ChevronDown,
} from 'lucide-react';
import { PALETTES, useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { useLiveTranslation } from '../contexts/LiveTranslationContext';
import { PalettePicker } from '../design-system/components/PalettePicker';
import { ViewMode } from './NavigationMenu';
import { CHAMBER_WORKBENCH_DATA } from './WorkbenchFold';
import { MimiWordmark } from './MimiWordmark';
import { triggerHaptic } from '../utils/haptics';
import { hasActiveSovereignToken } from '../utils/sovereignApiVault';
import {
  getSavedSoundscapePreset,
  getSavedSoundscapeVolume,
  SOUNDSCAPE_PRESETS,
  soundscapeEngine,
  SoundscapePresetId,
} from '../utils/soundscapeEngine';
import { SonicDecouplingPlayer } from './SonicDecouplingPlayer';
import { getTierDisplayMeta } from '../utils/founderAndTierDiscernment';
import { useByokStatus } from '../utils/byokVault';
import { AsterismIcon } from './AsterismIcon';
import {
  useScrollHideNav,
  NAV_SPRING_DRAWER_OPEN,
  NAV_SPRING_DRAWER_CLOSE,
  NAV_REDUCED_MOTION_TRANSITION,
} from '../hooks/useScrollHideNav';

interface FolioHeaderProps {
  activeView: ViewMode;
  onSelectView: (view: ViewMode) => void;
  userHandle?: string;
  isSwan?: boolean;
  onOpenCommand: () => void;
  onOpenIdentityShare: () => void;
  onOpenSentinel: () => void;
  onOpenCuratorNote: () => void;
  onOpenOnboarding: () => void;
  onOpenSystemManual: () => void;
  onResetAppState: () => void;
  onToggleZenMode?: () => void;
  isZenMode?: boolean;
  isRailPinned?: boolean;
  canDockRail?: boolean;
  onTogglePinRail?: () => void;
  onOpenPatronageModal?: () => void;
  onOpenByokModal?: () => void;
  onOpenArchivistOracle?: () => void;
  isArchivistOracleOpen?: boolean;
  onOpenDirectory?: () => void;
  isFocusMode?: boolean;
}

export const FolioHeader: React.FC<FolioHeaderProps> = ({
  activeView,
  onSelectView,
  userHandle = 'subject_01',
  onOpenCommand,
  onOpenIdentityShare,
  onOpenSentinel,
  onOpenCuratorNote,
  onOpenOnboarding,
  onOpenSystemManual,
  onResetAppState,
  onToggleZenMode,
  isZenMode = false,
  isRailPinned = false,
  canDockRail = false,
  onTogglePinRail,
  onOpenPatronageModal,
  onOpenByokModal,
  onOpenArchivistOracle,
  isArchivistOracleOpen = false,
  onOpenDirectory,
  isFocusMode = false,
}) => {
  const { theme, toggleTheme, currentPalette, applyPalette } = useTheme();
  const byokStatus = useByokStatus();
  const {
    user,
    profile,
    sonicDecouplingEnabled,
    setSonicDecouplingEnabled,
    activeTier,
    isPrivilegedCurator,
  } = useUser();
  const {
    targetLanguage,
    languageMeta,
    isTranslating,
    openTranslationModal,
  } = useLiveTranslation();
  const isGhostEntry = !user || user.isAnonymous || (user.uid || '').startsWith('ghost_');
  const headerTierMeta = getTierDisplayMeta(activeTier, {
    isGhost: isGhostEntry,
    isPrivilegedCurator,
  });
  const headerTierEmoji = headerTierMeta.emoji;
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isMobileOverflowOpen, setIsMobileOverflowOpen] = useState(false);
  const [isPlayingMimi, setIsPlayingMimi] = useState(false);
  const [isLoadingMimi, setIsLoadingMimi] = useState(false);
  const [completedTaskIds, setCompletedTaskIds] = useState<Record<string, boolean>>({});
  const [soundscapePreset, setSoundscapePreset] = useState<SoundscapePresetId>(() =>
    getSavedSoundscapePreset()
  );
  const [soundscapeVolume, setSoundscapeVolume] = useState<number>(() =>
    getSavedSoundscapeVolume()
  );

  const mimiAudioRef = useRef<HTMLAudioElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const { isNavHidden, revealNav } = useScrollHideNav({
    lockedOpen: isDrawerOpen || isMobileOverflowOpen || isZenMode || isFocusMode,
    resetKey: activeView,
  });
  const navDrawerTransition = prefersReducedMotion
    ? NAV_REDUCED_MOTION_TRANSITION
    : isNavHidden
      ? NAV_SPRING_DRAWER_CLOSE
      : NAV_SPRING_DRAWER_OPEN;

  // Keyboard Escape to close drawers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isDrawerOpen) setIsDrawerOpen(false);
        if (isMobileOverflowOpen) setIsMobileOverflowOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDrawerOpen, isMobileOverflowOpen]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      if (mimiAudioRef.current) {
        mimiAudioRef.current.pause();
      }
    };
  }, []);

  // Keep FolioHeader soundscapePreset and soundscapeVolume synced with AudioSessionController
  useEffect(() => {
    const handleSoundscapeSync = () => {
      const st = soundscapeEngine.getState();
      setSoundscapePreset(st.preset);
      setSoundscapeVolume(st.volume);
    };
    window.addEventListener('mimi:soundscape-state-changed', handleSoundscapeSync);
    return () =>
      window.removeEventListener('mimi:soundscape-state-changed', handleSoundscapeSync);
  }, []);

  const handleToggleMimiVoice = async () => {
    if (isPlayingMimi && mimiAudioRef.current) {
      mimiAudioRef.current.pause();
      mimiAudioRef.current.currentTime = 0;
      setIsPlayingMimi(false);
      return;
    }
    setIsLoadingMimi(true);
    try {
      const audio = new Audio('/assets/mimi_signature_intro.mp3');
      mimiAudioRef.current = audio;
      audio.onended = () => setIsPlayingMimi(false);
      audio.onerror = () => setIsPlayingMimi(false);
      await audio.play();
      setIsPlayingMimi(true);
    } catch (e) {
      console.warn('Mimi signature voice playback error:', e);
    } finally {
      setIsLoadingMimi(false);
    }
  };

  const chambers: {
    id: ViewMode;
    code: string;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'dossier',
      code: '00',
      label: 'Aesthetic Dossier',
      subtitle: 'Living Taste Identity & Provenance',
      icon: <BookOpen size={14} className="text-[#109E6C]" />,
    },
    {
      id: 'studio',
      code: '01',
      label: 'The Studio',
      subtitle: 'Structural Reading & Issue Binding',
      icon: <Sparkles size={14} className="text-[#109E6C]" />,
    },
    {
      id: 'tailor',
      code: '02',
      label: 'The Tailor',
      subtitle: 'Taste Calibration & Style DNA',
      icon: <Wand2 size={14} className="text-[#109E6C]" />,
    },
    {
      id: 'scry',
      code: '03',
      label: 'Scry Engine',
      subtitle: '6 Discovery Modes & Directives',
      icon: <Compass size={14} className="text-[#109E6C]" />,
    },
    {
      id: 'archive',
      code: '05',
      label: 'Stands & Pocket',
      subtitle: 'Foldered Specimen Cabinet',
      icon: <Archive size={14} className="text-[#109E6C]" />,
    },
    {
      id: 'mirror',
      code: '06',
      label: 'Obsidian Mirror',
      subtitle: '5-Part Contemplative Synthesis',
      icon: <Eye size={14} className="text-[#109E6C]" />,
    },
    {
      id: 'darkroom',
      code: '07',
      label: 'The Darkroom',
      subtitle: 'Image Reading & Shaders',
      icon: <Sliders size={14} className="text-[#109E6C]" />,
    },
    {
      id: 'foundry',
      code: '08',
      label: 'The Foundry',
      subtitle: 'Plate Architecture & Editable Layers',
      icon: <Stamp size={14} className="text-[#109E6C]" />,
    },
    {
      id: 'clique',
      code: '09',
      label: 'The Proscenium',
      subtitle: 'Public exhibitions, curated works & private circles.',
      icon: <Radio size={14} className="text-[#6E1E24]" />,
    },
    {
      id: 'the_edit',
      code: '10',
      label: 'The Edit',
      subtitle: 'Publishing & Shopify Embeds',
      icon: <ShoppingBag size={14} className="text-[#109E6C]" />,
    },
    {
      id: 'wardrobe',
      code: '11',
      label: 'The Wardrobe',
      subtitle: 'Garments, Objects & Capsules',
      icon: <Shirt size={14} className="text-[#109E6C]" />,
    },
    {
      id: 'profile',
      code: '12',
      label: 'Identity Vault',
      subtitle: 'Cosmic Coordinates & Swan Status',
      icon: <User size={14} className="text-[#109E6C]" />,
    },
    {
      id: 'colophon',
      code: '13',
      label: 'The Colophon',
      subtitle: 'Origin, Methodology & Chamber Guide',
      icon: <Feather size={14} className="text-[#109E6C]" />,
    },
    {
      id: 'the_loom',
      code: '14',
      label: 'The Loom',
      subtitle: 'Campaign Intelligence & Context Orchestration',
      icon: <Layers size={14} className="text-[#109E6C]" />,
    },
  ];

  const primaryShowcaseChambers: {
    id: ViewMode;
    label: string;
  }[] = [
    { id: 'studio', label: 'STUDIO' },
    { id: 'archive', label: 'POCKET' },
    { id: 'clique', label: 'PROSCENIUM' },
    { id: 'tailor', label: 'TAILOR' },
  ];

  const chamberGroups: {
    code: string;
    title: string;
    ids: ViewMode[];
  }[] = [
    {
      code: '01',
      title: 'Create & Publish',
      ids: ['studio', 'archive', 'darkroom', 'foundry', 'wardrobe', 'the_loom', 'the_edit'],
    },
    {
      code: '02',
      title: 'Discover & Map',
      ids: ['scry', 'mirror', 'clique'],
    },
    {
      code: '03',
      title: 'Identity & Origin',
      ids: ['dossier', 'tailor', 'profile', 'colophon'],
    },
  ];

  const handleSelectShowcaseChamber = (view: ViewMode) => {
    triggerHaptic('selection');
    setIsDrawerOpen(false);
    setIsMobileOverflowOpen(false);
    onResetAppState();
    onSelectView(view);
  };

  const activeChamberObj = chambers.find((c) => c.id === activeView);
  const workbenchData = CHAMBER_WORKBENCH_DATA[activeView] || CHAMBER_WORKBENCH_DATA.studio!;

  const isTaskDone = (taskId: string, defaultDone?: boolean) => {
    if (taskId in completedTaskIds) {
      return completedTaskIds[taskId];
    }
    return Boolean(defaultDone);
  };

  const toggleTaskDone = (taskId: string, defaultDone?: boolean) => {
    setCompletedTaskIds((prev) => ({
      ...prev,
      [taskId]: !isTaskDone(taskId, defaultDone),
    }));
  };

  const completedCount = workbenchData.tasks.filter((t) => isTaskDone(t.id, t.done)).length;

  return (
    <>
      {/* Backdrop when spring drawer or mobile overflow menu is open */}
      <AnimatePresence>
        {(isDrawerOpen || isMobileOverflowOpen) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              setIsDrawerOpen(false);
              setIsMobileOverflowOpen(false);
            }}
            aria-hidden="true"
            className={`fixed inset-0 z-40 pointer-events-auto ${
              isDrawerOpen ? 'bg-black/30 backdrop-blur-[2px]' : 'bg-transparent'
            }`}
          />
        )}
      </AnimatePresence>

      <motion.header
        ref={headerRef}
        initial={false}
        animate={{
          y: isNavHidden ? (prefersReducedMotion ? 0 : '-110%') : 0,
          opacity: isNavHidden ? 0 : 1,
        }}
        transition={navDrawerTransition}
        onFocusCapture={revealNav}
        data-nav-hidden={isNavHidden ? 'true' : 'false'}
        style={{
          backgroundColor: 'var(--color-surface)',
          color: 'var(--color-foreground)',
          borderColor: 'var(--color-border)',
          willChange: 'transform, opacity',
        }}
        className={`sticky top-0 z-40 bg-nous-surface text-nous-text border-b border-nous-border transition-colors duration-200 pt-[env(safe-area-inset-top,0px)] shadow-2xs ${
          isNavHidden ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        {/* Primary Masthead Row — Calm Single-Row Mobile Top Bar & Serene Centered Desktop Editorial Masthead */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-[54px] sm:h-24 flex items-center justify-between gap-2 sm:gap-4 relative">
          {/* Left Column: Mobile clearance for fixed RibbonIndex bookmark + quiet desktop Chamber Switcher */}
          <div
            className={`flex-1 flex items-center justify-start min-w-0 pl-10 ${
              isRailPinned ? 'sm:pl-12 lg:pl-0' : 'sm:pl-12'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setIsMobileOverflowOpen(false);
                if (onOpenDirectory) {
                  setIsDrawerOpen(false);
                  onOpenDirectory();
                } else {
                  setIsDrawerOpen((prev) => !prev);
                }
              }}
              aria-label={`Active chamber: ${activeChamberObj?.label || activeView}. Open all chambers directory`}
              title="Switch Chamber — Open Full Directory"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-nous-border/80 bg-nous-panel/70 text-nous-subtle hover:text-nous-text hover:border-nous-text transition-colors text-[10px] font-mono font-semibold uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]"
            >
              <span>
                {activeView === 'clique' || activeView === 'proscenium'
                  ? 'PROSCENIUM'
                  : activeView === 'archive'
                    ? 'POCKET'
                    : (activeChamberObj?.label.replace(/^The\s+/i, '') || activeView.replace(/_/g, ' ')).toUpperCase()}
              </span>
              <ChevronDown size={11} className="opacity-65 shrink-0" />
            </button>
          </div>

          {/* Center Column: Truly Centered Mimi Wordmark + Airy Editorial Sub-Navigation */}
          <div className="absolute left-1/2 -translate-x-1/2 sm:static sm:translate-x-0 sm:flex-1 flex flex-col items-center justify-center text-center sm:gap-2 z-20 px-2 min-w-fit">
            <a
              href="#studio"
              onClick={(e) => {
                e.preventDefault();
                handleSelectShowcaseChamber('studio');
              }}
              aria-label="Mimi Home"
              style={{ color: 'var(--color-foreground)' }}
              className="inline-flex items-center justify-center text-nous-text hover:opacity-80 transition-opacity rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]"
            >
              <span
                style={{ color: 'var(--color-foreground)' }}
                className="font-serif italic font-normal text-[28px] sm:text-4xl tracking-tight text-nous-text leading-none select-none whitespace-nowrap"
              >
                Mimi
              </span>
            </a>

            {/* Desktop & Tablet Primary Sub-Navigation: STUDIO · POCKET · PROSCENIUM · TAILOR */}
            <nav
              aria-label="Primary Chambers"
              className="hidden sm:flex items-center gap-3.5 font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle whitespace-nowrap"
            >
              {primaryShowcaseChambers.map((chamber, idx) => {
                const isActive =
                  activeView === chamber.id ||
                  (chamber.id === 'clique' && activeView === 'proscenium');
                return (
                  <React.Fragment key={chamber.id}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="opacity-35 select-none">
                        ·
                      </span>
                    )}
                    <button
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handleSelectShowcaseChamber(chamber.id)}
                      className={`uppercase hover:text-nous-text transition-colors cursor-pointer pb-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] rounded-xs ${
                        isActive
                          ? 'text-nous-text font-semibold border-b border-current'
                          : 'border-b border-transparent'
                      }`}
                    >
                      {chamber.label}
                    </button>
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          {/* Right Column: Compact, Serene Utility Cluster (Identity + Unified Utility Capsule + Workbench Trigger) */}
          <div className="flex-1 flex items-center justify-end gap-1.5 sm:gap-2 shrink-0 min-w-0 relative z-20">
            {/* Desktop & Tablet: Compact Identity Vault Chip */}
            <button
              type="button"
              data-testid="header-identity-vault-btn"
              onClick={() => {
                triggerHaptic('selection');
                onResetAppState();
                onSelectView('profile');
              }}
              aria-label={`Open Identity Vault for @${userHandle}`}
              title={`Open Identity Vault (@${userHandle})`}
              className={`hidden md:inline-flex items-center gap-1.5 h-8 pl-1.5 pr-2.5 rounded-full border transition-colors font-mono text-[10.5px] truncate max-w-[128px] xl:max-w-[164px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
                activeView === 'profile'
                  ? 'border-[#109E6C] bg-[#109E6C]/12 text-[#0D7A53] dark:text-emerald-300'
                  : 'border-nous-border/75 bg-nous-panel/65 text-nous-text hover:border-nous-text/60 hover:bg-nous-panel'
              }`}
            >
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={userHandle}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover shrink-0 border border-[#109E6C]/45"
                />
              ) : (
                <span className="w-5 h-5 rounded-full bg-nous-surface border border-nous-border/70 flex items-center justify-center shrink-0">
                  <User size={11} className="text-nous-text" />
                </span>
              )}
              <span className="truncate font-semibold">@{userHandle}</span>
              {headerTierEmoji && (
                <span
                  aria-label={headerTierMeta.tierName}
                  title={headerTierMeta.shortLabel}
                  className="shrink-0"
                >
                  {headerTierEmoji}
                </span>
              )}
            </button>

            {/* Mobile: Direct 1-Tap Identity Vault Button */}
            <button
              type="button"
              data-testid="mobile-header-identity-vault-btn"
              onClick={() => {
                triggerHaptic('selection');
                setIsMobileOverflowOpen(false);
                setIsDrawerOpen(false);
                onResetAppState();
                onSelectView('profile');
              }}
              aria-label="Open Identity Vault"
              title={`Identity Vault (@${userHandle})`}
              className={`sm:hidden w-10 h-10 rounded-full border flex items-center justify-center transition-colors shadow-2xs cursor-pointer overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
                activeView === 'profile'
                  ? 'border-[#109E6C] bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300'
                  : 'border-nous-border bg-nous-panel text-nous-text hover:border-nous-text'
              }`}
            >
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={userHandle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User size={16} className="text-nous-text" />
              )}
            </button>

            {/* Desktop & Tablet: Unified Quiet Utility Capsule (Translate · BYOK · Oracle · Search · Theme) */}
            <div className="hidden sm:inline-flex items-center h-8 px-1 gap-0.5 rounded-full border border-nous-border/75 bg-nous-panel/60 shrink-0">
              {/* Live Translation Trigger */}
              <button
                type="button"
                data-testid="header-live-translate-btn"
                data-no-translate="true"
                onClick={() => {
                  triggerHaptic('light');
                  openTranslationModal('app');
                }}
                aria-label={`Live Translation (${languageMeta.name})`}
                title={`Live Translation & Voice Interpreter (${languageMeta.nativeName})`}
                className={`h-6 px-2 rounded-full font-mono text-[9.5px] uppercase tracking-[0.1em] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
                  targetLanguage !== 'en'
                    ? 'bg-[#E6F7F0] dark:bg-emerald-950/70 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                    : 'text-nous-subtle hover:text-nous-text hover:bg-nous-surface/90'
                }`}
              >
                {isTranslating ? (
                  <Loader2 size={11} className="animate-spin text-[#0D7A53]" />
                ) : (
                  <Globe size={11} className={targetLanguage !== 'en' ? 'text-[#0D7A53]' : 'text-current'} />
                )}
                <span>{targetLanguage.toUpperCase()}</span>
              </button>

              {/* BYOK Trigger — Bring Your Own Gemini API Key */}
              {onOpenByokModal && (
                <button
                  type="button"
                  data-testid="header-byok-btn"
                  onClick={() => {
                    triggerHaptic('light');
                    onOpenByokModal();
                  }}
                  aria-label={
                    byokStatus.active
                      ? 'Bring Your Own Key Active — Manage Gemini API Key'
                      : 'Bring Your Own Gemini API Key (BYOK)'
                  }
                  title={
                    byokStatus.active
                      ? 'Your Gemini API Key is active — click to manage'
                      : 'Bring Your Own Gemini API Key (Free or Billing-Enabled)'
                  }
                  className={`h-6 px-2 rounded-full font-mono text-[9.5px] uppercase tracking-[0.1em] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
                    byokStatus.active
                      ? 'bg-[#E6F7F0] dark:bg-emerald-950/70 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                      : 'text-nous-subtle hover:text-[#0D7A53] hover:bg-nous-surface/90'
                  }`}
                >
                  <Key size={10.5} className="text-[#109E6C] shrink-0" />
                  <span className="hidden lg:inline">{byokStatus.active ? 'KEY ON' : 'BYOK'}</span>
                </button>
              )}

              <span aria-hidden="true" className="h-3.5 w-px bg-nous-border/70 mx-0.5 shrink-0" />

              {/* The Archivist & The Oracle Salon */}
              {onOpenArchivistOracle && (
                <button
                  type="button"
                  data-testid="header-archivist-oracle-btn"
                  onClick={() => {
                    triggerHaptic('selection');
                    setIsMobileOverflowOpen(false);
                    setIsDrawerOpen(false);
                    onOpenArchivistOracle();
                  }}
                  aria-label="Open The Archivist & The Oracle Salon"
                  title="The Archivist & The Oracle Salon (Voice & Continuum)"
                  className={`w-6.5 h-6.5 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
                    isArchivistOracleOpen
                      ? 'bg-[#5C3A52] text-[#FAF8F5]'
                      : 'text-[#5C3A52] dark:text-[#D5AECA] hover:bg-nous-surface/90'
                  }`}
                >
                  <AsterismIcon size={13.5} />
                </button>
              )}

              {/* Quick Search Trigger (⌘K) */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenCommand();
                }}
                aria-label="Open Quick Command Index"
                title="Search & Jump (⌘K)"
                className="w-6.5 h-6.5 rounded-full text-nous-subtle hover:text-nous-text hover:bg-nous-surface/90 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]"
              >
                <Search size={12.5} />
              </button>

              {/* Light / Dark Appearance Toggle */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('medium');
                  toggleTheme();
                }}
                aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="w-6.5 h-6.5 rounded-full text-nous-subtle hover:text-nous-text hover:bg-nous-surface/90 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]"
              >
                {theme === 'dark' ? <Moon size={12} /> : <Sun size={12} />}
              </button>
            </div>

            {/* Direct Mobile Sign In CTA for signed-out visitors opening shared links in-app */}
            {isGhostEntry && (
              <button
                type="button"
                data-testid="mobile-header-signin-btn"
                onClick={() => {
                  triggerHaptic('selection');
                  setIsDrawerOpen(false);
                  setIsMobileOverflowOpen(false);
                  onOpenOnboarding();
                }}
                className="sm:hidden h-10 px-3.5 rounded-full bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]"
              >
                <span>Sign In</span>
              </button>
            )}

            {/* Mobile Overflow '···' Button (Visible only on sm:hidden) */}
            <button
              type="button"
              aria-expanded={isMobileOverflowOpen}
              onClick={() => {
                triggerHaptic('light');
                setIsDrawerOpen(false);
                setIsMobileOverflowOpen((prev) => !prev);
              }}
              aria-label={
                targetLanguage !== 'en'
                  ? `Open Mobile Menu Options (Translated to ${languageMeta.name})`
                  : 'Open Mobile Menu Options'
              }
              title="More Actions & Translation (···)"
              className={`sm:hidden w-10 h-10 rounded-full border flex items-center justify-center transition-colors shadow-2xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
                isMobileOverflowOpen || targetLanguage !== 'en'
                  ? 'border-[#109E6C] bg-[#109E6C]/12 text-[#0D7A53] dark:text-emerald-300'
                  : 'border-nous-border bg-nous-panel text-nous-text hover:border-nous-text'
              }`}
            >
              <MoreHorizontal size={17} />
            </button>

            {/* Top-Right Down-Caret Workbench Spring Drawer Trigger */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                triggerHaptic('selection');
                setIsMobileOverflowOpen(false);
                setIsDrawerOpen((prev) => !prev);
              }}
              aria-expanded={isDrawerOpen}
              aria-label={
                isDrawerOpen
                  ? 'Fold Workbench Drawer Back Into Header'
                  : 'Open Workbench & Folio Drawer'
              }
              title={isDrawerOpen ? 'Close Workbench Drawer' : 'Open Workbench & Folio Drawer'}
              style={
                isDrawerOpen
                  ? {
                      backgroundColor: 'var(--color-accent)',
                      color: 'var(--color-on-accent)',
                      borderColor: 'var(--color-accent)',
                    }
                  : undefined
              }
              className={`w-10 h-10 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
                isDrawerOpen
                  ? 'bg-nous-accent text-[var(--color-on-accent)] border-nous-accent'
                  : 'bg-nous-panel/65 border-nous-border/75 text-nous-text hover:border-nous-text/60 hover:bg-nous-panel'
              }`}
            >
              <motion.svg
                width="10"
                height="9"
                viewBox="0 0 12 10"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                animate={{ rotate: isDrawerOpen ? 180 : 0 }}
                transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                className={isDrawerOpen ? 'text-[var(--color-on-accent)]' : 'text-nous-text'}
                aria-hidden="true"
              >
                <path
                  d="M6 9.5L0.803848 0.5L11.1962 0.5L6 9.5Z"
                  fill="currentColor"
                />
              </motion.svg>
            </motion.button>

            {/* Mobile Popover Menu when '···' is clicked */}
            <AnimatePresence>
              {isMobileOverflowOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 4 }}
                  transition={{ duration: 0.15 }}
                  style={{
                    backgroundColor: 'var(--color-surface-raised, var(--color-surface))',
                    color: 'var(--color-foreground)',
                    borderColor: 'var(--color-border)',
                  }}
                  className="sm:hidden absolute right-0 top-12 z-[70] min-w-[236px] p-2 rounded-2xl border border-nous-border bg-white dark:bg-[#161514] text-nous-text shadow-2xl space-y-0.5"
                >
                  {/* Live Translation & Voice Interpreter (Prominent top position on mobile) */}
                  <button
                    type="button"
                    data-testid="mobile-overflow-translate-btn"
                    data-no-translate="true"
                    onClick={() => {
                      triggerHaptic('light');
                      setIsMobileOverflowOpen(false);
                      openTranslationModal('app');
                    }}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs font-mono uppercase tracking-wider text-left cursor-pointer transition-colors ${
                      targetLanguage !== 'en'
                        ? 'bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                        : 'hover:bg-nous-panel text-nous-text'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {isTranslating ? (
                        <Loader2 size={14} className="animate-spin text-[#0D7A53] shrink-0" />
                      ) : (
                        <Globe size={14} className="text-[#0D7A53] shrink-0" />
                      )}
                      <span className="truncate">Translate</span>
                    </span>
                    <span className="text-[10px] tracking-[0.12em] opacity-80 shrink-0 whitespace-nowrap">
                      {languageMeta.nativeName} · {targetLanguage.toUpperCase()}
                    </span>
                  </button>

                  {/* The Archivist & The Oracle Salon */}
                  {onOpenArchivistOracle && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        setIsMobileOverflowOpen(false);
                        onOpenArchivistOracle();
                      }}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-nous-panel flex items-center justify-between text-xs font-mono uppercase tracking-wider text-left text-[#5C3A52] dark:text-[#D5AECA] font-semibold cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <AsterismIcon size={14} />
                        <span>Archivist &amp; Oracle</span>
                      </span>
                    </button>
                  )}

                  {/* Quick Search */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileOverflowOpen(false);
                      onOpenCommand();
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-nous-panel flex items-center justify-between text-xs font-mono uppercase tracking-wider text-left text-nous-text cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Search size={14} />
                      <span>Search (⌘K)</span>
                    </span>
                  </button>

                  {/* Theme Toggle */}
                  <button
                    type="button"
                    onClick={() => {
                      toggleTheme();
                      setIsMobileOverflowOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-nous-panel flex items-center justify-between text-xs font-mono uppercase tracking-wider text-left text-nous-text cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      {theme === 'dark' ? <Moon size={14} /> : <Sun size={14} />}
                      <span>Mode: {theme.toUpperCase()}</span>
                    </span>
                  </button>

                  {/* Zen Mode */}
                  {onToggleZenMode && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleZenMode();
                        setIsMobileOverflowOpen(false);
                      }}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-nous-panel flex items-center justify-between text-xs font-mono uppercase tracking-wider text-left text-nous-text cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Maximize2 size={14} />
                        <span>{isZenMode ? 'Exit Zen Mode' : 'Zen Mode'}</span>
                      </span>
                    </button>
                  )}

                  {/* Mobile BYOK Key Shortcut */}
                  {onOpenByokModal && (
                    <button
                      type="button"
                      data-testid="mobile-overflow-byok-btn"
                      onClick={() => {
                        setIsMobileOverflowOpen(false);
                        onOpenByokModal();
                      }}
                      className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs font-mono uppercase tracking-wider text-left cursor-pointer transition-colors ${
                        byokStatus.active
                          ? 'bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                          : 'hover:bg-nous-panel text-nous-text'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Key size={14} className="text-[#109E6C] shrink-0" />
                        <span>{byokStatus.active ? 'BYOK Key · Active' : 'Bring Your Own Key (BYOK)'}</span>
                      </span>
                    </button>
                  )}

                  {/* Identity Vault Direct Access */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileOverflowOpen(false);
                      onResetAppState();
                      onSelectView('profile');
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-nous-panel flex items-center justify-between text-xs font-mono uppercase tracking-wider text-left text-nous-text cursor-pointer border-t border-nous-border/50 pt-2.5 mt-1"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <User size={14} className="text-[#109E6C] shrink-0" />
                      <span className="truncate">
                        {isGhostEntry ? 'Identity Vault · Sign In' : 'Identity Vault'}
                      </span>
                    </span>
                    <ArrowRight size={12} className="text-nous-subtle shrink-0" />
                  </button>

                  {/* Share Identity Card */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileOverflowOpen(false);
                      onOpenIdentityShare();
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-nous-panel flex items-center justify-between text-xs font-mono uppercase tracking-wider text-left text-nous-subtle hover:text-nous-text cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Share2 size={13} className="shrink-0" />
                      <span className="truncate">Share @{userHandle}</span>
                    </span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Sling-Out Spring Drawer (Workbench + Archival Folio Grid) */}
        <AnimatePresence>
          {isDrawerOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{
                height: 'auto',
                opacity: 1,
                transition: {
                  height: { type: 'spring', stiffness: 420, damping: 28, mass: 0.85 },
                  opacity: { duration: 0.16 },
                },
              }}
              exit={{
                height: 0,
                opacity: 0,
                transition: {
                  height: { type: 'spring', stiffness: 460, damping: 34, mass: 0.75 },
                  opacity: { duration: 0.14 },
                },
              }}
              className="overflow-hidden border-t border-nous-border bg-nous-surface text-nous-text shadow-2xl origin-top"
            >
              <motion.div
                initial={{ y: -24, scaleY: 0.96 }}
                animate={{
                  y: 0,
                  scaleY: 1,
                  transition: { type: 'spring', stiffness: 440, damping: 24, mass: 0.8 },
                }}
                exit={{
                  y: -16,
                  scaleY: 0.97,
                  transition: { duration: 0.14 },
                }}
                className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-6 max-h-[80dvh] overflow-y-auto overscroll-contain no-scrollbar origin-top"
              >
                {/* Section 00: Live Chamber Workbench & Voice Engine */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Active Chamber Workbench Card */}
                  <div className="lg:col-span-7 p-4 sm:p-5 rounded-2xl border border-nous-border bg-nous-panel shadow-2xs flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3 border-b border-nous-border/70 pb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: 'var(--color-accent)' }}
                            />
                            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-nous-subtle">
                              Active Workbench · {workbenchData.stageLabel}
                            </span>
                          </div>
                          <h3 className="font-serif italic text-xl font-semibold text-nous-text mt-0.5">
                            {workbenchData.title}
                          </h3>
                        </div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-nous-surface border border-nous-border text-nous-subtle shrink-0">
                          {completedCount} / {workbenchData.tasks.length} READY
                        </span>
                      </div>

                      {/* Interactive Chamber Tasks Checklist */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                        {workbenchData.tasks.map((task) => {
                          const done = isTaskDone(task.id, task.done);
                          return (
                            <button
                              key={task.id}
                              type="button"
                              onClick={() => toggleTaskDone(task.id, task.done)}
                              className="flex items-start gap-2.5 text-left text-xs leading-snug py-1 group cursor-pointer"
                            >
                              {done ? (
                                <CheckCircle2
                                  size={14}
                                  className="text-nous-text shrink-0 mt-0.5 transition-transform group-hover:scale-110"
                                />
                              ) : (
                                <Circle
                                  size={14}
                                  className="text-nous-subtle group-hover:text-nous-text shrink-0 mt-0.5 transition-colors"
                                />
                              )}
                              <div className="flex-1 min-w-0">
                                <span
                                  className={
                                    done
                                      ? 'text-nous-subtle line-through'
                                      : 'text-nous-text group-hover:opacity-80 transition-opacity'
                                  }
                                >
                                  {task.label}
                                </span>
                                {task.required && !done && (
                                  <span className="ml-1.5 text-[9.5px] font-mono uppercase tracking-wider text-amber-700 dark:text-amber-300">
                                    *req
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Recommended Next Action Bar */}
                    {workbenchData.nextAction && (
                      <div className="pt-3 border-t border-nous-border/70 flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                          NEXT PROTOCOL:
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (workbenchData.nextView) {
                              onSelectView(workbenchData.nextView);
                            }
                            setIsDrawerOpen(false);
                          }}
                          style={{
                            backgroundColor: 'var(--color-accent)',
                            color: 'var(--color-on-accent)',
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-[0.16em] hover:opacity-95 transition-opacity cursor-pointer shadow-2xs"
                        >
                          <span>{workbenchData.nextAction}</span>
                          <ArrowRight size={12} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Mimi::you Voice Engine & Identity Card */}
                  <div className="lg:col-span-5 p-4 sm:p-5 rounded-2xl border border-nous-border bg-nous-panel flex flex-col justify-between gap-4 shadow-2xs">
                    <div className="flex items-start gap-3.5">
                      <div className="p-3 rounded-xl bg-[#0E0D0D] text-white shrink-0 shadow-2xs border border-white/10">
                        <MimiWordmark height={26} variant="white" title={null} />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-nous-text">
                            VOICE ENGINE: MIMI::YOU
                          </span>
                          <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                            24KHZ WAV
                          </span>
                        </div>
                        <p className="font-serif italic text-xs sm:text-sm text-nous-subtle leading-relaxed">
                          “Hello darling, I’m Mimi. Not quite a muse, not quite a machine...”
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-nous-border/70">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <button
                          type="button"
                          data-testid="drawer-identity-vault-btn"
                          onClick={() => {
                            triggerHaptic('selection');
                            setIsDrawerOpen(false);
                            onResetAppState();
                            onSelectView('profile');
                          }}
                          title={`Open Identity Vault for @${userHandle}`}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] transition-colors font-mono text-[10px] font-semibold min-w-0 max-w-full cursor-pointer"
                        >
                          {profile?.photoURL ? (
                            <img
                              src={profile.photoURL}
                              alt={userHandle}
                              referrerPolicy="no-referrer"
                              className="w-4 h-4 rounded-full object-cover shrink-0 border border-[#109E6C]/50"
                            />
                          ) : (
                            <User size={11} className="text-[#109E6C] shrink-0" />
                          )}
                          <span className="truncate">@{userHandle}</span>
                          {headerTierEmoji && <span className="shrink-0">{headerTierEmoji}</span>}
                          <span className="text-nous-subtle shrink-0">·</span>
                          <span className="text-[#0D7A53] dark:text-[#109E6C] uppercase tracking-wider text-[9px] shrink-0 whitespace-nowrap">
                            {isGhostEntry ? 'Vault · Sign In' : 'Vault'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsDrawerOpen(false);
                            onOpenIdentityShare();
                          }}
                          aria-label="Open Identity and Share Card"
                          title="Share Identity Card"
                          className="w-8 h-8 rounded-full border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-text flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                        >
                          <Share2 size={12} />
                        </button>

                        {(hasActiveSovereignToken(user?.uid || profile?.uid || 'ghost_user') ||
                          (typeof window !== 'undefined' && Boolean(localStorage.getItem('mimi_active_sovereign_key_id')))) && (
                          <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 font-semibold whitespace-nowrap">
                            <Shield size={10} />
                            Mimi Key
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={handleToggleMimiVoice}
                        disabled={isLoadingMimi}
                        style={{
                          backgroundColor: 'var(--color-accent)',
                          color: 'var(--color-on-accent)',
                        }}
                        className="px-4 py-2 rounded-full font-sans text-[10px] font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity shrink-0 shadow-2xs cursor-pointer"
                      >
                        {isLoadingMimi ? (
                          <>
                            <Loader2 size={12} className="animate-spin" />
                            <span>LOADING...</span>
                          </>
                        ) : isPlayingMimi ? (
                          <>
                            <Square size={10} />
                            <span>STOP INTRO (4:42)</span>
                          </>
                        ) : (
                          <>
                            <Volume2 size={12} />
                            <span>SAMPLE VOICE (4:42)</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Editorial Chambers Grouped by Creative Phase */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between px-1 gap-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-nous-subtle font-bold">
                      Editorial Chambers
                    </span>
                    <div className="flex items-center gap-2">
                      {canDockRail && onTogglePinRail && (
                        <button
                          type="button"
                          data-testid="header-pin-rail-btn"
                          onClick={() => {
                            triggerHaptic('selection');
                            onTogglePinRail();
                            setIsDrawerOpen(false);
                          }}
                          className={`hidden lg:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-mono text-[8.5px] uppercase tracking-wider transition-colors cursor-pointer ${
                            isRailPinned
                              ? 'bg-[#109E6C]/15 border-[#109E6C] text-[#0D7A53] dark:text-emerald-300 font-bold'
                              : 'bg-nous-panel border-nous-border text-nous-subtle hover:text-nous-text hover:border-nous-text'
                          }`}
                        >
                          {isRailPinned ? <PinOff size={10} /> : <Pin size={10} />}
                          <span>{isRailPinned ? 'Unpin Sidebar' : 'Pin Side Rail'}</span>
                        </button>
                      )}
                      <span className="font-mono text-[9px] text-nous-subtle">
                        ACTIVE: {(activeChamberObj?.label || activeView).toUpperCase()}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {chamberGroups.map((group) => {
                      const groupItems = group.ids
                        .map((id) => chambers.find((c) => c.id === id))
                        .filter((c): c is NonNullable<typeof c> => Boolean(c));
                      return (
                        <div key={group.code} className="space-y-2">
                          <div className="flex items-center gap-2.5 px-1">
                            <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold shrink-0">
                              {group.code} · {group.title}
                            </span>
                            <span className="flex-1 h-px bg-nous-border/60" />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                            {groupItems.map((ch) => {
                              const active =
                                activeView === ch.id ||
                                (ch.id === 'clique' && activeView === 'proscenium');
                              return (
                                <button
                                  key={ch.id}
                                  type="button"
                                  onClick={() => {
                                    onResetAppState();
                                    onSelectView(ch.id);
                                    setIsDrawerOpen(false);
                                  }}
                                  style={
                                    active
                                      ? {
                                          backgroundColor: 'var(--color-selection)',
                                          borderColor: 'var(--color-accent)',
                                          color: 'var(--color-foreground)',
                                        }
                                      : undefined
                                  }
                                  className={`p-3 rounded-2xl border text-left flex items-start justify-between gap-2.5 transition-all cursor-pointer ${
                                    active
                                      ? 'shadow-xs'
                                      : 'bg-nous-panel border-nous-border text-nous-text hover:border-nous-text shadow-2xs'
                                  }`}
                                >
                                  <div className="space-y-1 min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono text-[9.5px] opacity-70">
                                        {ch.code}
                                      </span>
                                      {ch.icon}
                                      <span className="font-serif italic text-[16px] leading-none font-medium truncate">
                                        {ch.label}
                                      </span>
                                    </div>
                                    <p className="font-sans text-[10.5px] text-nous-subtle truncate">
                                      {ch.subtitle}
                                    </p>
                                  </div>

                                  {active && (
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0 mt-1"
                                      style={{ backgroundColor: 'var(--color-accent)' }}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Section 02: Chromatic Palette Selection */}
                <div className="pt-3 border-t border-nous-border/60">
                  <PalettePicker />
                </div>

                {/* Sonic Decoupling Soundscape Mixer */}
                <div className="pt-3 border-t border-nous-border/60">
                  <div className="p-4 rounded-2xl border border-nous-border bg-nous-panel space-y-3.5 shadow-2xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Volume2 size={14} style={{ color: 'var(--color-accent)' }} />
                        <div className="min-w-0">
                          <span className="font-mono text-[9.5px] text-nous-subtle uppercase tracking-wider block">
                            SONIC DECOUPLING ·{' '}
                            {sonicDecouplingEnabled
                              ? `ACTIVE (${Math.round(soundscapeVolume * 100)}%)`
                              : 'STANDBY'}
                          </span>
                          <h4 className="font-serif italic text-sm font-semibold text-nous-text truncate">
                            Ambient Soundscape Mixer
                          </h4>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('success');
                          const nextEnabled = !sonicDecouplingEnabled;
                          // Synchronously unlock & start/stop audio inside user click gesture for iOS Safari
                          if (nextEnabled) {
                            soundscapeEngine.start(soundscapePreset, soundscapeVolume);
                          } else {
                            soundscapeEngine.stop();
                          }
                          setSonicDecouplingEnabled(nextEnabled);
                        }}
                        style={{
                          backgroundColor: sonicDecouplingEnabled ? 'var(--color-accent)' : 'var(--color-surface)',
                          color: sonicDecouplingEnabled ? 'var(--color-on-accent)' : 'var(--color-foreground)',
                          borderColor: 'var(--color-border)',
                        }}
                        className="px-3.5 py-1.5 rounded-lg border text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs shrink-0 whitespace-nowrap"
                      >
                        {sonicDecouplingEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}
                        {sonicDecouplingEnabled ? 'SOUNDSCAPE ON' : 'MUTE'}
                      </button>
                    </div>

                    {/* 4 Acoustic Profile Presets */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {SOUNDSCAPE_PRESETS.map((preset) => {
                        const isSelected = soundscapePreset === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              triggerHaptic('selection');
                              setSoundscapePreset(preset.id);
                              soundscapeEngine.setPreset(preset.id);
                              if (!sonicDecouplingEnabled) {
                                soundscapeEngine.start(preset.id, soundscapeVolume);
                                setSonicDecouplingEnabled(true);
                              }
                            }}
                            style={
                              isSelected
                                ? {
                                    backgroundColor: 'var(--color-accent)',
                                    color: 'var(--color-on-accent)',
                                    borderColor: 'var(--color-accent)',
                                  }
                                : undefined
                            }
                            className={`px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'shadow-2xs'
                                : 'bg-nous-surface border-nous-border text-nous-text hover:border-nous-text'
                            }`}
                          >
                            <span className="block font-mono text-[9px] font-bold uppercase tracking-wider truncate">
                              {preset.label}
                            </span>
                            <span className="block font-mono text-[8px] opacity-75 truncate">
                              {preset.frequencyLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Inline Track Metadata, Transport Controls, Visualizer & Profile Selector */}
                    <SonicDecouplingPlayer isActive={true} inline={true} />

                    {/* Gain / Volume Control */}
                    <div className="flex items-center gap-3 pt-1">
                      <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle shrink-0">
                        GAIN
                      </span>
                      <input
                        type="range"
                        aria-label="Soundscape Gain Volume"
                        min={0.05}
                        max={1}
                        step={0.05}
                        value={soundscapeVolume}
                        onChange={(e) => {
                          const nextVol = Number(e.target.value);
                          setSoundscapeVolume(nextVol);
                          soundscapeEngine.setVolume(nextVol);
                        }}
                        className="flex-1 accent-[#141413] dark:accent-emerald-400 cursor-pointer h-1.5"
                      />
                      <span className="font-mono text-[9.5px] font-semibold tabular-nums text-nous-text w-9 text-right shrink-0">
                        {Math.round(soundscapeVolume * 100)}%
                      </span>
                    </div>

                    <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                      {
                        SOUNDSCAPE_PRESETS.find((p) => p.id === soundscapePreset)
                          ?.subtitle
                      }
                    </p>
                  </div>
                </div>

                {/* Utilities & System Protocols */}
                <div className="space-y-2 pt-2 border-t border-nous-border/60">
                  <span className="block font-mono text-[9.5px] uppercase tracking-[0.22em] text-nous-subtle font-bold px-1">
                    Utilities &amp; Desk
                  </span>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      data-testid="drawer-live-translate-btn"
                      data-no-translate="true"
                      onClick={() => {
                        triggerHaptic('light');
                        setIsDrawerOpen(false);
                        openTranslationModal('app');
                      }}
                      className={`p-2.5 rounded-xl border font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                        targetLanguage !== 'en'
                          ? 'border-[#109E6C]/50 bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                          : 'border-nous-border bg-nous-panel text-nous-text hover:border-nous-text'
                      }`}
                    >
                      {isTranslating ? (
                        <Loader2 size={12} className="animate-spin text-[#0D7A53] shrink-0" />
                      ) : (
                        <Globe size={12} className="text-[#0D7A53] shrink-0" />
                      )}
                      <span className="truncate">TRANSLATE ({targetLanguage.toUpperCase()})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsDrawerOpen(false);
                        onOpenIdentityShare();
                      }}
                      className="p-2.5 rounded-xl border border-nous-border bg-nous-panel text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 hover:border-nous-text transition-colors cursor-pointer"
                    >
                      <Share2 size={12} className="text-nous-subtle" />
                      <span>SOVEREIGN SHARE</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsDrawerOpen(false);
                        onOpenCuratorNote();
                      }}
                      className="p-2.5 rounded-xl border border-nous-border bg-nous-panel text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 hover:border-nous-text transition-colors cursor-pointer"
                    >
                      <Info size={12} className="text-nous-subtle" />
                      <span>CURATOR NOTE</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsDrawerOpen(false);
                        onOpenSentinel();
                      }}
                      className="p-2.5 rounded-xl border border-nous-border bg-nous-panel text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 hover:border-nous-text transition-colors cursor-pointer"
                    >
                      <Shield size={12} className="text-nous-subtle" />
                      <span>SENTINEL ESCAPE</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsDrawerOpen(false);
                        onOpenOnboarding();
                      }}
                      className="p-2.5 rounded-xl border border-[#109E6C]/40 bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 hover:border-[#109E6C] transition-colors cursor-pointer"
                    >
                      <Sparkles size={12} className="text-[#109E6C] shrink-0" />
                      <span className="truncate">ONBOARDING &amp; LIKENESS</span>
                    </button>

                    {onToggleZenMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsDrawerOpen(false);
                          onToggleZenMode();
                        }}
                        className="p-2.5 rounded-xl border border-nous-border bg-nous-panel text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 hover:border-nous-text transition-colors cursor-pointer"
                      >
                        <Maximize2 size={12} className="text-nous-subtle shrink-0" />
                        <span className="truncate">ZEN MODE (⌘⇧Z)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setIsDrawerOpen(false);
                        onOpenSystemManual();
                      }}
                      className="p-2.5 rounded-xl border border-nous-border bg-nous-panel text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 hover:border-nous-text transition-colors cursor-pointer"
                    >
                      <BookOpen size={12} className="text-nous-subtle" />
                      <span>SYSTEM MANUAL & TOS</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsDrawerOpen(false);
                        onResetAppState();
                        onSelectView('colophon');
                      }}
                      className="p-2.5 rounded-xl border border-nous-border bg-nous-panel text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 hover:border-nous-text transition-colors cursor-pointer"
                    >
                      <Feather size={12} className="text-[#109E6C]" />
                      <span>COLOPHON & GUIDE</span>
                    </button>

                    {onOpenPatronageModal && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsDrawerOpen(false);
                          onOpenPatronageModal();
                        }}
                        className="p-2.5 rounded-xl border border-nous-border bg-nous-panel text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 hover:border-nous-text transition-colors cursor-pointer"
                      >
                        <Key size={12} className="text-[#109E6C]" />
                        <span>PATRONAGE &amp; MIMI KEY</span>
                      </button>
                    )}

                    {onOpenByokModal && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsDrawerOpen(false);
                          onOpenByokModal();
                        }}
                        className={`p-2.5 rounded-xl border font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                          byokStatus.active
                            ? 'border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                            : 'border-[#109E6C]/40 bg-nous-panel text-nous-text hover:border-[#109E6C]'
                        }`}
                      >
                        <Key size={12} className="text-[#109E6C]" />
                        <span>{byokStatus.active ? 'BYOK KEY · ACTIVE' : 'BRING YOUR OWN KEY (BYOK)'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Bottom Spring Latch Handle inside Open Drawer */}
                <div className="pt-2 border-t border-nous-border/60 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen(false)}
                    className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full font-mono text-[9.5px] uppercase tracking-[0.22em] text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
                  >
                    <svg
                      width="10"
                      height="8"
                      viewBox="0 0 12 10"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="rotate-180 text-nous-text"
                      aria-hidden="true"
                    >
                      <path
                        d="M6 9.5L0.803848 0.5L11.1962 0.5L6 9.5Z"
                        fill="currentColor"
                      />
                    </svg>
                    <span>FOLD WORKBENCH INTO HEADER</span>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      {/* Mobile Bottom Thumb Navigation Bar (Fixed in natural thumb reach zone, spring-drawer auto-hide on scroll) */}
      {!isZenMode && !isFocusMode && (
        <motion.nav
          aria-label="Primary Chambers"
          aria-hidden={isNavHidden}
          data-testid="mobile-primary-chambers-nav"
          data-nav-hidden={isNavHidden ? 'true' : 'false'}
          initial={false}
          animate={{
            y: isNavHidden ? (prefersReducedMotion ? 0 : '115%') : 0,
            opacity: isNavHidden ? 0 : 1,
          }}
          transition={navDrawerTransition}
          onFocusCapture={revealNav}
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-surface) 92%, transparent)',
            borderColor: 'var(--color-border)',
            willChange: 'transform, opacity',
          }}
          className={`no-print sm:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-md pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-4px_16px_-6px_rgba(0,0,0,0.08)] ${
            isNavHidden ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          <div className="grid grid-cols-5 h-[56px] px-1">
            {[
              { id: 'studio' as ViewMode, label: 'Studio', icon: Sparkles },
              { id: 'archive' as ViewMode, label: 'Pocket', icon: Archive },
              { id: 'clique' as ViewMode, label: 'Proscenium', icon: Radio },
              { id: 'tailor' as ViewMode, label: 'Tailor', icon: Wand2 },
            ].map((item) => {
              const Icon = item.icon;
              const isActive =
                activeView === item.id ||
                (item.id === 'clique' && activeView === 'proscenium');
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleSelectShowcaseChamber(item.id)}
                  className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-focus)] ${
                    isActive
                      ? 'text-nous-text'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 left-3.5 right-3.5 h-[2px] rounded-full bg-[#0D7A53] dark:bg-emerald-400"
                    />
                  )}
                  <Icon
                    size={18}
                    strokeWidth={isActive ? 2.1 : 1.65}
                    className={isActive ? 'text-[#0D7A53] dark:text-emerald-400' : undefined}
                  />
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] leading-none font-medium">
                    {item.label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setIsMobileOverflowOpen(false);
                if (onOpenDirectory) {
                  setIsDrawerOpen(false);
                  onOpenDirectory();
                } else {
                  setIsDrawerOpen((prev) => !prev);
                }
              }}
              aria-label="Open All Chambers Directory"
              className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-1 text-nous-subtle hover:text-nous-text transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-focus)]"
            >
              <Menu size={18} strokeWidth={1.75} />
              <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] leading-none font-medium">
                Chambers
              </span>
            </button>
          </div>
        </motion.nav>
      )}
    </>
  );
};

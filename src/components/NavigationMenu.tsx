import React, { useEffect, useState, useRef } from 'react';
import {
  X,
  Sparkles,
  Radio,
  Archive,
  Eye,
  Sliders,
  User,
  Volume2,
  Loader2,
  Square,
  Shield,
  Info,
  Sun,
  Moon,
  ChevronRight,
  Compass,
  Network,
  Wand2,
  BookOpen,
  ShoppingBag,
  Shirt,
  Smartphone,
  Pin,
  PinOff,
  Feather,
  Layers,
  LayoutGrid,
  Stamp,
  Search,
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { PalettePicker } from '../design-system/components/PalettePicker';
import { MimiSocialLinks } from './MimiSocialLinks';
import { MimiWordmark } from './MimiWordmark';
import { soundscapeEngine } from '../utils/soundscapeEngine';
import {
  loadStudioWorkspaceDensity,
  saveStudioWorkspaceDensity,
  STUDIO_DENSITY_CHANGED_EVENT,
  type StudioWorkspaceDensity,
} from '../utils/studioModePreferences';

export type ViewMode =
  | 'dossier'
  | 'studio'
  | 'tailor'
  | 'scry'
  | 'graph'
  | 'archive'
  | 'mirror'
  | 'darkroom'
  | 'salon'
  | 'clique'
  | 'proscenium'
  | 'profile'
  | 'the_edit'
  | 'wardrobe'
  | 'shadow_memory'
  | 'colophon'
  | 'the_loom'
  | 'foundry'
  | 'moodboard'
  | 'omni_loop';

interface NavigationMenuProps {
  isOpen: boolean;
  onClose: () => void;
  activeView: ViewMode;
  onSelectView: (view: ViewMode) => void;
  onOpenIdentityShare?: () => void;
  onOpenSentinel?: () => void;
  onOpenSovereign?: () => void;
  onOpenCuratorNote: () => void;
  onOpenHowMimiWorks?: () => void;
  onOpenOnboarding: () => void;
  onOpenSystemManual?: () => void;
  onOpenAddToHomeScreen?: () => void;
  userHandle?: string;
  isRailPinned?: boolean;
  canDockRail?: boolean;
  onTogglePinRail?: () => void;
}

export const NavigationMenu: React.FC<NavigationMenuProps> = ({
  isOpen,
  onClose,
  activeView,
  onSelectView,
  onOpenIdentityShare,
  onOpenSentinel,
  onOpenSovereign,
  onOpenCuratorNote,
  onOpenHowMimiWorks,
  onOpenOnboarding,
  onOpenSystemManual,
  onOpenAddToHomeScreen,
  userHandle = 'subject_01',
  isRailPinned = false,
  canDockRail = false,
  onTogglePinRail,
}) => {
  const { theme, toggleTheme } = useTheme();
  const { sonicDecouplingEnabled, setSonicDecouplingEnabled } = useUser();
  const [isPlayingMimi, setIsPlayingMimi] = useState(false);
  const [isLoadingMimi, setIsLoadingMimi] = useState(false);
  const mimiAudioRef = useRef<HTMLAudioElement | null>(null);

  // Close on Escape and lock background body scroll while open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (mimiAudioRef.current) {
        mimiAudioRef.current.pause();
      }
    };
  }, []);

  const [chamberFilter, setChamberFilter] = useState('');
  const [navDensity, setNavDensity] = useState<StudioWorkspaceDensity>(() =>
    loadStudioWorkspaceDensity()
  );
  const filterInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const syncDensity = (event: Event) => {
      const next = (event as CustomEvent<StudioWorkspaceDensity>).detail;
      if (next === 'quiet' || next === 'atelier') setNavDensity(next);
    };
    window.addEventListener(STUDIO_DENSITY_CHANGED_EVENT, syncDensity);
    return () => window.removeEventListener(STUDIO_DENSITY_CHANGED_EVENT, syncDensity);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setChamberFilter('');
      return;
    }
    setNavDensity(loadStudioWorkspaceDensity());
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      const timer = window.setTimeout(() => filterInputRef.current?.focus(), 80);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  const handleToggleNavDensity = (next: StudioWorkspaceDensity) => {
    setNavDensity(next);
    saveStudioWorkspaceDensity(next);
  };

  if (!isOpen) return null;

  const handleTestMimiVoice = async () => {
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
      console.warn('Mimi signature voice preview fallback:', e);
    } finally {
      setIsLoadingMimi(false);
    }
  };

  const menuDestinations: {
    id: ViewMode;
    code: string;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'dossier',
      code: '00',
      title: 'Aesthetic Dossier',
      subtitle: 'Living taste identity, lineages & provenance',
      icon: <BookOpen size={16} />,
    },
    {
      id: 'studio',
      code: '01',
      title: 'The Studio',
      subtitle: 'Editorial reading, direction & issue binding',
      icon: <Sparkles size={16} />,
    },
    {
      id: 'tailor',
      code: '02',
      title: 'The Tailor',
      subtitle: 'Taste calibration, palette & Style DNA',
      icon: <Wand2 size={16} />,
    },
    {
      id: 'scry',
      code: '03',
      title: 'Scry Engine',
      subtitle: 'Discovery modes, directives & visual research',
      icon: <Compass size={16} />,
    },
    {
      id: 'archive',
      code: '05',
      title: 'Stands & Pocket',
      subtitle: 'Saved editions, folders, anchors & specimens',
      icon: <Archive size={16} />,
    },
    {
      id: 'mirror',
      code: '06',
      title: 'Obsidian Mirror',
      subtitle: 'Contemplative daily reading & botanical emblem',
      icon: <Eye size={16} />,
    },
    {
      id: 'darkroom',
      code: '07',
      title: 'The Darkroom',
      subtitle: 'Image lab, shaders & treatment recipes',
      icon: <Sliders size={16} />,
    },
    {
      id: 'foundry',
      code: '08',
      title: 'The Foundry',
      subtitle: 'Plate architecture, editable layers & surface craft',
      icon: <Stamp size={16} />,
    },
    {
      id: 'clique',
      code: '09',
      title: 'The Proscenium',
      subtitle: 'Public exhibitions, curated works & private circles',
      icon: <Radio size={16} />,
    },
    {
      id: 'the_edit',
      code: '10',
      title: 'The Edit',
      subtitle: 'Editorial desk, embeds & commerce storytelling',
      icon: <ShoppingBag size={16} />,
    },
    {
      id: 'wardrobe',
      code: '11',
      title: 'The Wardrobe',
      subtitle: 'Garments, objects & silhouette capsules',
      icon: <Shirt size={16} />,
    },
    {
      id: 'profile',
      code: '12',
      title: 'Identity Vault',
      subtitle: `Identity (@${userHandle}), Patronage & Vault`,
      icon: <User size={16} />,
    },
    {
      id: 'colophon',
      code: '13',
      title: 'The Colophon',
      subtitle: 'Origin, methodology & chamber guide',
      icon: <Feather size={16} />,
    },
    {
      id: 'the_loom',
      code: '14',
      title: 'The Loom',
      subtitle: 'Campaign intelligence & asset orchestration',
      icon: <Layers size={16} />,
    },
    {
      id: 'moodboard',
      code: '15',
      title: 'Moodboard',
      subtitle: 'Infinite canvas, artifact refs, refraction & share links',
      icon: <LayoutGrid size={16} />,
    },
    {
      id: 'omni_loop',
      code: '16',
      title: 'Omni Loop',
      subtitle: 'Playable world, Onboarding Trilogy & collectible invites',
      icon: <Sparkles size={16} />,
    },
    {
      id: 'shadow_memory',
      code: 'SM',
      title: 'Shadow Memory',
      subtitle: 'Account-bound cues, pinned tastes & dormant motifs',
      icon: <span className="text-sm leading-none">🕸️</span>,
    },
  ];

  const directoryGroups: {
    code: string;
    label: string;
    ids: ViewMode[];
  }[] = [
    {
      code: '01',
      label: 'Create & Publish',
      ids: ['studio', 'moodboard', 'archive', 'darkroom', 'foundry', 'wardrobe', 'the_loom', 'the_edit'],
    },
    {
      code: '02',
      label: 'Discover & Map',
      ids: ['scry', 'mirror', 'omni_loop', 'clique'],
    },
    {
      code: '03',
      label: 'Identity & Archive',
      ids: ['dossier', 'tailor', 'profile', 'colophon', 'shadow_memory'],
    },
  ];

  const quietCoreIds: ViewMode[] = ['studio', 'archive', 'mirror', 'clique', 'profile'];
  const normalizedFilter = chamberFilter.trim().toLowerCase();
  const effectiveGroups =
    !normalizedFilter && navDensity === 'quiet'
      ? [
          {
            code: '00',
            label: 'Quiet Core Spaces',
            ids: quietCoreIds,
          },
        ]
      : directoryGroups;

  const filteredGroups = effectiveGroups
    .map((group) => {
      const items = group.ids
        .map((id) => menuDestinations.find((d) => d.id === id))
        .filter((d): d is (typeof menuDestinations)[number] => Boolean(d))
        .filter((d) => {
          if (!normalizedFilter) return true;
          return (
            d.title.toLowerCase().includes(normalizedFilter) ||
            d.subtitle.toLowerCase().includes(normalizedFilter) ||
            d.code.toLowerCase().includes(normalizedFilter)
          );
        });
      return { ...group, items };
    })
    .filter((group) => group.items.length > 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="mimi.you Navigation Directory"
      className="fixed inset-0 z-250 flex justify-end bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
    >
      {/* Backdrop click to close */}
      <div className="flex-1" onClick={onClose} />

      {/* Slide-over Directory Panel (Theme-aware Day & Night surface) */}
      <div className="w-[92vw] max-w-md bg-nous-base text-nous-text border-l border-nous-border h-[100dvh] flex flex-col shadow-2xl overflow-hidden">
        {/* Sticky Drawer Header */}
        <div className="shrink-0 px-5 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-3.5 border-b border-nous-border bg-nous-surface/95 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <MimiWordmark height={26} className="text-nous-text shrink-0" />
            <div className="min-w-0">
              <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle truncate">
                Directory
              </span>
              <h2 className="font-serif italic text-xl leading-tight text-nous-text truncate">
                Chambers &amp; Tools
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="w-11 h-11 rounded-full border border-nous-border bg-nous-base flex items-center justify-center text-nous-text hover:border-nous-text transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            {canDockRail && onTogglePinRail && (
              <button
                type="button"
                data-testid="menu-pin-rail-btn"
                onClick={() => {
                  onTogglePinRail();
                  onClose();
                }}
                title={isRailPinned ? 'Unpin vertical rail' : 'Pin directory as left vertical rail'}
                aria-label={isRailPinned ? 'Unpin vertical rail' : 'Pin directory to side rail'}
                className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-full border font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer ${
                  isRailPinned
                    ? 'bg-[#109E6C]/20 border-[#109E6C] text-[#0D7A53] dark:text-emerald-300'
                    : 'border-nous-border bg-nous-base text-nous-text hover:border-[#109E6C]'
                }`}
              >
                {isRailPinned ? <PinOff size={12} /> : <Pin size={12} />}
                <span>{isRailPinned ? 'Unpin' : 'Pin Rail'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Navigation Menu"
              className="w-11 h-11 rounded-full border border-nous-border bg-nous-base flex items-center justify-center text-nous-text hover:border-nous-text transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Body — Chambers First for Instant Mobile Wayfinding */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 pb-[max(2rem,env(safe-area-inset-bottom))] space-y-6">
          {/* Quick Account Bar */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectView('profile');
                onClose();
              }}
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0">
                <User size={15} className="text-[#109E6C] shrink-0" />
                <span className="font-mono text-xs font-semibold truncate">@{userHandle}</span>
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle shrink-0">
                Identity Vault
              </span>
            </button>
          </div>

          {/* Quick Chamber Filter Input */}
          <div className="relative flex items-center">
            <Search size={14} className="absolute left-3.5 text-nous-subtle pointer-events-none" />
            <input
              ref={filterInputRef}
              type="text"
              value={chamberFilter}
              onChange={(e) => setChamberFilter(e.target.value)}
              placeholder="Filter chambers by name, code, or tool…"
              aria-label="Filter chambers"
              className="w-full h-10 pl-9 pr-9 rounded-xl border border-nous-border bg-nous-surface text-xs font-sans text-nous-text placeholder:text-nous-subtle/80 focus:outline-none focus:border-[#0D7A53] transition-colors"
            />
            {chamberFilter && (
              <button
                type="button"
                onClick={() => setChamberFilter('')}
                aria-label="Clear chamber filter"
                className="absolute right-2.5 w-6 h-6 rounded-full flex items-center justify-center text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Quiet Core vs Full Atelier Directory Switch */}
          <div className="flex items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Directory depth mode"
              data-testid="nav-directory-density-toggle"
              className="grid grid-cols-2 w-full rounded-xl border border-nous-border bg-nous-surface p-1"
            >
              <button
                type="button"
                aria-pressed={navDensity === 'quiet'}
                onClick={() => handleToggleNavDensity('quiet')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                  navDensity === 'quiet'
                    ? 'bg-nous-text text-nous-base font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Quiet Core (5)
              </button>
              <button
                type="button"
                aria-pressed={navDensity === 'atelier'}
                onClick={() => handleToggleNavDensity('atelier')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                  navDensity === 'atelier'
                    ? 'bg-nous-text text-nous-base font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Full Atelier ({menuDestinations.length})
              </button>
            </div>
          </div>

          {/* Categorized Navigation Destinations */}
          <nav aria-label="Directory Destinations" className="space-y-5">
            {filteredGroups.length === 0 ? (
              <p className="py-6 text-center font-mono text-[10.5px] uppercase tracking-wider text-nous-subtle">
                No matching chambers
              </p>
            ) : (
              filteredGroups.map((group) => (
                <div key={group.code} className="space-y-2">
                  <div className="flex items-center gap-2.5 px-1">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold shrink-0">
                      {group.code} · {group.label}
                    </span>
                    <span className="flex-1 h-px bg-nous-border/70" />
                  </div>
                  <div className="space-y-1.5">
                    {group.items.map((item) => {
                      const active =
                        activeView === item.id ||
                        (item.id === 'clique' && activeView === 'proscenium');
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectView(item.id);
                            onClose();
                          }}
                          className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                            active
                              ? 'bg-[#0D7A53] text-white border-[#0D7A53] shadow-sm'
                              : 'bg-nous-surface border-nous-border/80 text-nous-text hover:border-nous-text'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                active
                                  ? 'bg-white/15 text-white'
                                  : 'bg-nous-base border border-nous-border/70 text-nous-text'
                              }`}
                            >
                              {item.icon}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-serif italic text-lg leading-tight font-medium truncate">
                                  {item.title}
                                </span>
                                <span
                                  className={`font-mono text-[9.5px] shrink-0 ${
                                    active ? 'text-white/75' : 'text-nous-subtle'
                                  }`}
                                >
                                  {item.code}
                                </span>
                              </div>
                              <p
                                className={`font-sans text-[11.5px] leading-snug truncate ${
                                  active ? 'text-white/85' : 'text-nous-subtle'
                                }`}
                              >
                                {item.subtitle}
                              </p>
                            </div>
                          </div>
                          <ChevronRight
                            size={16}
                            className={`shrink-0 ${active ? 'text-white' : 'text-nous-subtle'}`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </nav>

          {/* Palette & Atmosphere Controls */}
          <div className="pt-4 border-t border-nous-border space-y-4">
            <PalettePicker />

            {/* Compact Atmosphere & Audio Card */}
            <div className="p-4 rounded-2xl border border-nous-border bg-nous-surface space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Volume2
                    size={15}
                    className={sonicDecouplingEnabled ? 'text-[#109E6C] shrink-0' : 'text-nous-subtle shrink-0'}
                  />
                  <div className="min-w-0">
                    <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-nous-text">
                      Sonic Decoupling
                    </span>
                    <span className="block font-sans text-[11px] text-nous-subtle truncate">
                      Ambient reading loop
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={sonicDecouplingEnabled}
                  aria-label="Toggle Sonic Decoupling ambient loop"
                  onClick={() => {
                    const next = !sonicDecouplingEnabled;
                    if (next) {
                      soundscapeEngine.start();
                    } else {
                      soundscapeEngine.stop();
                    }
                    setSonicDecouplingEnabled(next);
                  }}
                  className={`w-12 h-7 rounded-full relative transition-colors duration-200 cursor-pointer shrink-0 ${
                    sonicDecouplingEnabled ? 'bg-[#109E6C]' : 'bg-nous-border'
                  }`}
                >
                  <div
                    className={`absolute top-1 left-1 w-5 h-5 bg-white rounded-full shadow-xs transition-transform duration-200 ${
                      sonicDecouplingEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="pt-2.5 border-t border-nous-border/70 flex items-center justify-between gap-3">
                <p className="font-serif italic text-xs text-nous-subtle leading-snug line-clamp-2">
                  “Hello darling, I’m Mimi. A private atelier for the things you cannot quite explain.”
                </p>
                <button
                  type="button"
                  onClick={handleTestMimiVoice}
                  disabled={isLoadingMimi}
                  className="min-h-[40px] px-3.5 py-2 rounded-full bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {isLoadingMimi ? (
                    <>
                      <Loader2 size={12} className="animate-spin" />
                      <span>Loading</span>
                    </>
                  ) : isPlayingMimi ? (
                    <>
                      <Square size={10} />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Volume2 size={12} />
                      <span>Voice</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Desk Utilities */}
          <div className="space-y-2.5 pt-4 border-t border-nous-border">
            <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle px-1">
              Desk &amp; Policies
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenIdentityShare) onOpenIdentityShare();
                  else if (onOpenSovereign) onOpenSovereign();
                }}
                className="min-h-[48px] p-3 rounded-xl border border-nous-border bg-nous-surface text-left hover:border-nous-text transition-colors flex items-center gap-2.5 cursor-pointer"
              >
                <User size={15} className="text-[#109E6C] shrink-0" />
                <span className="font-mono text-[10px] uppercase tracking-wider text-nous-text">
                  Share Card
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCuratorNote();
                }}
                className="min-h-[48px] p-3 rounded-xl border border-nous-border bg-nous-surface text-left hover:border-nous-text transition-colors flex items-center gap-2.5 cursor-pointer"
              >
                <Info size={15} className="text-nous-text shrink-0" />
                <span className="font-mono text-[10px] uppercase tracking-wider text-nous-text">
                  Curator’s Note
                </span>
              </button>

              {onOpenHowMimiWorks && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenHowMimiWorks();
                  }}
                  className="min-h-[48px] p-3 rounded-xl border border-nous-border bg-nous-surface text-left hover:border-nous-text transition-colors flex items-center gap-2.5 cursor-pointer"
                >
                  <BookOpen size={15} className="text-nous-text shrink-0" />
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-text">
                    How It Works
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOnboarding();
                }}
                className="min-h-[48px] p-3 rounded-xl border border-nous-border bg-nous-surface text-left hover:border-nous-text transition-colors flex items-center gap-2.5 cursor-pointer"
              >
                <Sparkles size={15} className="text-[#109E6C] shrink-0" />
                <span className="font-mono text-[10px] uppercase tracking-wider text-nous-text">
                  Calibration
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenSentinel) onOpenSentinel();
                  else if (onOpenSovereign) onOpenSovereign();
                }}
                className="min-h-[48px] p-3 rounded-xl border border-nous-border bg-nous-surface text-left hover:border-nous-text transition-colors flex items-center gap-2.5 cursor-pointer"
              >
                <Shield size={15} className="text-amber-600 shrink-0" />
                <span className="font-mono text-[10px] uppercase tracking-wider text-nous-text">
                  Sentinel
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenAddToHomeScreen) onOpenAddToHomeScreen();
                }}
                className="min-h-[48px] p-3 rounded-xl border border-nous-border bg-nous-surface text-left hover:border-nous-text transition-colors flex items-center gap-2.5 cursor-pointer"
              >
                <Smartphone size={15} className="text-nous-text shrink-0" />
                <span className="font-mono text-[10px] uppercase tracking-wider text-nous-text">
                  Home Screen
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                if (onOpenSystemManual) onOpenSystemManual();
              }}
              className="w-full min-h-[48px] p-3 rounded-xl border border-[#109E6C]/35 bg-[#E6F7F0]/50 dark:bg-emerald-950/35 text-left hover:border-[#109E6C] transition-colors flex items-center gap-3 cursor-pointer"
            >
              <BookOpen size={16} className="text-[#0D7A53] dark:text-emerald-300 shrink-0" />
              <div className="min-w-0">
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300">
                  Manual, Terms &amp; Privacy
                </span>
                <span className="block font-sans text-xs text-nous-subtle truncate">
                  System documentation and legal policies
                </span>
              </div>
            </button>
          </div>

          {/* Official Mimi Social Channels */}
          <div className="pt-4 border-t border-nous-border/70 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
              Follow Mimi
            </span>
            <MimiSocialLinks variant="menu" />
          </div>
        </div>
      </div>
    </div>
  );
};

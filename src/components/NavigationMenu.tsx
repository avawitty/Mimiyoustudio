import React, { useState, useRef } from 'react';
import {
  X,
  Sparkles,
  Radio,
  Archive,
  Eye,
  Sliders,
  MessageSquare,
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
  Stamp,
} from 'lucide-react';
import { PALETTES, useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import { PalettePicker } from '../design-system/components/PalettePicker';
import { generateSpeechAudioUrl } from '../services/geminiService';
import { MimiSocialLinks } from './MimiSocialLinks';
import { MimiWordmark } from './MimiWordmark';
import { soundscapeEngine } from '../utils/soundscapeEngine';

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
  | 'foundry';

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
  const { currentPalette, applyPalette, theme, toggleTheme } = useTheme();
  const { sonicDecouplingEnabled, setSonicDecouplingEnabled } = useUser();
  const [isPlayingMimi, setIsPlayingMimi] = useState(false);
  const [isLoadingMimi, setIsLoadingMimi] = useState(false);
  const mimiAudioRef = useRef<HTMLAudioElement | null>(null);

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
      subtitle: 'Living Taste Identity, Cultural Lineages, Dialectics & Provenance',
      icon: <BookOpen size={16} />,
    },
    {
      id: 'studio',
      code: '01',
      title: 'The Studio',
      subtitle: 'Structural Reading, Royal Edict, Ontological Drift & 9-Tool Dock',
      icon: <Sparkles size={16} />,
    },
    {
      id: 'tailor',
      code: '02',
      title: 'The Tailor',
      subtitle: 'Interactive Taste Calibration, Celestial Profile & Living Manifestation',
      icon: <Wand2 size={16} />,
    },
    {
      id: 'scry',
      code: '03',
      title: 'Scry Engine',
      subtitle: '6 Discovery Modes, Visual Directives & Provenance Separation',
      icon: <Compass size={16} />,
    },
    {
      id: 'graph',
      code: '04',
      title: 'Taste Graph',
      subtitle: '3D Spatial Constellation, 2D Map & Node Provenance Control',
      icon: <Network size={16} />,
    },
    {
      id: 'archive',
      code: '05',
      title: 'Stands & Pocket',
      subtitle: 'Nested Folders, Collection Intel, Issue Lifecycle, Anchors & Specimens',
      icon: <Archive size={16} />,
    },
    {
      id: 'mirror',
      code: '06',
      title: 'Obsidian Mirror',
      subtitle: '5-Part Contemplative Daily Reading & Botanical Emblem',
      icon: <Eye size={16} />,
    },
    {
      id: 'darkroom',
      code: '07',
      title: 'The Darkroom',
      subtitle: 'Image Reading, Reusable Treatment Recipes & Sonic Decoupling',
      icon: <Sliders size={16} />,
    },
    {
      id: 'foundry',
      code: '08',
      title: 'The Foundry',
      subtitle: 'Grounded Stand-In Plate Architecture, Imprint Signatures & Surface Craft',
      icon: <Stamp size={16} />,
    },
    {
      id: 'clique',
      code: '09',
      title: 'The Proscenium',
      subtitle: 'Public exhibitions, curated works & private circles.',
      icon: <Radio size={16} />,
    },
    {
      id: 'the_edit',
      code: '10',
      title: 'The Edit',
      subtitle: 'Editorial Intelligence Desk, Shopify Embeds & Commerce Storytelling',
      icon: <ShoppingBag size={16} />,
    },
    {
      id: 'wardrobe',
      code: '11',
      title: 'The Wardrobe',
      subtitle: 'Garments, Objects, Silhouette Capsules & Sourcing Anchors',
      icon: <Shirt size={16} />,
    },
    {
      id: 'profile',
      code: '12',
      title: 'Identity Vault',
      subtitle: `Identity Refraction (@${userHandle}), Cosmic Coordinates & Swan Status`,
      icon: <User size={16} />,
    },
    {
      id: 'colophon',
      code: '13',
      title: 'The Colophon',
      subtitle: 'Mimi, in Several Senses · Origin, Methodology & Chamber Guide',
      icon: <Feather size={16} />,
    },
    {
      id: 'the_loom',
      code: '14',
      title: 'The Loom',
      subtitle: 'Campaign Intelligence, Platform Dossiers & Deduplicated Asset Manifest',
      icon: <Layers size={16} />,
    },
    {
      id: 'shadow_memory',
      code: 'SM',
      title: 'Shadow Memory 🕸️',
      subtitle: 'Spider Web Account-Bound Data, Pinned Preferences & Dormant Motifs',
      icon: <span className="text-base">🕸️</span>,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mimi Zine Navigation Directory"
      className="fixed inset-0 z-250 flex justify-end bg-black/65 backdrop-blur-sm animate-in fade-in duration-200"
    >
      {/* Backdrop click to close */}
      <div className="flex-1" onClick={onClose} />

      {/* Slide-over Directory Panel */}
      <div className="w-full max-w-md bg-[#18181B] text-[#FDFBF7] border-l border-white/15 h-full overflow-y-auto p-6 sm:p-8 flex flex-col justify-between space-y-8 shadow-2xl">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-nous-border pb-4">
            <div className="flex items-center gap-3.5">
              <MimiWordmark height={34} className="text-nous-text shrink-0" />
              <div>
                <span className="block font-mono text-[10px] uppercase tracking-[0.26em] text-nous-subtle">
                  CHAMBER DIRECTORY // SPECIFICATION V1.0
                </span>
                <h2 className="font-serif italic text-2xl text-nous-text">Mimi::you Directory</h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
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
                      ? 'bg-[#109E6C]/20 border-[#109E6C] text-emerald-300'
                      : 'border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C]'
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
                className="w-10 h-10 rounded-full border border-nous-border bg-nous-surface flex items-center justify-center text-nous-text hover:border-nous-text transition-colors shadow-2xs"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Mimi Voice Engine Console */}
          <div className="p-4 rounded-2xl border border-nous-border bg-nous-surface space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-text">
                VOICE ENGINE: MIMI
              </span>
              <span className="font-mono text-[9px] uppercase tracking-widest text-[#0D7A53] dark:text-emerald-300">
                24KHZ WAV
              </span>
            </div>

            <p className="font-serif italic text-sm text-nous-subtle leading-snug">
              “Hello darling, I’m Mimi. Not quite a muse, not quite a machine... Think of me as a private atelier for the things you cannot quite explain about yourself.”
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onSelectView('profile');
                  onClose();
                }}
                className="px-3.5 py-2.5 rounded-full border border-nous-border bg-nous-base text-nous-text hover:border-[#109E6C] font-mono text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <User size={12} className="text-[#109E6C]" />
                <span>Identity Vault</span>
              </button>

              <button
                type="button"
                onClick={handleTestMimiVoice}
                disabled={isLoadingMimi}
                className="flex-1 py-2.5 px-4 rounded-full bg-nous-text text-nous-base font-sans text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer"
              >
                {isLoadingMimi ? (
                  <>
                    <Loader2 size={13} className="animate-spin text-[#109E6C]" />
                    <span>LOADING...</span>
                  </>
                ) : isPlayingMimi ? (
                  <>
                    <Square size={11} />
                    <span>STOP INTRO</span>
                  </>
                ) : (
                  <>
                    <Volume2 size={13} />
                    <span>SAMPLE VOICE</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Sonic Decoupling Ambient Logic */}
          <div className="p-4 rounded-2xl border border-nous-border bg-nous-surface space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Volume2 size={14} className={sonicDecouplingEnabled ? 'text-[#109E6C]' : 'text-nous-subtle'} />
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-text">
                  SONIC DECOUPLING
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !sonicDecouplingEnabled;
                  if (next) {
                    soundscapeEngine.start();
                  } else {
                    soundscapeEngine.stop();
                  }
                  setSonicDecouplingEnabled(next);
                }}
                className={`w-10 h-5 rounded-full relative transition-colors duration-200 focus:outline-none cursor-pointer ${
                  sonicDecouplingEnabled ? 'bg-[#109E6C]' : 'bg-nous-border'
                }`}
              >
                <div
                  className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform duration-200 ${
                    sonicDecouplingEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            <p className="font-serif italic text-xs text-nous-subtle leading-relaxed">
              Initiates a low-bitrate ambient loop when reading zines to facilitate deeper immersion.
            </p>
          </div>

          {/* Primary Navigation Destinations */}
          <nav aria-label="Directory Destinations" className="space-y-2">
            <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle px-1">
              01 // EDITORIAL CHAMBERS
            </span>
            {menuDestinations.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectView(item.id);
                    onClose();
                  }}
                  className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all ${
                    active
                      ? 'bg-[#109E6C] text-white border-[#109E6C] shadow-md'
                      : 'bg-nous-surface border-nous-border text-nous-text hover:border-nous-text shadow-2xs'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`font-mono text-[10px] mt-1 ${
                        active ? 'text-white/80' : 'text-nous-subtle'
                      }`}
                    >
                      {item.code}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {item.icon}
                        <span className="font-serif italic text-xl leading-none">
                          {item.title}
                        </span>
                      </div>
                      <p
                        className={`font-sans text-[11px] mt-1 truncate ${
                          active ? 'text-white/90' : 'text-nous-subtle'
                        }`}
                      >
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    size={15}
                    className={`shrink-0 ${active ? 'text-white' : 'text-nous-subtle'}`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Palette & Atmosphere Controls */}
          <div className="pt-3 border-t border-nous-border">
            <PalettePicker />
          </div>

          {/* System Protocols */}
          <div className="space-y-2 pt-2 border-t border-nous-border">
            <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle">
              03 // SYSTEM PROTOCOLS
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenIdentityShare) onOpenIdentityShare();
                  else if (onOpenSovereign) onOpenSovereign();
                }}
                className="p-3 rounded-xl border border-nous-border bg-white/70 dark:bg-white/5 text-left hover:border-nous-text transition-colors"
              >
                <User size={14} className="text-[#109E6C] mb-1" />
                <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-text">
                  Identity & Share
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCuratorNote();
                }}
                className="p-3 rounded-xl border border-nous-border bg-white/70 dark:bg-white/5 text-left hover:border-nous-text transition-colors"
              >
                <Info size={14} className="text-nous-text mb-1" />
                <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-text">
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
                  className="p-3 rounded-xl border border-nous-border bg-white/70 dark:bg-white/5 text-left hover:border-nous-text transition-colors"
                >
                  <BookOpen size={14} className="text-nous-text mb-1" />
                  <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-text">
                    How Mimi Works
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOnboarding();
                }}
                className="p-3 rounded-xl border border-nous-border bg-white/70 dark:bg-white/5 text-left hover:border-nous-text transition-colors"
              >
                <Sparkles size={14} className="text-[#109E6C] mb-1" />
                <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-text">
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
                className="p-3 rounded-xl border border-nous-border bg-white/70 dark:bg-white/5 text-left hover:border-nous-text transition-colors"
              >
                <Shield size={14} className="text-amber-600 mb-1" />
                <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-text">
                  Browser Sentinel
                </span>
              </button>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenAddToHomeScreen) onOpenAddToHomeScreen();
                }}
                className="w-full p-3 rounded-xl border border-nous-border bg-nous-surface text-left hover:border-nous-text transition-colors flex items-center gap-3 cursor-pointer shadow-2xs"
              >
                <Smartphone size={16} className="text-nous-text shrink-0" />
                <div>
                  <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-nous-text">
                    Keep Mimi on Your Home Screen
                  </span>
                  <span className="font-serif italic text-xs text-nous-subtle">
                    Save www.mimi.you to iPhone Safari or Android Chrome for one-tap access.
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenSystemManual) onOpenSystemManual();
                }}
                className="w-full p-3 rounded-xl border border-[#109E6C]/40 bg-[#E6F7F0]/40 dark:bg-emerald-950/40 text-left hover:border-[#109E6C] transition-colors flex items-center gap-3 cursor-pointer"
              >
                <BookOpen size={16} className="text-[#109E6C] shrink-0" />
                <div>
                  <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300">
                    System Manual, Terms of Service & Privacy Policy
                  </span>
                  <span className="font-serif italic text-xs text-nous-subtle">
                    Official system documentation, instructions, and legal policies.
                  </span>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Official Mimi Social Channels */}
        <div className="py-3 border-t border-nous-border/70 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle">
            Follow Mimi
          </span>
          <MimiSocialLinks variant="menu" />
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-nous-border flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.2em] text-nous-subtle">
          <div className="flex items-center gap-2">
            <MimiWordmark height={14} title={null} className="text-nous-text opacity-75" />
            <span>MIMI::YOU // KORE VOICE ACTIVE</span>
          </div>
          <span>SPEC V1.0</span>
        </div>
      </div>
    </div>
  );
};

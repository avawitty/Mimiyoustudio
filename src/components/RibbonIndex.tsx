import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  BookOpen,
  Sparkles,
  Wand2,
  Compass,
  Network,
  Archive,
  Eye,
  Sliders,
  MessageSquare,
  Radio,
  ShoppingBag,
  User,
  ChevronDown,
  Shirt,
  Pin,
  PinOff,
  PanelLeftOpen,
  Feather,
  Layers,
  Stamp,
} from 'lucide-react';
import { ViewMode } from './NavigationMenu';
import { MimiWordmark } from './MimiWordmark';
import { triggerHaptic } from '../utils/haptics';

export interface ChapterItem {
  id: ViewMode;
  code: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  phase: string;
}

export const CHAPTERS_REGISTRY: ChapterItem[] = [
  {
    id: 'dossier',
    code: '00',
    title: 'Aesthetic Dossier',
    subtitle: 'Living Taste Identity & Provenance',
    icon: <BookOpen size={13} />,
    phase: 'Signature',
  },
  {
    id: 'studio',
    code: '01',
    title: 'The Studio',
    subtitle: 'Creative Direction & Issue Binding',
    icon: <Sparkles size={13} />,
    phase: 'Create',
  },
  {
    id: 'tailor',
    code: '02',
    title: 'The Tailor',
    subtitle: 'Taste Calibration & Style DNA',
    icon: <Wand2 size={13} />,
    phase: 'Refine',
  },
  {
    id: 'scry',
    code: '03',
    title: 'Scry Engine',
    subtitle: '6 Discovery Modes & Hypotheses',
    icon: <Compass size={13} />,
    phase: 'Reflect',
  },
  {
    id: 'graph',
    code: '04',
    title: 'Taste Graph',
    subtitle: '3D Constellation & Semantic Radar',
    icon: <Network size={13} />,
    phase: 'Reflect',
  },
  {
    id: 'archive',
    code: '05',
    title: 'Stands & Pocket',
    subtitle: 'Foldered Specimen Cabinet',
    icon: <Archive size={13} />,
    phase: 'Create',
  },
  {
    id: 'mirror',
    code: '06',
    title: 'Obsidian Mirror',
    subtitle: 'Contemplative Daily Synthesis',
    icon: <Eye size={13} />,
    phase: 'Reflect',
  },
  {
    id: 'darkroom',
    code: '07',
    title: 'The Darkroom',
    subtitle: 'Controlled Image Lab & Shaders',
    icon: <Sliders size={13} />,
    phase: 'Create',
  },
  {
    id: 'salon',
    code: '08',
    title: 'Curatorial Salon',
    subtitle: 'Real-Time Voice & Atelier',
    icon: <MessageSquare size={13} />,
    phase: 'Refine',
  },
  {
    id: 'clique',
    code: '09',
    title: 'The Proscenium',
    subtitle: 'Public exhibitions & curated works',
    icon: <Radio size={13} />,
    phase: 'Observe',
  },
  {
    id: 'the_edit',
    code: '10',
    title: 'The Edit',
    subtitle: 'Publishing & Shopify Embeds',
    icon: <ShoppingBag size={13} />,
    phase: 'Refine',
  },
  {
    id: 'wardrobe',
    code: '11',
    title: 'The Wardrobe',
    subtitle: 'Garments, Objects & Capsules',
    icon: <Shirt size={13} />,
    phase: 'Create',
  },
  {
    id: 'profile',
    code: '12',
    title: 'Identity Vault',
    subtitle: 'Cosmic Coordinates & Swan Status',
    icon: <User size={13} />,
    phase: 'Signature',
  },
  {
    id: 'colophon',
    code: '13',
    title: 'The Colophon',
    subtitle: 'Origin, Methodology & Chamber Guide',
    icon: <Feather size={13} />,
    phase: 'Origin',
  },
  {
    id: 'the_loom',
    code: '14',
    title: 'The Loom',
    subtitle: 'Campaign Intelligence & Orchestration',
    icon: <Layers size={13} />,
    phase: 'Create',
  },
  {
    id: 'foundry',
    code: '15',
    title: 'The Foundry',
    subtitle: 'Plate Architecture, Imprint & Surface Craft',
    icon: <Stamp size={13} />,
    phase: 'Create',
  },
];

interface RibbonIndexProps {
  activeView: ViewMode;
  onSelectView: (view: ViewMode) => void;
  isZenMode?: boolean;
  isFocusMode?: boolean;
  isPinned?: boolean;
  canDockRail?: boolean;
  onTogglePin?: () => void;
}

export const RibbonIndex: React.FC<RibbonIndexProps> = ({
  activeView,
  onSelectView,
  isZenMode = false,
  isFocusMode = false,
  isPinned = false,
  canDockRail = false,
  onTogglePin,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeChapter = CHAPTERS_REGISTRY.find((c) => c.id === activeView) || CHAPTERS_REGISTRY[1];
  const isRailDocked = Boolean(isPinned && canDockRail && !isFocusMode);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (isOpen && containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleSelect = (view: ViewMode) => {
    triggerHaptic('medium');
    onSelectView(view);
    setIsOpen(false);
  };

  if (isZenMode || isFocusMode) return null;

  return (
    <>
      {/* Dimmed Backdrop when Ribbon is expanded */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-190 bg-black/40 backdrop-blur-3xs"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* DOCKED VERTICAL NAVIGATION RAIL TOOLBAR (Desktop >= 1024px when Pinned) */}
      <AnimatePresence>
        {isRailDocked && !isOpen && (
          <motion.nav
            key="pinned-navigation-rail"
            data-testid="pinned-navigation-rail"
            aria-label="Pinned Navigation Rail Toolbar"
            initial={{ x: -28, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -28, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="fixed left-3 top-3 bottom-3 z-150 hidden lg:flex flex-col items-center justify-between w-[54px] py-3 px-1.5 rounded-full bg-white/95 dark:bg-[#161514]/95 backdrop-blur-md border border-nous-border/80 shadow-md"
          >
            {/* Top Rail Controls: Unpin + Expand Full Drawer */}
            <div className="flex flex-col items-center gap-1 pb-2 border-b border-nous-border/60 w-full shrink-0">
              {onTogglePin && (
                <button
                  type="button"
                  data-testid="ribbon-unpin-rail-btn"
                  onClick={() => {
                    triggerHaptic('selection');
                    onTogglePin();
                  }}
                  title="Unpin vertical rail back to bookmark ribbon"
                  aria-label="Unpin vertical navigation rail"
                  className="w-8 h-8 rounded-full hover:bg-[#FAF8F5] dark:hover:bg-stone-800 flex items-center justify-center text-[#109E6C] hover:text-nous-text transition-colors cursor-pointer"
                >
                  <PinOff size={14} strokeWidth={1.35} />
                </button>
              )}

              <button
                type="button"
                data-testid="ribbon-rail-expand-btn"
                onClick={() => {
                  triggerHaptic('selection');
                  setIsOpen(true);
                }}
                title="Expand full Folio Chapters drawer"
                aria-label="Expand full navigation drawer"
                className="w-8 h-8 rounded-full hover:bg-[#FAF8F5] dark:hover:bg-stone-800 flex items-center justify-center text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                <PanelLeftOpen size={14} strokeWidth={1.35} />
              </button>
            </div>

            {/* Middle: 13 Thin-Line Chapter Icons with Hover Label Tooltips */}
            <div className="flex-1 flex flex-col items-center justify-center gap-0.5 xl:gap-1 py-1.5 w-full min-h-0">
              {CHAPTERS_REGISTRY.map((chapter) => {
                const isActive = chapter.id === activeView;
                const thinIcon = React.isValidElement(chapter.icon)
                  ? React.cloneElement(chapter.icon as React.ReactElement<any>, {
                      size: 15,
                      strokeWidth: isActive ? 1.65 : 1.35,
                    })
                  : chapter.icon;

                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => handleSelect(chapter.id)}
                    aria-label={`Chapter ${chapter.code}: ${chapter.title}`}
                    aria-current={isActive ? 'page' : undefined}
                    title={`${chapter.code} · ${chapter.title} — ${chapter.subtitle}`}
                    className={`relative w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer group shrink-0 ${
                      isActive
                        ? 'bg-[#141413] text-white dark:bg-white dark:text-stone-900 shadow-2xs'
                        : 'text-nous-text/75 hover:text-[#109E6C] hover:bg-[#FAF8F5] dark:hover:bg-stone-800'
                    }`}
                  >
                    {thinIcon}

                    {/* Floating Right-Side Tooltip Pill on Hover */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full ml-3 px-2.5 py-1 rounded-full bg-[#141413] dark:bg-stone-100 text-white dark:text-stone-900 border border-white/10 shadow-lg whitespace-nowrap flex items-center gap-1.5 z-200"
                    >
                      <span className="font-mono text-[9px] font-bold text-[#109E6C] dark:text-emerald-700">
                        {chapter.code}
                      </span>
                      <span className="font-serif italic text-xs leading-none">
                        {chapter.title}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Bottom Active Chapter Code Indicator */}
            <div className="pt-2 border-t border-nous-border/60 w-full flex flex-col items-center shrink-0">
              <span
                title={`Active Chapter ${activeChapter.code}: ${activeChapter.title}`}
                className="font-mono text-[9px] font-bold tracking-widest text-nous-subtle"
              >
                {activeChapter.code}
              </span>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      {/* The Root-Level Fixed Bookmark Ribbon Container */}
      <div ref={containerRef} className="fixed top-0 left-3 sm:left-6 z-200 pointer-events-auto">
        <AnimatePresence mode="popLayout">
          {!isOpen && !isRailDocked ? (
            /* =========================================================================
               RESTING STATE: Compact physical Bookmark Tab hanging from top
               ========================================================================= */
            <motion.button
              key="ribbon-closed"
              layoutId="ribbon-index-tab"
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setIsOpen(true);
              }}
              whileHover={{ y: 2, scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              aria-expanded={false}
              aria-label={`Open Folio Ribbon Index. Currently on Chapter ${activeChapter.code}: ${activeChapter.title}`}
              style={{
                clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 10px), 0 100%)',
                backgroundColor: 'var(--color-accent)',
                color: 'var(--color-on-accent)',
                boxShadow: '0 6px 16px -3px rgba(0, 0, 0, 0.3)',
              }}
              className="w-8 sm:w-10 h-12 sm:h-16 flex flex-col items-center pt-2 sm:pt-2.5 pb-2.5 sm:pb-3 cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] focus-visible:outline-none group"
            >
              <span className="w-2.5 sm:w-3 h-[1.5px] bg-current opacity-60 mb-0.5" />
              <span className="font-mono text-[10px] sm:text-[11.5px] font-extrabold tracking-widest my-auto">
                {activeChapter.code}
              </span>
              <ChevronDown size={8} className="opacity-70 group-hover:translate-y-0.5 transition-transform mb-1" />
            </motion.button>
          ) : isOpen ? (
            /* =========================================================================
               EXPANDED STATE: Seamlessly morphed physical ribbon card
               ========================================================================= */
            <motion.div
              key="ribbon-opened"
              layoutId="ribbon-index-tab"
              transition={{ type: 'spring', stiffness: 350, damping: 28 }}
              style={{
                clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 16px), 50% 100%, 0 calc(100% - 16px))',
                backgroundColor: '#18181B',
                color: '#FDFBF7',
              }}
              className="w-[280px] sm:w-[330px] shadow-2xl border border-[#3F3F46] pb-4 max-h-[72vh] flex flex-col overflow-hidden pointer-events-auto origin-top-left"
              role="dialog"
              aria-label="Folio Navigation Ribbon Index"
            >
              {/* Ribbon Header */}
              <div className="flex items-center justify-between px-3.5 pt-3.5 pb-2.5 border-b border-white/10 bg-black/60 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MimiWordmark height={16} variant="white" title={null} className="shrink-0" />
                  <span className="font-mono text-[9px] tracking-[0.18em] uppercase text-white/70 truncate">
                    FOLIO INDEX // CHAPTERS
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {canDockRail && onTogglePin && (
                    <button
                      type="button"
                      data-testid="ribbon-pin-to-side-btn"
                      onClick={() => {
                        triggerHaptic('selection');
                        onTogglePin();
                        setIsOpen(false);
                      }}
                      title={
                        isPinned
                          ? 'Unpin side rail back to bookmark tab'
                          : 'Pin navigation drawer to side as a vertical rail toolbar'
                      }
                      aria-label={
                        isPinned
                          ? 'Unpin navigation rail'
                          : 'Pin navigation drawer to side as vertical rail'
                      }
                      className={`px-2 py-1 rounded-full border font-mono text-[8.5px] uppercase tracking-wider inline-flex items-center gap-1 transition-colors cursor-pointer ${
                        isPinned
                          ? 'bg-[#109E6C]/25 border-[#109E6C]/60 text-emerald-300 hover:bg-[#109E6C]/40'
                          : 'bg-white/5 border-white/15 text-white/75 hover:text-white hover:border-white/40'
                      }`}
                    >
                      {isPinned ? (
                        <>
                          <PinOff size={10} />
                          <span>Unpin</span>
                        </>
                      ) : (
                        <>
                          <Pin size={10} />
                          <span>Pin</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="p-1 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="Close Ribbon Index"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* Scrollable Chapter List */}
              <div className="overflow-y-auto py-1.5 px-1.5 space-y-1 flex-1">
                {CHAPTERS_REGISTRY.map((chapter) => {
                  const isActive = chapter.id === activeView;
                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      onClick={() => handleSelect(chapter.id)}
                      className={`w-full text-left px-2.5 py-2 rounded-xl transition-all flex items-start gap-2.5 cursor-pointer group ${
                        isActive
                          ? 'bg-[#109E6C]/25 border border-[#109E6C]/60 text-white'
                          : 'hover:bg-white/5 text-white/80 hover:text-white border border-transparent'
                      }`}
                    >
                      {/* Chapter Numeral */}
                      <span
                        className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                          isActive
                            ? 'bg-[#109E6C] text-black font-bold'
                            : 'text-white/60 group-hover:text-white bg-white/5'
                        }`}
                      >
                        {chapter.code}
                      </span>

                      {/* Title & Phase */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-serif italic text-xs font-medium truncate">
                            {chapter.title}
                          </span>
                          <span className="text-[9px] font-mono text-white/40 uppercase">
                            {chapter.phase}
                          </span>
                        </div>
                        <p className="text-[10px] text-white/50 truncate font-sans mt-0.5">
                          {chapter.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Bottom Linen Seam Hint */}
              <div className="py-2 px-3 bg-black/30 border-t border-white/10 flex items-center justify-center gap-1.5">
                <MimiWordmark height={10} variant="white" title={null} className="opacity-50" />
                <span className="font-mono text-[8.5px] uppercase tracking-widest text-white/40">
                  MIMI::YOU SOVEREIGN FOLIO
                </span>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </>
  );
};

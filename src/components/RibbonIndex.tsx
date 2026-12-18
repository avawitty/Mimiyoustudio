import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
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
  PanelLeftClose,
  Feather,
  Layers,
  Stamp,
  Search,
} from 'lucide-react';
import { ViewMode } from './NavigationMenu';
import { MimiWordmark } from './MimiWordmark';
import { triggerHaptic } from '../utils/haptics';
import {
  useGlobalNavHidden,
  NAV_SPRING_DRAWER_OPEN,
  NAV_SPRING_DRAWER_CLOSE,
  NAV_REDUCED_MOTION_TRANSITION,
} from '../hooks/useScrollHideNav';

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

const CHAPTER_GROUPS: {
  code: string;
  label: string;
  ids: ViewMode[];
}[] = [
  {
    code: '01',
    label: 'Create & Publish',
    ids: ['studio', 'archive', 'darkroom', 'foundry', 'wardrobe', 'the_loom', 'the_edit'],
  },
  {
    code: '02',
    label: 'Discover & Map',
    ids: ['scry', 'mirror', 'clique', 'salon'],
  },
  {
    code: '03',
    label: 'Identity & Origin',
    ids: ['dossier', 'tailor', 'profile', 'colophon'],
  },
];

interface RibbonIndexProps {
  activeView: ViewMode;
  onSelectView: (view: ViewMode) => void;
  isZenMode?: boolean;
  isFocusMode?: boolean;
  isPinned?: boolean;
  isExpanded?: boolean;
  canDockRail?: boolean;
  onTogglePin?: () => void;
  onToggleExpand?: () => void;
  onOpenCommand?: () => void;
}

export const RibbonIndex: React.FC<RibbonIndexProps> = ({
  activeView,
  onSelectView,
  isZenMode = false,
  isFocusMode = false,
  isPinned = false,
  isExpanded = false,
  canDockRail = false,
  onTogglePin,
  onToggleExpand,
  onOpenCommand,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredRailTooltip, setHoveredRailTooltip] = useState<{
    chapter: ChapterItem;
    top: number;
    left: number;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const filterInputRef = useRef<HTMLInputElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const isGlobalNavHidden = useGlobalNavHidden();

  const normalizedView: ViewMode = activeView === 'proscenium' ? 'clique' : activeView;
  const activeChapter =
    CHAPTERS_REGISTRY.find((c) => c.id === normalizedView) || CHAPTERS_REGISTRY[1];
  const isRailDocked = Boolean(isPinned && canDockRail && !isFocusMode);
  const shouldHideRestingBookmark = isGlobalNavHidden && !isOpen && !isRailDocked;
  const bookmarkSpringTransition = prefersReducedMotion
    ? NAV_REDUCED_MOTION_TRANSITION
    : shouldHideRestingBookmark
      ? NAV_SPRING_DRAWER_CLOSE
      : NAV_SPRING_DRAWER_OPEN;

  const groupedChapters = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return CHAPTER_GROUPS.map((group) => {
      const items = group.ids
        .map((id) => CHAPTERS_REGISTRY.find((c) => c.id === id))
        .filter((item): item is ChapterItem => Boolean(item))
        .filter((item) => {
          if (!query) return true;
          return (
            item.title.toLowerCase().includes(query) ||
            item.subtitle.toLowerCase().includes(query) ||
            item.code.toLowerCase().includes(query) ||
            item.phase.toLowerCase().includes(query)
          );
        });
      return { ...group, items };
    }).filter((group) => group.items.length > 0);
  }, [searchQuery]);

  // Reset search when closing popover; gently focus on desktop open
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      return;
    }
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      const timer = window.setTimeout(() => filterInputRef.current?.focus(), 80);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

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

      {/* DOCKED DESKTOP NAVIGATION SIDEBAR / RAIL (Desktop >= 1024px when Pinned) */}
      <AnimatePresence>
        {isRailDocked && !isOpen && (
          <motion.nav
            key="pinned-navigation-rail"
            data-testid="pinned-navigation-rail"
            aria-label="Pinned Chambers Navigation"
            initial={{ x: -24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className={`fixed left-3 top-3 bottom-3 z-150 hidden lg:flex flex-col bg-white/95 dark:bg-[#151413]/95 backdrop-blur-md border border-nous-border/80 shadow-md transition-[width,border-radius] duration-200 overflow-hidden ${
              isExpanded
                ? 'w-[228px] rounded-3xl py-3.5 px-3'
                : 'w-[56px] rounded-2xl py-2.5 px-1.5 items-center'
            }`}
          >
            {/* Top Rail Header Controls */}
            <div
              className={`flex shrink-0 pb-2.5 border-b border-nous-border/60 w-full ${
                isExpanded
                  ? 'items-center justify-between gap-2 px-1'
                  : 'flex-col items-center gap-1'
              }`}
            >
              {isExpanded ? (
                <>
                  <div className="flex items-center gap-2 min-w-0">
                    <MimiWordmark height={15} title={null} className="text-nous-text shrink-0" />
                    <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle truncate">
                      Chambers
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {onToggleExpand && (
                      <button
                        type="button"
                        data-testid="ribbon-rail-expand-btn"
                        onClick={() => {
                          triggerHaptic('selection');
                          onToggleExpand();
                        }}
                        title="Collapse to compact icon rail"
                        aria-label="Collapse sidebar to compact icon rail"
                        className="w-7 h-7 rounded-full hover:bg-[#FAF8F5] dark:hover:bg-stone-800 flex items-center justify-center text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
                      >
                        <PanelLeftClose size={14} strokeWidth={1.5} />
                      </button>
                    )}
                    {onTogglePin && (
                      <button
                        type="button"
                        data-testid="ribbon-unpin-rail-btn"
                        onClick={() => {
                          triggerHaptic('selection');
                          onTogglePin();
                        }}
                        title="Unpin sidebar back to top bookmark tab"
                        aria-label="Unpin navigation sidebar"
                        className="w-7 h-7 rounded-full hover:bg-[#FAF8F5] dark:hover:bg-stone-800 flex items-center justify-center text-[#109E6C] hover:text-nous-text transition-colors cursor-pointer"
                      >
                        <PinOff size={13.5} strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {onTogglePin && (
                    <button
                      type="button"
                      data-testid="ribbon-unpin-rail-btn"
                      onClick={() => {
                        triggerHaptic('selection');
                        setHoveredRailTooltip(null);
                        onTogglePin();
                      }}
                      title="Unpin vertical rail back to bookmark ribbon"
                      aria-label="Unpin vertical navigation rail"
                      className="w-9 h-8 rounded-xl hover:bg-[#FAF8F5] dark:hover:bg-stone-800 flex items-center justify-center text-[#109E6C] hover:text-nous-text transition-colors cursor-pointer"
                    >
                      <PinOff size={14} strokeWidth={1.5} />
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="ribbon-rail-expand-btn"
                    onClick={() => {
                      triggerHaptic('selection');
                      setHoveredRailTooltip(null);
                      if (onToggleExpand) {
                        onToggleExpand();
                      } else {
                        setIsOpen(true);
                      }
                    }}
                    title={onToggleExpand ? 'Expand labeled chambers sidebar' : 'Expand full Folio Chapters drawer'}
                    aria-label="Expand chambers sidebar"
                    className="w-9 h-8 rounded-xl hover:bg-[#FAF8F5] dark:hover:bg-stone-800 flex items-center justify-center text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
                  >
                    <PanelLeftOpen size={14} strokeWidth={1.5} />
                  </button>
                </>
              )}
            </div>

            {/* Middle: Categorized Chambers (Labeled Sidebar vs Compact Icon Rail) */}
            {isExpanded ? (
              <div className="flex-1 overflow-y-auto overscroll-contain py-2.5 space-y-4 min-h-0 pr-0.5">
                {CHAPTER_GROUPS.map((group) => {
                  const groupItems = group.ids
                    .map((id) => CHAPTERS_REGISTRY.find((c) => c.id === id))
                    .filter((c): c is ChapterItem => Boolean(c));
                  return (
                    <div key={group.code} className="space-y-1">
                      <div className="flex items-center gap-2 px-2 pb-0.5">
                        <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-nous-subtle font-semibold whitespace-nowrap">
                          {group.code} · {group.label}
                        </span>
                        <span className="flex-1 h-px bg-nous-border/50" />
                      </div>
                      {groupItems.map((chapter) => {
                        const isActive = chapter.id === normalizedView;
                        const thinIcon = React.isValidElement(chapter.icon)
                          ? React.cloneElement(chapter.icon as React.ReactElement<any>, {
                              size: 14,
                              strokeWidth: isActive ? 1.85 : 1.45,
                            })
                          : chapter.icon;

                        return (
                          <button
                            key={chapter.id}
                            type="button"
                            onClick={() => handleSelect(chapter.id)}
                            aria-current={isActive ? 'page' : undefined}
                            title={`${chapter.code} · ${chapter.title} — ${chapter.subtitle}`}
                            className={`w-full px-2.5 py-1.5 rounded-xl flex items-center gap-2.5 text-left transition-colors cursor-pointer group ${
                              isActive
                                ? 'bg-[#141413] text-white dark:bg-white dark:text-stone-900 shadow-2xs'
                                : 'text-nous-text/80 hover:text-nous-text hover:bg-[#FAF8F5] dark:hover:bg-stone-800/80'
                            }`}
                          >
                            <span
                              className={`shrink-0 ${
                                isActive
                                  ? 'text-emerald-300 dark:text-[#0D7A53]'
                                  : 'text-nous-subtle group-hover:text-[#0D7A53] dark:group-hover:text-emerald-400'
                              }`}
                            >
                              {thinIcon}
                            </span>
                            <span className="flex-1 min-w-0 font-sans text-[12px] font-medium truncate leading-tight">
                              {chapter.title.replace(/^The\s+/i, '')}
                            </span>
                            <span
                              className={`font-mono text-[9px] shrink-0 ${
                                isActive
                                  ? 'text-white/65 dark:text-stone-500'
                                  : 'text-nous-subtle/70'
                              }`}
                            >
                              {chapter.code}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                onScroll={() => setHoveredRailTooltip(null)}
                onMouseLeave={() => setHoveredRailTooltip(null)}
                className="flex-1 flex flex-col items-center justify-start gap-1 py-2 w-full min-h-0 overflow-y-auto overscroll-contain scroll-smooth no-scrollbar"
              >
                {CHAPTER_GROUPS.map((group, groupIdx) => {
                  const groupItems = group.ids
                    .map((id) => CHAPTERS_REGISTRY.find((c) => c.id === id))
                    .filter((c): c is ChapterItem => Boolean(c));
                  return (
                    <React.Fragment key={group.code}>
                      {groupIdx > 0 && (
                        <span
                          aria-hidden="true"
                          className="w-5 h-px bg-nous-border/75 my-1 shrink-0"
                        />
                      )}
                      {groupItems.map((chapter) => {
                        const isActive = chapter.id === normalizedView;
                        const thinIcon = React.isValidElement(chapter.icon)
                          ? React.cloneElement(chapter.icon as React.ReactElement<any>, {
                              size: 15,
                              strokeWidth: isActive ? 1.85 : 1.45,
                            })
                          : chapter.icon;

                        return (
                          <button
                            key={chapter.id}
                            type="button"
                            onClick={() => {
                              setHoveredRailTooltip(null);
                              handleSelect(chapter.id);
                            }}
                            onMouseEnter={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setHoveredRailTooltip({
                                chapter,
                                top: rect.top + rect.height / 2,
                                left: rect.right + 12,
                              });
                            }}
                            onFocus={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setHoveredRailTooltip({
                                chapter,
                                top: rect.top + rect.height / 2,
                                left: rect.right + 12,
                              });
                            }}
                            onBlur={() => setHoveredRailTooltip(null)}
                            aria-label={`Chapter ${chapter.code}: ${chapter.title}`}
                            aria-current={isActive ? 'page' : undefined}
                            title={`${chapter.code} · ${chapter.title} — ${chapter.subtitle}`}
                            className={`relative w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
                              isActive
                                ? 'bg-[#141413] text-white dark:bg-white dark:text-stone-900 shadow-2xs'
                                : 'text-nous-text/75 hover:text-[#109E6C] hover:bg-[#FAF8F5] dark:hover:bg-stone-800'
                            }`}
                          >
                            {thinIcon}
                          </button>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            {/* Bottom Footer: Active Chapter / Quick Search Trigger */}
            <div className="pt-2 border-t border-nous-border/60 w-full flex flex-col items-center shrink-0">
              {isExpanded && onOpenCommand ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onOpenCommand();
                  }}
                  className="w-full h-8 px-2.5 rounded-xl border border-nous-border bg-nous-panel/80 hover:border-nous-text text-nous-subtle hover:text-nous-text flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 text-[11px] font-sans">
                    <Search size={12} />
                    <span>Quick jump</span>
                  </span>
                  <kbd className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-nous-surface border border-nous-border/80">
                    ⌘K
                  </kbd>
                </button>
              ) : (
                <span
                  title={`Active Chapter ${activeChapter.code}: ${activeChapter.title}`}
                  className="font-mono text-[9.5px] font-bold tracking-widest text-nous-subtle py-0.5"
                >
                  {activeChapter.code}
                </span>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      {/* Unclipped Fixed Hover Tooltip for Compact Scrollable Icon Rail */}
      {isRailDocked && !isOpen && !isExpanded && hoveredRailTooltip && (
        <div
          role="tooltip"
          style={{
            top: hoveredRailTooltip.top,
            left: hoveredRailTooltip.left,
            transform: 'translateY(-50%)',
          }}
          className="fixed z-210 hidden lg:flex pointer-events-none px-3 py-1.5 rounded-xl bg-[#141413] dark:bg-stone-100 text-white dark:text-stone-900 border border-white/10 shadow-lg whitespace-nowrap flex-col items-start gap-0.5"
        >
          <span className="flex items-center gap-1.5">
            <span className="font-mono text-[9px] font-bold text-[#109E6C] dark:text-emerald-700">
              {hoveredRailTooltip.chapter.code}
            </span>
            <span className="font-serif italic text-xs leading-none">
              {hoveredRailTooltip.chapter.title}
            </span>
          </span>
          <span className="font-sans text-[10px] text-white/65 dark:text-stone-600 leading-none">
            {hoveredRailTooltip.chapter.subtitle}
          </span>
        </div>
      )}

      {/* The Root-Level Fixed Bookmark Ribbon Container */}
      <motion.div
        ref={containerRef}
        initial={false}
        animate={{
          y: shouldHideRestingBookmark ? (prefersReducedMotion ? 0 : '-125%') : 0,
          opacity: shouldHideRestingBookmark ? 0 : 1,
        }}
        transition={bookmarkSpringTransition}
        style={{ willChange: 'transform, opacity' }}
        className={`fixed top-[env(safe-area-inset-top,0px)] left-3 sm:left-5 z-200 ${
          shouldHideRestingBookmark ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        <AnimatePresence mode="popLayout">
          {!isOpen && !isRailDocked ? (
            /* =========================================================================
               RESTING STATE: Compact physical Bookmark Tab hanging from top
               ========================================================================= */
            <div className="relative group flex items-start">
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
                  boxShadow: '0 6px 16px -3px rgba(0, 0, 0, 0.28)',
                }}
                className="w-9 sm:w-9 h-12 sm:h-14 flex flex-col items-center pt-2 pb-2.5 cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] focus-visible:outline-none"
              >
                <span className="w-2.5 h-[1.5px] bg-current opacity-60 mb-0.5" />
                <span className="font-mono text-[10px] sm:text-[11px] font-extrabold tracking-widest my-auto">
                  {activeChapter.code}
                </span>
                <ChevronDown size={8} className="opacity-70 group-hover:translate-y-0.5 transition-transform mb-0.5" />
              </motion.button>

              {/* Desktop Hover Discovery Hint beside Hanging Ribbon */}
              <span
                aria-hidden="true"
                className="hidden sm:inline-flex pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute left-full top-2.5 ml-2.5 px-2.5 py-1 rounded-full bg-[#141413] dark:bg-stone-100 text-white dark:text-stone-900 shadow-lg whitespace-nowrap items-center gap-1.5 border border-white/10"
              >
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-emerald-400 dark:text-emerald-700 font-bold">
                  Chambers
                </span>
                <span className="opacity-40">·</span>
                <span className="font-serif italic text-xs leading-none">
                  {activeChapter.title}
                </span>
              </span>
            </div>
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
              className="w-[min(88vw,336px)] sm:w-[348px] shadow-2xl border border-[#3F3F46] pb-4 max-h-[82dvh] flex flex-col overflow-hidden pointer-events-auto origin-top-left"
              role="dialog"
              aria-label="Folio Navigation Ribbon Index"
            >
              {/* Ribbon Header */}
              <div className="flex items-center justify-between px-3.5 pt-3 pb-2.5 border-b border-white/10 bg-black/60 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MimiWordmark height={16} variant="white" title={null} className="shrink-0" />
                  <span className="font-mono text-[9.5px] tracking-[0.18em] uppercase text-white/75 truncate">
                    Folio Chapters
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
                          ? 'Unpin sidebar back to bookmark tab'
                          : 'Pin navigation sidebar to the left edge'
                      }
                      aria-label={
                        isPinned
                          ? 'Unpin navigation sidebar'
                          : 'Pin navigation sidebar to left edge'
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
                          <span>Pin Sidebar</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="w-10 h-10 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="Close Ribbon Index"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Quick Filter Input */}
              <div className="px-3 pt-2.5 pb-1.5 border-b border-white/10 bg-black/25">
                <div className="relative flex items-center">
                  <Search size={12.5} className="absolute left-2.5 text-white/45 pointer-events-none" />
                  <input
                    ref={filterInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter 16 chambers…"
                    aria-label="Filter chambers"
                    className="w-full h-8 pl-8 pr-7 rounded-lg bg-white/8 border border-white/12 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#109E6C] transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear filter"
                      className="absolute right-2 text-white/50 hover:text-white cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* Scrollable Categorized Chapter List */}
              <div className="overflow-y-auto overscroll-contain py-2 px-2.5 space-y-3.5 flex-1">
                {groupedChapters.length === 0 ? (
                  <p className="py-6 text-center font-mono text-[10px] uppercase tracking-wider text-white/45">
                    No matching chamber
                  </p>
                ) : (
                  groupedChapters.map((group) => (
                    <div key={group.code} className="space-y-1">
                      <div className="flex items-center gap-2 px-2 pb-0.5">
                        <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-emerald-400/85 font-semibold shrink-0">
                          {group.code} · {group.label}
                        </span>
                        <span className="flex-1 h-px bg-white/10" />
                      </div>
                      {group.items.map((chapter) => {
                        const isActive = chapter.id === normalizedView;
                        return (
                          <button
                            key={chapter.id}
                            type="button"
                            onClick={() => handleSelect(chapter.id)}
                            className={`w-full min-h-[44px] text-left px-2.5 py-2 rounded-xl transition-all flex items-center gap-2.5 cursor-pointer group ${
                              isActive
                                ? 'bg-[#109E6C]/25 border border-[#109E6C]/60 text-white'
                                : 'hover:bg-white/6 text-white/85 hover:text-white border border-transparent'
                            }`}
                          >
                            {/* Chapter Numeral */}
                            <span
                              className={`font-mono text-[10.5px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                                isActive
                                  ? 'bg-[#109E6C] text-black font-bold'
                                  : 'text-white/65 group-hover:text-white bg-white/6'
                              }`}
                            >
                              {chapter.code}
                            </span>

                            {/* Title & Subtitle */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="font-serif italic text-[14.5px] font-medium truncate leading-tight">
                                  {chapter.title}
                                </span>
                                <span className="text-[8.5px] font-mono text-white/40 uppercase shrink-0">
                                  {chapter.phase}
                                </span>
                              </div>
                              <p className="text-[11px] text-white/55 truncate font-sans">
                                {chapter.subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>

              {/* Bottom Linen Seam Hint */}
              <div className="py-2 px-3 bg-black/30 border-t border-white/10 flex items-center justify-center gap-1.5">
                <MimiWordmark height={10} variant="white" title={null} className="opacity-50" />
                <span className="font-mono text-[8.5px] uppercase tracking-widest text-white/45">
                  Sovereign Folio
                </span>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>
    </>
  );
};

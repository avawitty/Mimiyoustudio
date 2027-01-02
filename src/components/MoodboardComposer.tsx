import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Maximize2,
  Minus,
  Palette,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  StickyNote,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ClinicalAuditReport,
  PocketItem,
  RefractionAnalyticalLens,
} from '../types';
import type { ViewMode } from './NavigationMenu';
import { QuickActionToolbar } from './QuickActionToolbar';
import {
  boardToPocketItems,
  buildArtifactCandidates,
  createMoodboardItemId,
  createStarterMoodboard,
  deleteMoodboard,
  duplicateMoodboard,
  exportMoodboardAsJson,
  exportMoodboardAsPng,
  fetchCompleteMoodboards,
  fetchSharedMoodboardByToken,
  getLocalMoodboards,
  importMoodboardFromJsonFile,
  isValidMoodboardShareToken,
  publishMoodboardShareLink,
  revokeMoodboardShareLink,
  saveMoodboard,
  type MoodboardArtifactCandidate,
  type MoodboardBackground,
  type MoodboardItem,
  type MoodboardRecord,
} from '../services/moodboardStore';
import {
  getLocalPocket,
  getLocalScryFindings,
  getLocalSpecimens,
  getLocalWardrobeItems,
  getLocalZines,
} from '../services/localArchive';
import {
  fetchCompletePocket,
  saveCompletePocketItem,
} from '../services/workspaceRecords';
import { isCloudUser, uploadMediaToStorage } from '../services/firebase';
import { generateClinicalAudit } from '../services/geminiService';
import { normalizeUploadedImageFile } from '../utils/imageNormalization';

interface MoodboardComposerProps {
  uid: string;
  authorHandle?: string;
  sharedToken?: string | null;
  onClearSharedToken?: () => void;
  onNavigateView?: (view: ViewMode) => void;
  onNotify?: (message: string) => void;
}

type DrawerTab = 'pocket' | 'artifacts' | 'add' | 'refraction';
type ArtifactFilter = 'all' | 'wardrobe' | 'specimen' | 'scry' | 'zine';

const NOTE_TONES: Array<{
  id: NonNullable<MoodboardItem['noteTone']>;
  label: string;
  className: string;
}> = [
  { id: 'ivory', label: 'Ivory', className: 'bg-[#FAF7F2] text-[#1D1B19] border-[#DFD8CC]' },
  { id: 'blush', label: 'Blush', className: 'bg-[#F4E5E2] text-[#2C1B1A] border-[#DDC3BE]' },
  { id: 'sage', label: 'Sage', className: 'bg-[#E4EBE4] text-[#1F2B21] border-[#C6D2C6]' },
  { id: 'butter', label: 'Butter', className: 'bg-[#F7F0D6] text-[#2E2714] border-[#E3D7AE]' },
  { id: 'ink', label: 'Ink', className: 'bg-[#161414] text-[#F4F0E8] border-[#2E2A2A]' },
];

const ARCHIVAL_SWATCHES = [
  { label: 'Warm Paper', hex: '#EDE6DA' },
  { label: 'Oxblood Ink', hex: '#5E2329' },
  { label: 'Moss Slate', hex: '#4B5A4D' },
  { label: 'Porcelain Mist', hex: '#DDE3E6' },
  { label: 'Burnt Ochre', hex: '#A66F38' },
  { label: 'Obsidian', hex: '#141314' },
];

const REFRACTION_LENSES: Array<{
  id: RefractionAnalyticalLens;
  label: string;
  desc: string;
}> = [
  {
    id: 'comprehensive',
    label: 'Comprehensive',
    desc: 'Balanced material, chromatic, and semiotic reading',
  },
  {
    id: 'material_chromatic',
    label: 'Material & Color',
    desc: 'Focus on surface textures, lighting, and palette harmony',
  },
  {
    id: 'semiotic_tension',
    label: 'Semiotic Tension',
    desc: 'Cultural archetypes, contrast, and curatorial intent',
  },
  {
    id: 'drift_gap',
    label: 'Drift & Gaps',
    desc: 'Spot missing counterpoints or compositional risks',
  },
];

function getNoteToneClasses(tone: MoodboardItem['noteTone']): string {
  return NOTE_TONES.find((t) => t.id === tone)?.className || NOTE_TONES[0].className;
}

function backgroundStyle(bg: MoodboardBackground): React.CSSProperties {
  if (bg === 'obsidian') {
    return {
      backgroundColor: '#111011',
      backgroundImage:
        'radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)',
      backgroundSize: '26px 26px',
    };
  }
  if (bg === 'dots') {
    return {
      backgroundColor: '#F3F0EA',
      backgroundImage:
        'radial-gradient(rgba(20,18,16,0.16) 1px, transparent 1px)',
      backgroundSize: '26px 26px',
    };
  }
  if (bg === 'grid') {
    return {
      backgroundColor: '#F4F1EC',
      backgroundImage:
        'linear-gradient(to right, rgba(20,18,16,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,18,16,0.06) 1px, transparent 1px)',
      backgroundSize: '40px 40px',
    };
  }
  return {
    backgroundColor: '#F6F2EB',
  };
}

export const MoodboardComposer: React.FC<MoodboardComposerProps> = ({
  uid,
  authorHandle = 'curator',
  sharedToken,
  onClearSharedToken,
  onNavigateView,
  onNotify,
}) => {
  const isSharedMode = Boolean(sharedToken && isValidMoodboardShareToken(sharedToken));

  const [boards, setBoards] = useState<MoodboardRecord[]>(() => {
    const local = getLocalMoodboards(uid);
    return local.length > 0 ? local : [createStarterMoodboard(uid)];
  });
  const [activeBoardId, setActiveBoardId] = useState<string>(() => {
    const local = getLocalMoodboards(uid);
    return local[0]?.id || '';
  });
  const [sharedBoard, setSharedBoard] = useState<MoodboardRecord | null>(null);
  const [sharedLoading, setSharedLoading] = useState(isSharedMode);
  const [sharedError, setSharedError] = useState<string | null>(null);

  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(!isSharedMode);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('pocket');
  const [searchQuery, setSearchQuery] = useState('');
  const [artifactFilter, setArtifactFilter] = useState<ArtifactFilter>('all');

  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);

  // Add tab local controls
  const [swatchHex, setSwatchHex] = useState('#5E2329');
  const [swatchLabel, setSwatchLabel] = useState('Oxblood Ink');

  // Refraction report controls
  const [refractionLens, setRefractionLens] =
    useState<RefractionAnalyticalLens>('comprehensive');
  const [refractionFocus, setRefractionFocus] = useState('');
  const [isRunningRefraction, setIsRunningRefraction] = useState(false);
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [savedReportIds, setSavedReportIds] = useState<Record<string, boolean>>({});

  // Resource catalogs
  const [pocketItems, setPocketItems] = useState<PocketItem[]>(() => getLocalPocket(uid));
  const [artifactTick, setArtifactTick] = useState(0);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const panStateRef = useRef<{
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const dragItemRef = useRef<{
    itemId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    zoom: number;
  } | null>(null);
  const resizeItemRef = useRef<{
    itemId: string;
    startClientX: number;
    startClientY: number;
    origW: number;
    origH: number;
    zoom: number;
  } | null>(null);

  const notify = useCallback(
    (msg: string) => {
      if (onNotify) onNotify(msg);
    },
    [onNotify]
  );

  // Load user's moodboards from local + cloud worktable
  useEffect(() => {
    let alive = true;
    const local = getLocalMoodboards(uid);
    if (local.length > 0) {
      setBoards(local);
      setActiveBoardId((prev) =>
        local.some((b) => b.id === prev) ? prev : local[0].id
      );
    } else {
      const starter = createStarterMoodboard(uid);
      setBoards([starter]);
      setActiveBoardId(starter.id);
    }

    fetchCompleteMoodboards(uid).then((remote) => {
      if (!alive) return;
      if (remote.length > 0) {
        setBoards(remote);
        setActiveBoardId((prev) =>
          remote.some((b) => b.id === prev) ? prev : remote[0].id
        );
      }
    });

    fetchCompletePocket(uid)
      .then((items) => {
        if (alive) setPocketItems(items);
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, [uid]);

  // Load shared read-only board when URL carries ?share=shr_...
  useEffect(() => {
    if (!isSharedMode || !sharedToken) {
      setSharedBoard(null);
      setSharedLoading(false);
      setSharedError(null);
      return;
    }
    let alive = true;
    setSharedLoading(true);
    setSharedError(null);
    setDrawerOpen(false);
    fetchSharedMoodboardByToken(sharedToken)
      .then((board) => {
        if (!alive) return;
        if (!board) {
          setSharedError('This shared moodboard link is unavailable or has been revoked.');
          setSharedBoard(null);
        } else {
          setSharedBoard(board);
          setActiveReportId(board.refractionReports[0]?.id || null);
        }
      })
      .catch(() => {
        if (!alive) return;
        setSharedError('Could not load this shared moodboard right now.');
      })
      .finally(() => {
        if (alive) setSharedLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [isSharedMode, sharedToken]);

  const activeBoard = useMemo<MoodboardRecord | null>(() => {
    if (isSharedMode) return sharedBoard;
    return boards.find((b) => b.id === activeBoardId) || boards[0] || null;
  }, [isSharedMode, sharedBoard, boards, activeBoardId]);

  const isDarkCanvas = activeBoard?.background === 'obsidian';
  const canEdit = !isSharedMode && Boolean(activeBoard);

  // Sync activeReportId when switching boards
  useEffect(() => {
    if (!activeBoard) {
      setActiveReportId(null);
      return;
    }
    setActiveReportId((prev) =>
      prev && activeBoard.refractionReports.some((r) => r.id === prev)
        ? prev
        : activeBoard.refractionReports[0]?.id || null
    );
  }, [activeBoard?.id, activeBoard?.refractionReports]);

  // Debounced durable persistence — NEVER writes on every pointer move
  const scheduleSave = useCallback(
    (updated: MoodboardRecord, immediate = false) => {
      if (isSharedMode) return;
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const run = () => {
        setSaveState('saving');
        saveMoodboard(uid, updated)
          .then(() => {
            setSaveState('saved');
            window.setTimeout(() => {
              setSaveState((prev) => (prev === 'saved' ? 'idle' : prev));
            }, 1800);
          })
          .catch(() => {
            setSaveState('idle');
          });
      };
      if (immediate) {
        run();
      } else {
        saveTimerRef.current = window.setTimeout(run, 1300);
      }
    },
    [isSharedMode, uid]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const updateActiveBoard = useCallback(
    (
      updater: (board: MoodboardRecord) => MoodboardRecord,
      options?: { persist?: boolean; immediate?: boolean }
    ) => {
      if (isSharedMode) {
        setSharedBoard((prev) => (prev ? updater(prev) : prev));
        return;
      }
      let nextBoard: MoodboardRecord | null = null;
      setBoards((prev) =>
        prev.map((b) => {
          if (b.id !== (activeBoardId || prev[0]?.id)) return b;
          const updated = { ...updater(b), updatedAt: Date.now() };
          nextBoard = updated;
          return updated;
        })
      );
      if (options?.persist !== false && nextBoard) {
        scheduleSave(nextBoard, Boolean(options?.immediate));
      }
    },
    [isSharedMode, activeBoardId, scheduleSave]
  );

  // Artifact candidates from Pocket, Wardrobe, Specimens, Scry, Zines
  const artifactCandidates = useMemo<MoodboardArtifactCandidate[]>(() => {
    void artifactTick;
    return buildArtifactCandidates({
      pocketItems,
      wardrobeItems: getLocalWardrobeItems(uid),
      specimens: getLocalSpecimens(uid),
      scryFindings: getLocalScryFindings(uid),
      zines: getLocalZines(uid),
    });
  }, [uid, pocketItems, artifactTick]);

  const filteredPocketCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return artifactCandidates
      .filter((c) => c.sourceType === 'pocket')
      .filter((c) =>
        q
          ? c.title.toLowerCase().includes(q) ||
            c.subtitle.toLowerCase().includes(q) ||
            (c.body || '').toLowerCase().includes(q)
          : true
      );
  }, [artifactCandidates, searchQuery]);

  const filteredArtifactCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return artifactCandidates
      .filter((c) => c.sourceType !== 'pocket')
      .filter((c) => (artifactFilter === 'all' ? true : c.sourceType === artifactFilter))
      .filter((c) =>
        q
          ? c.title.toLowerCase().includes(q) ||
            c.subtitle.toLowerCase().includes(q) ||
            (c.accessionCode || '').toLowerCase().includes(q) ||
            (c.body || '').toLowerCase().includes(q)
          : true
      );
  }, [artifactCandidates, artifactFilter, searchQuery]);

  // Convert screen point into infinite canvas world coordinates
  const screenToWorld = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const vp = activeBoard?.viewport || { x: 0, y: 0, zoom: 1 };
      if (!rect) return { x: 180, y: 140 };
      return {
        x: Math.round((clientX - rect.left - vp.x) / vp.zoom),
        y: Math.round((clientY - rect.top - vp.y) / vp.zoom),
      };
    },
    [activeBoard?.viewport]
  );

  const getViewportCenterWorld = useCallback(() => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const vp = activeBoard?.viewport || { x: 0, y: 0, zoom: 1 };
    const w = rect?.width || 900;
    const h = rect?.height || 620;
    const jitter = ((activeBoard?.items.length || 0) % 5) * 22;
    return {
      x: Math.round((w / 2 - vp.x) / vp.zoom - 130 + jitter),
      y: Math.round((h / 2 - vp.y) / vp.zoom - 120 + jitter),
    };
  }, [activeBoard?.viewport, activeBoard?.items.length]);

  const maxZIndex = useMemo(() => {
    if (!activeBoard?.items.length) return 1;
    return Math.max(...activeBoard.items.map((i) => i.zIndex || 1));
  }, [activeBoard?.items]);

  const addItem = useCallback(
    (partial: Omit<MoodboardItem, 'id' | 'zIndex' | 'createdAt'>) => {
      if (!canEdit) return;
      const newItem: MoodboardItem = {
        ...partial,
        id: createMoodboardItemId(),
        zIndex: maxZIndex + 1,
        createdAt: Date.now(),
      };
      updateActiveBoard((b) => ({ ...b, items: [...b.items, newItem] }));
      setSelectedId(newItem.id);
    },
    [canEdit, maxZIndex, updateActiveBoard]
  );

  const addCandidateAtPoint = useCallback(
    (candidate: MoodboardArtifactCandidate, point?: { x: number; y: number }) => {
      const pos = point || getViewportCenterWorld();
      const isPaletteOnly = !candidate.imageUrl && candidate.colors && candidate.colors.length > 0;
      addItem({
        kind: isPaletteOnly ? 'swatch' : candidate.imageUrl ? 'artifact' : 'note',
        x: pos.x,
        y: pos.y,
        width: isPaletteOnly ? 190 : candidate.imageUrl ? 260 : 250,
        height: isPaletteOnly ? 155 : candidate.imageUrl ? 305 : 195,
        title: candidate.title,
        body: candidate.body?.slice(0, 420),
        imageUrl: candidate.imageUrl,
        colorHex: isPaletteOnly ? candidate.colors?.[0] : undefined,
        noteTone: 'ivory',
        tags: candidate.tags,
        artifactRef: {
          sourceType: candidate.sourceType,
          sourceId: candidate.sourceId,
          sourceChamber: candidate.sourceChamber,
          accessionCode: candidate.accessionCode,
          label: candidate.title,
          subtitle: candidate.subtitle,
        },
      });
      notify(`Added "${candidate.title}" to board`);
    },
    [addItem, getViewportCenterWorld, notify]
  );

  const handleUploadFiles = useCallback(
    async (files: FileList | File[], dropPoint?: { x: number; y: number }) => {
      if (!canEdit) return;
      const imageFiles = Array.from(files).filter((f) =>
        f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(f.name)
      );
      if (imageFiles.length === 0) {
        notify('Please choose an image file (PNG, JPG, WebP, or HEIC).');
        return;
      }
      setIsUploading(true);
      try {
        const basePos = dropPoint || getViewportCenterWorld();
        for (let i = 0; i < imageFiles.length; i++) {
          const file = imageFiles[i];
          const normalized = await normalizeUploadedImageFile(file);
          let finalUrl = normalized.dataUrl;
          if (isCloudUser(uid)) {
            try {
              finalUrl = await uploadMediaToStorage(
                uid,
                'specimens',
                normalized.file,
                `moodboard_${Date.now()}_${i}.webp`,
                { scope: 'private' }
              );
            } catch {
              // Keep compact data URL locally if storage upload fails offline
            }
          }
          addItem({
            kind: 'image',
            x: basePos.x + i * 34,
            y: basePos.y + i * 28,
            width: 270,
            height: 310,
            title: file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Uploaded Image',
            imageUrl: finalUrl,
            artifactRef: {
              sourceType: 'upload',
              sourceId: `upload_${Date.now()}_${i}`,
              sourceChamber: 'archive',
              label: file.name.slice(0, 60),
            },
          });
        }
        notify(`Added ${imageFiles.length} image${imageFiles.length === 1 ? '' : 's'} to board`);
      } catch (err: any) {
        notify(err?.message || 'Could not process image upload.');
      } finally {
        setIsUploading(false);
      }
    },
    [canEdit, uid, getViewportCenterWorld, addItem, notify]
  );

  // Keyboard shortcuts: Space for pan, Delete/Backspace to remove selected, Escape to cancel connect/selection
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (e.code === 'Space' && !inInput) {
        setSpacePressed(true);
      }
      if (e.key === 'Escape') {
        setConnectFromId(null);
        setConnectMode(false);
        setSelectedId(null);
        setBoardMenuOpen(false);
        setExportMenuOpen(false);
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !inInput && canEdit && selectedId) {
        e.preventDefault();
        updateActiveBoard((b) => ({
          ...b,
          items: b.items.filter((i) => i.id !== selectedId),
          connections: b.connections.filter(
            (c) => c.fromId !== selectedId && c.toId !== selectedId
          ),
        }));
        setSelectedId(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [canEdit, selectedId, updateActiveBoard]);

  // Smooth pointer-centered wheel zoom
  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (!activeBoard) return;
      e.preventDefault();
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const vp = activeBoard.viewport;
      const delta = -e.deltaY * (e.ctrlKey ? 0.006 : 0.0014);
      const nextZoom = Math.max(0.25, Math.min(2.5, Number((vp.zoom * (1 + delta)).toFixed(3))));
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const wx = (mx - vp.x) / vp.zoom;
      const wy = (my - vp.y) / vp.zoom;
      const nextX = mx - wx * nextZoom;
      const nextY = my - wy * nextZoom;
      updateActiveBoard(
        (b) => ({ ...b, viewport: { x: nextX, y: nextY, zoom: nextZoom } }),
        { persist: false }
      );
    },
    [activeBoard, updateActiveBoard]
  );

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const isMiddle = e.button === 1;
    const isCanvasBackground = e.target === e.currentTarget || (e.target as HTMLElement)?.dataset?.canvasSurface === 'true';
    if (!isMiddle && !spacePressed && !isCanvasBackground) return;
    if (!activeBoard) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    panStateRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: activeBoard.viewport.x,
      origY: activeBoard.viewport.y,
    };
    if (isCanvasBackground && !connectMode) {
      setSelectedId(null);
    }
    setBoardMenuOpen(false);
    setExportMenuOpen(false);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (panStateRef.current) {
      const dx = e.clientX - panStateRef.current.startClientX;
      const dy = e.clientY - panStateRef.current.startClientY;
      const nextX = panStateRef.current.origX + dx;
      const nextY = panStateRef.current.origY + dy;
      updateActiveBoard(
        (b) => ({ ...b, viewport: { ...b.viewport, x: nextX, y: nextY } }),
        { persist: false }
      );
      return;
    }

    if (dragItemRef.current && canEdit) {
      const { itemId, startClientX, startClientY, origX, origY, zoom } = dragItemRef.current;
      const dx = (e.clientX - startClientX) / zoom;
      const dy = (e.clientY - startClientY) / zoom;
      updateActiveBoard(
        (b) => ({
          ...b,
          items: b.items.map((item) =>
            item.id === itemId
              ? { ...item, x: Math.round(origX + dx), y: Math.round(origY + dy) }
              : item
          ),
        }),
        { persist: false }
      );
      return;
    }

    if (resizeItemRef.current && canEdit) {
      const { itemId, startClientX, startClientY, origW, origH, zoom } = resizeItemRef.current;
      const dx = (e.clientX - startClientX) / zoom;
      const dy = (e.clientY - startClientY) / zoom;
      updateActiveBoard(
        (b) => ({
          ...b,
          items: b.items.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  width: Math.max(130, Math.min(1100, Math.round(origW + dx))),
                  height: Math.max(100, Math.min(1100, Math.round(origH + dy))),
                }
              : item
          ),
        }),
        { persist: false }
      );
    }
  };

  const handleCanvasPointerUp = () => {
    const didMutate = Boolean(dragItemRef.current || resizeItemRef.current);
    panStateRef.current = null;
    dragItemRef.current = null;
    resizeItemRef.current = null;
    if (didMutate && activeBoard && canEdit) {
      scheduleSave(activeBoard);
    }
  };

  const handleItemPointerDown = (e: React.PointerEvent, item: MoodboardItem) => {
    e.stopPropagation();
    if (spacePressed) return;
    if (connectMode && canEdit) {
      if (!connectFromId) {
        setConnectFromId(item.id);
        setSelectedId(item.id);
      } else if (connectFromId !== item.id) {
        const exists = activeBoard?.connections.some(
          (c) =>
            (c.fromId === connectFromId && c.toId === item.id) ||
            (c.fromId === item.id && c.toId === connectFromId)
        );
        if (!exists) {
          updateActiveBoard((b) => ({
            ...b,
            connections: [
              ...b.connections,
              {
                id: `mbc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                fromId: connectFromId,
                toId: item.id,
                style: 'solid',
              },
            ],
          }));
        }
        setConnectFromId(null);
      } else {
        setConnectFromId(null);
      }
      return;
    }

    setSelectedId(item.id);
    if (!canEdit || !activeBoard) return;
    const target = e.target as HTMLElement;
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'BUTTON' ||
      target.closest('button')
    ) {
      return;
    }
    canvasRef.current?.setPointerCapture(e.pointerId);
    dragItemRef.current = {
      itemId: item.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: item.x,
      origY: item.y,
      zoom: activeBoard.viewport.zoom,
    };
  };

  const handleResizePointerDown = (e: React.PointerEvent, item: MoodboardItem) => {
    e.stopPropagation();
    if (!canEdit || !activeBoard) return;
    canvasRef.current?.setPointerCapture(e.pointerId);
    resizeItemRef.current = {
      itemId: item.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origW: item.width,
      origH: item.height,
      zoom: activeBoard.viewport.zoom,
    };
  };

  const zoomBy = (factor: number) => {
    if (!activeBoard) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    const cx = (rect?.width || 900) / 2;
    const cy = (rect?.height || 620) / 2;
    const vp = activeBoard.viewport;
    const nextZoom = Math.max(0.25, Math.min(2.5, Number((vp.zoom * factor).toFixed(2))));
    const wx = (cx - vp.x) / vp.zoom;
    const wy = (cy - vp.y) / vp.zoom;
    updateActiveBoard(
      (b) => ({
        ...b,
        viewport: { x: cx - wx * nextZoom, y: cy - wy * nextZoom, zoom: nextZoom },
      }),
      { persist: false }
    );
  };

  const fitToContent = () => {
    if (!activeBoard || !canvasRef.current) return;
    if (activeBoard.items.length === 0) {
      updateActiveBoard((b) => ({ ...b, viewport: { x: 0, y: 0, zoom: 1 } }), {
        persist: false,
      });
      return;
    }
    const rect = canvasRef.current.getBoundingClientRect();
    const minX = Math.min(...activeBoard.items.map((i) => i.x));
    const minY = Math.min(...activeBoard.items.map((i) => i.y));
    const maxX = Math.max(...activeBoard.items.map((i) => i.x + i.width));
    const maxY = Math.max(...activeBoard.items.map((i) => i.y + i.height));
    const contentW = Math.max(200, maxX - minX);
    const contentH = Math.max(200, maxY - minY);
    const zoom = Math.max(
      0.3,
      Math.min(1.35, Math.min((rect.width - 140) / contentW, (rect.height - 140) / contentH))
    );
    const x = (rect.width - contentW * zoom) / 2 - minX * zoom;
    const y = (rect.height - contentH * zoom) / 2 - minY * zoom;
    updateActiveBoard((b) => ({ ...b, viewport: { x, y, zoom } }), { persist: false });
  };

  const handleCreateBoard = async () => {
    const fresh = createStarterMoodboard(uid, `Moodboard ${boards.length + 1}`);
    setBoards((prev) => [fresh, ...prev]);
    setActiveBoardId(fresh.id);
    setSelectedId(null);
    setBoardMenuOpen(false);
    await saveMoodboard(uid, fresh);
    notify('Created new moodboard');
  };

  const handleDuplicateBoard = async () => {
    if (!activeBoard) return;
    const copy = duplicateMoodboard(uid, activeBoard);
    setBoards((prev) => [copy, ...prev]);
    setActiveBoardId(copy.id);
    setSelectedId(null);
    setBoardMenuOpen(false);
    await saveMoodboard(uid, copy);
    if (isSharedMode && onClearSharedToken) {
      onClearSharedToken();
    }
    notify('Remixed board to your collection');
  };

  const handleDeleteBoard = async (boardId: string) => {
    if (boards.length <= 1) {
      const replacement = createStarterMoodboard(uid);
      await deleteMoodboard(uid, boardId);
      await saveMoodboard(uid, replacement);
      setBoards([replacement]);
      setActiveBoardId(replacement.id);
      setBoardMenuOpen(false);
      return;
    }
    const next = await deleteMoodboard(uid, boardId);
    setBoards(next);
    if (activeBoardId === boardId && next[0]) setActiveBoardId(next[0].id);
    setBoardMenuOpen(false);
    notify('Deleted moodboard');
  };

  const handleRunRefraction = async () => {
    if (!activeBoard) return;
    setIsRunningRefraction(true);
    setDrawerOpen(true);
    setDrawerTab('refraction');
    try {
      const pocketMapped = boardToPocketItems(activeBoard, uid);
      const report = await generateClinicalAudit(
        pocketMapped,
        { type: 'selected', itemIds: pocketMapped.map((i) => i.id), folderName: activeBoard.title },
        {
          analyticalLens: refractionLens,
          curatorFocusPrompt: refractionFocus.trim() || undefined,
        }
      );
      setActiveReportId(report.id);
      if (canEdit) {
        updateActiveBoard(
          (b) => ({
            ...b,
            refractionReports: [report, ...b.refractionReports].slice(0, 12),
          }),
          { immediate: true }
        );
      } else {
        setSharedBoard((prev) =>
          prev
            ? { ...prev, refractionReports: [report, ...prev.refractionReports].slice(0, 12) }
            : prev
        );
      }
      notify(`Refraction report ready: ${report.diagnosisTitle}`);
    } catch (err: any) {
      notify(err?.message || 'Could not run refraction report.');
    } finally {
      setIsRunningRefraction(false);
    }
  };

  const handlePinReportToBoard = (report: ClinicalAuditReport) => {
    if (!canEdit) return;
    const pos = getViewportCenterWorld();
    addItem({
      kind: 'refraction_card',
      x: pos.x,
      y: pos.y,
      width: 320,
      height: 250,
      title: report.diagnosisTitle,
      reportId: report.id,
      reportSnapshot: {
        diagnosisTitle: report.diagnosisTitle,
        summaryQuote: report.summaryQuote,
        resonanceScore: report.resonanceScore,
        stabilityPercent: report.stabilityPercent,
        chromaticMandate: report.chromaticMandate,
        materialProvenance: report.materialProvenance,
        semioticDensity: report.semioticDensity,
        analyticalLens: report.analyticalLens,
        analyzedAt: report.analyzedAt,
      },
    });
    notify('Pinned refraction report card to canvas');
  };

  const handleSaveReportToPocket = async (report: ClinicalAuditReport) => {
    if (savedReportIds[report.id]) return;
    try {
      await saveCompletePocketItem(uid, {
        id: `pocket_refract_${report.id}`,
        userId: uid,
        type: 'refraction_report',
        savedAt: Date.now(),
        source: 'moodboard',
        content: {
          plateHeadline: report.diagnosisTitle,
          textExcerpt: report.summaryQuote,
          savedReport: report,
          sourceChamber: 'moodboard',
          tags: ['moodboard', 'refraction'],
        },
      });
      setSavedReportIds((prev) => ({ ...prev, [report.id]: true }));
      notify('Saved refraction report to The Pocket');
    } catch {
      notify('Could not save report to The Pocket.');
    }
  };

  const handleExportPng = async () => {
    if (!activeBoard) return;
    setExportMenuOpen(false);
    setIsExportingPng(true);
    try {
      await exportMoodboardAsPng(activeBoard);
      notify('Exported moodboard PNG');
    } catch (err: any) {
      notify(err?.message || 'Could not export PNG.');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleExportJson = () => {
    if (!activeBoard) return;
    setExportMenuOpen(false);
    exportMoodboardAsJson(activeBoard);
    notify('Exported moodboard JSON');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setExportMenuOpen(false);
    try {
      const imported = await importMoodboardFromJsonFile(file, uid);
      setBoards((prev) => [imported, ...prev]);
      setActiveBoardId(imported.id);
      setSelectedId(null);
      notify(`Imported "${imported.title}"`);
    } catch (err: any) {
      notify(err?.message || 'Invalid moodboard JSON file.');
    }
  };

  const handlePublishShare = async () => {
    if (!activeBoard || !canEdit) return;
    setIsPublishing(true);
    try {
      const res = await publishMoodboardShareLink(activeBoard, uid, authorHandle);
      setBoards((prev) => prev.map((b) => (b.id === res.board.id ? res.board : b)));
      notify('Published shareable moodboard link');
    } catch (err: any) {
      notify(err?.message || 'Could not publish share link.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleRevokeShare = async () => {
    if (!activeBoard || !canEdit) return;
    setIsPublishing(true);
    try {
      const updated = await revokeMoodboardShareLink(activeBoard, uid);
      setBoards((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      notify('Revoked shareable link');
    } catch (err: any) {
      notify(err?.message || 'Could not revoke share link.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCopyShareUrl = async () => {
    if (!activeBoard?.shareUrl) return;
    try {
      await navigator.clipboard.writeText(activeBoard.shareUrl);
      setCopiedLink(true);
      notify('Copied share link');
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      notify('Copy failed — select the link manually.');
    }
  };

  const selectedItem = useMemo(
    () => activeBoard?.items.find((i) => i.id === selectedId) || null,
    [activeBoard?.items, selectedId]
  );

  const activeReport = useMemo<ClinicalAuditReport | null>(() => {
    if (!activeBoard?.refractionReports.length) return null;
    return (
      activeBoard.refractionReports.find((r) => r.id === activeReportId) ||
      activeBoard.refractionReports[0]
    );
  }, [activeBoard?.refractionReports, activeReportId]);

  const sortedItems = useMemo(
    () => [...(activeBoard?.items || [])].sort((a, b) => a.zIndex - b.zIndex),
    [activeBoard?.items]
  );

  const itemById = useMemo(
    () => new Map(sortedItems.map((i) => [i.id, i])),
    [sortedItems]
  );

  // Loading / Error views for shared board links
  if (isSharedMode && sharedLoading) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center bg-[#F3F0EA] text-[#181615] px-6">
        <Loader2 className="animate-spin mb-3 opacity-60" size={24} />
        <p className="font-serif text-lg">Opening shared moodboard…</p>
      </div>
    );
  }

  if (isSharedMode && (sharedError || !sharedBoard)) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center bg-[#F3F0EA] text-[#181615] px-6 text-center">
        <h2 className="font-serif text-2xl mb-2">Link Unavailable</h2>
        <p className="text-sm text-[#181615]/65 max-w-md mb-6">
          {sharedError || 'This shared moodboard could not be found.'}
        </p>
        <button
          onClick={() => onClearSharedToken?.()}
          className="px-4 py-2 text-xs uppercase tracking-[0.16em] font-mono bg-[#181615] text-[#F6F2EB] cursor-pointer"
        >
          Open My Boards
        </button>
      </div>
    );
  }

  if (!activeBoard) return null;

  return (
    <div className="w-full h-[calc(100dvh-64px)] flex flex-col bg-[#F3F0EA] text-[#181615] overflow-hidden select-none">
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleImportJson}
      />

      {/* Calm Single-Line Top Toolbar */}
      <header className="h-14 shrink-0 px-3 sm:px-4 bg-[#FAF7F2]/95 border-b border-black/10 backdrop-blur flex items-center justify-between gap-2 z-30">
        {/* Left: Board Switcher + Title */}
        <div className="flex items-center gap-2 min-w-0">
          {isSharedMode ? (
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] bg-[#181615] text-[#F6F2EB]">
                Shared
              </span>
              <span className="font-serif text-base truncate">{activeBoard.title}</span>
              <span className="hidden sm:inline text-xs text-black/50 font-mono truncate">
                @{activeBoard.shareAuthorHandle || 'curator'}
              </span>
            </div>
          ) : (
            <div className="relative flex items-center gap-1.5 min-w-0">
              <button
                onClick={() => {
                  setBoardMenuOpen((v) => !v);
                  setExportMenuOpen(false);
                }}
                className="flex items-center gap-1 px-2 py-1.5 text-[11px] font-mono uppercase tracking-[0.12em] border border-black/12 bg-white hover:bg-black/5 cursor-pointer shrink-0"
                title="Switch moodboard"
              >
                <Layers size={13} />
                <span className="hidden md:inline">Boards</span>
                <ChevronDown size={12} />
              </button>

              <input
                value={activeBoard.title}
                onChange={(e) =>
                  updateActiveBoard((b) => ({ ...b, title: e.target.value }))
                }
                aria-label="Moodboard title"
                className="font-serif text-base bg-transparent border border-transparent hover:border-black/10 focus:border-black/30 focus:bg-white px-2 py-1 outline-none min-w-[110px] max-w-[230px] truncate select-text"
              />

              {saveState !== 'idle' && (
                <span className="hidden lg:inline text-[10px] font-mono uppercase tracking-[0.14em] text-black/45">
                  {saveState === 'saving' ? 'Saving…' : 'Saved'}
                </span>
              )}

              {boardMenuOpen && (
                <div className="absolute left-0 top-11 w-72 bg-[#FAF7F2] border border-black/15 shadow-xl z-50 p-1.5">
                  <button
                    onClick={handleCreateBoard}
                    className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-mono uppercase tracking-[0.12em] bg-[#181615] text-[#F6F2EB] hover:opacity-90 cursor-pointer mb-1.5"
                  >
                    <Plus size={13} /> New Moodboard
                  </button>
                  <div className="max-h-60 overflow-y-auto divide-y divide-black/5">
                    {boards.map((b) => (
                      <div
                        key={b.id}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 text-left cursor-pointer hover:bg-black/5 ${
                          b.id === activeBoard.id ? 'bg-black/[0.06]' : ''
                        }`}
                      >
                        <button
                          onClick={() => {
                            setActiveBoardId(b.id);
                            setSelectedId(null);
                            setBoardMenuOpen(false);
                          }}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="font-serif text-sm truncate">{b.title}</div>
                          <div className="text-[10px] font-mono text-black/50">
                            {b.items.length} items
                            {b.shareToken ? ' · Shared' : ''}
                          </div>
                        </button>
                        <button
                          onClick={() => handleDeleteBoard(b.id)}
                          title="Delete board"
                          className="p-1 text-black/40 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-black/10 mt-1.5 pt-1.5 flex gap-1">
                    <button
                      onClick={handleDuplicateBoard}
                      className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-[10px] font-mono uppercase tracking-[0.12em] border border-black/10 hover:bg-black/5 cursor-pointer"
                    >
                      <Copy size={11} /> Duplicate
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center: Subtle Canvas Surface Selector */}
        {canEdit && (
          <div className="hidden xl:flex items-center gap-1 border border-black/10 bg-white/70 p-0.5">
            {(['dots', 'grid', 'paper', 'obsidian'] as MoodboardBackground[]).map((bg) => (
              <button
                key={bg}
                onClick={() => updateActiveBoard((b) => ({ ...b, background: bg }))}
                className={`px-2 py-1 text-[10px] font-mono uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                  activeBoard.background === bg
                    ? 'bg-[#181615] text-[#F6F2EB]'
                    : 'text-black/55 hover:text-black'
                }`}
              >
                {bg}
              </button>
            ))}
          </div>
        )}

        {/* Right: Focused Primary Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {canEdit && (
            <>
              <button
                onClick={() => {
                  setConnectMode((v) => !v);
                  setConnectFromId(null);
                }}
                title="Connect cards with visual threads"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono uppercase tracking-[0.12em] border cursor-pointer ${
                  connectMode
                    ? 'bg-[#5E2329] text-white border-[#5E2329]'
                    : 'bg-white border-black/12 hover:bg-black/5'
                }`}
              >
                <Link2 size={13} />
                <span className="hidden md:inline">{connectMode ? 'Linking…' : 'Link'}</span>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                title="Upload image to canvas"
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono uppercase tracking-[0.12em] border border-black/12 bg-white hover:bg-black/5 cursor-pointer disabled:opacity-50"
              >
                {isUploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                <span className="hidden md:inline">Upload</span>
              </button>
            </>
          )}

          {isSharedMode && (
            <button
              onClick={handleDuplicateBoard}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono uppercase tracking-[0.12em] bg-[#181615] text-[#F6F2EB] hover:opacity-90 cursor-pointer"
            >
              <Copy size={13} />
              <span>Remix</span>
            </button>
          )}

          <button
            onClick={() => {
              setDrawerTab('refraction');
              setDrawerOpen(true);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono uppercase tracking-[0.12em] border border-black/15 bg-white hover:bg-black/5 cursor-pointer"
          >
            <Sparkles size={13} />
            <span className="hidden sm:inline">Refract</span>
          </button>

          {/* Export dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setExportMenuOpen((v) => !v);
                setBoardMenuOpen(false);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-mono uppercase tracking-[0.12em] border border-black/12 bg-white hover:bg-black/5 cursor-pointer"
              title="Export or import board"
            >
              <Download size={13} />
              <span className="hidden lg:inline">Export</span>
            </button>
            {exportMenuOpen && (
              <div className="absolute right-0 top-10 w-48 bg-[#FAF7F2] border border-black/15 shadow-xl z-50 p-1">
                <button
                  onClick={handleExportPng}
                  disabled={isExportingPng}
                  className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-mono hover:bg-black/5 text-left cursor-pointer"
                >
                  {isExportingPng ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
                  Export PNG
                </button>
                <button
                  onClick={handleExportJson}
                  className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-mono hover:bg-black/5 text-left cursor-pointer"
                >
                  <FileJson size={13} /> Export JSON
                </button>
                {canEdit && (
                  <button
                    onClick={() => jsonInputRef.current?.click()}
                    className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-mono hover:bg-black/5 text-left cursor-pointer border-t border-black/10 mt-1 pt-2"
                  >
                    <Upload size={13} /> Import JSON
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            onClick={() => setShareModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.12em] bg-[#181615] text-[#F6F2EB] hover:opacity-90 cursor-pointer"
          >
            <Share2 size={13} />
            <span className="hidden sm:inline">Share</span>
          </button>

          <button
            onClick={() => setDrawerOpen((v) => !v)}
            title={drawerOpen ? 'Hide side drawer' : 'Open Pocket & Artifacts drawer'}
            className={`px-2 py-1.5 text-[11px] font-mono uppercase tracking-[0.12em] border cursor-pointer ${
              drawerOpen
                ? 'bg-[#181615] text-[#F6F2EB] border-[#181615]'
                : 'bg-white border-black/12 hover:bg-black/5'
            }`}
          >
            {drawerOpen ? <X size={14} /> : <Plus size={14} />}
          </button>
        </div>
      </header>

      {/* Main Workspace: Infinite Canvas + Optional Right Drawer */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Infinite Whiteboard Canvas */}
        <div
          ref={canvasRef}
          data-canvas-surface="true"
          style={backgroundStyle(activeBoard.background)}
          onWheel={handleWheel}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          onDragOver={(e) => {
            if (!canEdit) return;
            e.preventDefault();
            if (e.dataTransfer.types.includes('Files')) setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={(e) => {
            if (!canEdit) return;
            e.preventDefault();
            setIsDraggingFile(false);
            const dropPoint = screenToWorld(e.clientX, e.clientY);
            const candidateRaw = e.dataTransfer.getData('application/x-mimi-artifact');
            if (candidateRaw) {
              try {
                const candidate = JSON.parse(candidateRaw) as MoodboardArtifactCandidate;
                addCandidateAtPoint(candidate, dropPoint);
                return;
              } catch {}
            }
            if (e.dataTransfer.files?.length) {
              handleUploadFiles(e.dataTransfer.files, dropPoint);
            }
          }}
          className={`flex-1 relative overflow-hidden ${
            spacePressed ? 'cursor-grab active:cursor-grabbing' : connectMode ? 'cursor-crosshair' : 'cursor-default'
          }`}
        >
          {/* File drop highlight */}
          {isDraggingFile && (
            <div className="absolute inset-4 border-2 border-dashed border-[#5E2329] bg-[#5E2329]/5 flex items-center justify-center z-40 pointer-events-none">
              <span className="px-4 py-2 bg-[#FAF7F2] border border-[#5E2329]/30 font-mono text-xs uppercase tracking-[0.16em] text-[#5E2329]">
                Drop image onto canvas
              </span>
            </div>
          )}

          {/* World Transform Layer */}
          <div
            data-canvas-surface="true"
            style={{
              transform: `translate(${activeBoard.viewport.x}px, ${activeBoard.viewport.y}px) scale(${activeBoard.viewport.zoom})`,
              transformOrigin: '0 0',
              width: 1,
              height: 1,
              position: 'absolute',
              left: 0,
              top: 0,
            }}
          >
            {/* SVG Connections */}
            <svg
              width={1}
              height={1}
              style={{ overflow: 'visible', position: 'absolute', left: 0, top: 0 }}
              className="pointer-events-none"
            >
              {activeBoard.connections.map((conn) => {
                const a = itemById.get(conn.fromId);
                const b = itemById.get(conn.toId);
                if (!a || !b) return null;
                const x1 = a.x + a.width / 2;
                const y1 = a.y + a.height / 2;
                const x2 = b.x + b.width / 2;
                const y2 = b.y + b.height / 2;
                const mx = (x1 + x2) / 2;
                const d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
                return (
                  <g key={conn.id} className={canEdit ? 'pointer-events-auto cursor-pointer' : ''}>
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      onClick={() => {
                        if (!canEdit) return;
                        updateActiveBoard((prev) => ({
                          ...prev,
                          connections: prev.connections.filter((c) => c.id !== conn.id),
                        }));
                        notify('Removed thread');
                      }}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={isDarkCanvas ? 'rgba(245,241,233,0.42)' : 'rgba(24,22,21,0.36)'}
                      strokeWidth={1.6}
                      strokeDasharray={conn.style === 'dashed' ? '6 5' : undefined}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Cards */}
            {sortedItems.map((item) => {
              const isSelected = selectedId === item.id;
              const isLinkSource = connectFromId === item.id;

              return (
                <div
                  key={item.id}
                  data-board-item="true"
                  onPointerDown={(e) => handleItemPointerDown(e, item)}
                  style={{
                    position: 'absolute',
                    left: item.x,
                    top: item.y,
                    width: item.width,
                    height: item.height,
                    zIndex: item.zIndex,
                    transform: item.rotation ? `rotate(${item.rotation}deg)` : undefined,
                  }}
                  className={`group shadow-sm transition-shadow ${
                    isSelected
                      ? 'ring-2 ring-[#5E2329] shadow-lg'
                      : isLinkSource
                      ? 'ring-2 ring-amber-600 shadow-lg'
                      : 'hover:shadow-md'
                  }`}
                >
                  {/* Floating micro-actions on selected card */}
                  {isSelected && canEdit && (
                    <div
                      className="absolute -top-9 left-0 flex items-center gap-0.5 bg-[#181615] text-[#F6F2EB] px-1 py-0.5 shadow-lg whitespace-nowrap z-50"
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      <button
                        title="Bring forward"
                        onClick={() =>
                          updateActiveBoard((b) => ({
                            ...b,
                            items: b.items.map((i) =>
                              i.id === item.id ? { ...i, zIndex: maxZIndex + 1 } : i
                            ),
                          }))
                        }
                        className="p-1 hover:bg-white/15 cursor-pointer"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        title="Send back"
                        onClick={() =>
                          updateActiveBoard((b) => ({
                            ...b,
                            items: b.items.map((i) =>
                              i.id === item.id ? { ...i, zIndex: Math.max(1, i.zIndex - 2) } : i
                            ),
                          }))
                        }
                        className="p-1 hover:bg-white/15 cursor-pointer"
                      >
                        <ArrowDown size={12} />
                      </button>
                      <button
                        title="Start link from this card"
                        onClick={() => {
                          setConnectMode(true);
                          setConnectFromId(item.id);
                        }}
                        className="p-1 hover:bg-white/15 cursor-pointer"
                      >
                        <Link2 size={12} />
                      </button>
                      {item.kind === 'note' && (
                        <button
                          title="Cycle note paper tone"
                          onClick={() => {
                            const idx = NOTE_TONES.findIndex((t) => t.id === item.noteTone);
                            const nextTone = NOTE_TONES[(idx + 1) % NOTE_TONES.length].id;
                            updateActiveBoard((b) => ({
                              ...b,
                              items: b.items.map((i) =>
                                i.id === item.id ? { ...i, noteTone: nextTone } : i
                              ),
                            }));
                          }}
                          className="p-1 hover:bg-white/15 cursor-pointer"
                        >
                          <Palette size={12} />
                        </button>
                      )}
                      {item.artifactRef &&
                        item.artifactRef.sourceType !== 'upload' &&
                        onNavigateView && (
                          <button
                            title={`Open in ${item.artifactRef.sourceChamber}`}
                            onClick={() => onNavigateView(item.artifactRef!.sourceChamber)}
                            className="p-1 hover:bg-white/15 cursor-pointer"
                          >
                            <ExternalLink size={12} />
                          </button>
                        )}
                      <button
                        title="Duplicate card"
                        onClick={() =>
                          addItem({
                            ...item,
                            x: item.x + 28,
                            y: item.y + 28,
                          })
                        }
                        className="p-1 hover:bg-white/15 cursor-pointer"
                      >
                        <Copy size={12} />
                      </button>
                      <button
                        title="Delete card"
                        onClick={() => {
                          updateActiveBoard((b) => ({
                            ...b,
                            items: b.items.filter((i) => i.id !== item.id),
                            connections: b.connections.filter(
                              (c) => c.fromId !== item.id && c.toId !== item.id
                            ),
                          }));
                          setSelectedId(null);
                        }}
                        className="p-1 hover:bg-red-700/80 cursor-pointer"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  )}

                  {/* Card Body by Kind */}
                  {item.kind === 'swatch' ? (
                    <div className="w-full h-full bg-white border border-black/12 p-2 flex flex-col">
                      <div
                        className="flex-1 w-full border border-black/5"
                        style={{ backgroundColor: item.colorHex || '#C8B8A6' }}
                      />
                      <div className="pt-2 flex items-center justify-between gap-1">
                        {canEdit ? (
                          <input
                            value={item.title}
                            onChange={(e) =>
                              updateActiveBoard((b) => ({
                                ...b,
                                items: b.items.map((i) =>
                                  i.id === item.id ? { ...i, title: e.target.value } : i
                                ),
                              }))
                            }
                            className="font-serif text-xs bg-transparent outline-none flex-1 min-w-0 select-text"
                          />
                        ) : (
                          <span className="font-serif text-xs truncate">{item.title}</span>
                        )}
                        {canEdit ? (
                          <input
                            type="color"
                            value={item.colorHex || '#C8B8A6'}
                            onChange={(e) =>
                              updateActiveBoard((b) => ({
                                ...b,
                                items: b.items.map((i) =>
                                  i.id === item.id ? { ...i, colorHex: e.target.value } : i
                                ),
                              }))
                            }
                            className="w-5 h-5 cursor-pointer border-0 bg-transparent p-0"
                            title="Change swatch color"
                          />
                        ) : (
                          <span className="text-[9px] font-mono uppercase text-black/55">
                            {item.colorHex}
                          </span>
                        )}
                      </div>
                      <div className="text-[9px] font-mono uppercase tracking-[0.12em] text-black/50">
                        {(item.colorHex || '').toUpperCase()}
                      </div>
                    </div>
                  ) : item.kind === 'note' ? (
                    <div
                      className={`w-full h-full border p-3 flex flex-col gap-1.5 ${getNoteToneClasses(
                        item.noteTone
                      )}`}
                    >
                      {canEdit ? (
                        <>
                          <input
                            value={item.title}
                            onChange={(e) =>
                              updateActiveBoard((b) => ({
                                ...b,
                                items: b.items.map((i) =>
                                  i.id === item.id ? { ...i, title: e.target.value } : i
                                ),
                              }))
                            }
                            className="font-serif text-sm font-medium bg-transparent outline-none select-text"
                            placeholder="Note title"
                          />
                          <textarea
                            value={item.body || ''}
                            onChange={(e) =>
                              updateActiveBoard((b) => ({
                                ...b,
                                items: b.items.map((i) =>
                                  i.id === item.id ? { ...i, body: e.target.value } : i
                                ),
                              }))
                            }
                            placeholder="Write curatorial observations…"
                            className="flex-1 w-full bg-transparent text-xs leading-relaxed resize-none outline-none opacity-85 select-text"
                          />
                        </>
                      ) : (
                        <>
                          <div className="font-serif text-sm font-medium">{item.title}</div>
                          <p className="text-xs leading-relaxed opacity-85 whitespace-pre-wrap overflow-hidden">
                            {item.body}
                          </p>
                        </>
                      )}
                      {item.artifactRef && item.artifactRef.sourceType !== 'upload' && (
                        <div className="text-[9px] font-mono uppercase tracking-[0.12em] opacity-55 pt-1 border-t border-current/10 truncate">
                          REF · {item.artifactRef.sourceType}
                          {item.artifactRef.accessionCode ? ` · ${item.artifactRef.accessionCode}` : ''}
                        </div>
                      )}
                    </div>
                  ) : item.kind === 'refraction_card' && item.reportSnapshot ? (
                    <div className="w-full h-full bg-[#141212] text-[#F4EFE6] border border-white/15 p-3.5 flex flex-col justify-between overflow-hidden">
                      <div className="space-y-2 min-h-0">
                        <div className="flex items-center justify-between gap-2 text-[9px] font-mono uppercase tracking-[0.16em] text-[#F4EFE6]/55">
                          <span className="flex items-center gap-1">
                            <Sparkles size={10} /> Refraction Report
                          </span>
                          {item.reportSnapshot.analyticalLens && (
                            <span>{item.reportSnapshot.analyticalLens.replace(/_/g, ' ')}</span>
                          )}
                        </div>
                        <div className="font-serif text-base leading-snug line-clamp-2">
                          {item.reportSnapshot.diagnosisTitle}
                        </div>
                        <p className="font-serif italic text-xs text-[#F4EFE6]/80 leading-relaxed line-clamp-4">
                          “{item.reportSnapshot.summaryQuote}”
                        </p>
                      </div>
                      <div className="pt-2 border-t border-white/12 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.1em] text-[#F4EFE6]/70">
                        <span>Resonance {item.reportSnapshot.resonanceScore}%</span>
                        <span>Stability {item.reportSnapshot.stabilityPercent}%</span>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`w-full h-full border p-1.5 flex flex-col ${
                        isDarkCanvas
                          ? 'bg-[#1B191A] border-white/15 text-[#F4EFE6]'
                          : 'bg-white border-black/12 text-[#181615]'
                      }`}
                    >
                      <div className="flex-1 min-h-0 overflow-hidden bg-black/[0.04] relative">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            draggable={false}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full p-3 text-xs opacity-70 font-serif overflow-hidden">
                            {item.body || item.title}
                          </div>
                        )}
                      </div>
                      <div className="pt-1.5 px-1 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-serif text-xs truncate">{item.title}</div>
                          <div className="text-[9px] font-mono uppercase tracking-[0.12em] opacity-50 truncate">
                            {item.artifactRef?.sourceType
                              ? `${item.artifactRef.sourceType}${
                                  item.artifactRef.accessionCode
                                    ? ` · ${item.artifactRef.accessionCode}`
                                    : ''
                                }`
                              : 'Upload'}
                          </div>
                        </div>
                        {item.artifactRef &&
                          item.artifactRef.sourceType !== 'upload' &&
                          onNavigateView && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onNavigateView(item.artifactRef!.sourceChamber);
                              }}
                              title={`Open source in ${item.artifactRef.sourceChamber}`}
                              className="p-1 opacity-55 hover:opacity-100 cursor-pointer shrink-0"
                            >
                              <ExternalLink size={11} />
                            </button>
                          )}
                      </div>
                    </div>
                  )}

                  {/* Resize Handle */}
                  {isSelected && canEdit && (
                    <div
                      onPointerDown={(e) => handleResizePointerDown(e, item)}
                      title="Drag to resize"
                      className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 bg-[#5E2329] border border-white cursor-nwse-resize z-50"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Empty hint */}
          {activeBoard.items.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6">
              <p className="font-serif text-xl text-black/55 mb-1">Empty Canvas</p>
              <p className="text-xs font-mono uppercase tracking-[0.14em] text-black/40">
                Drop images, or pull items from The Pocket & Artifacts
              </p>
            </div>
          )}

          {/* Subtle Connect Mode Banner */}
          {connectMode && canEdit && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 bg-[#5E2329] text-white px-3.5 py-1.5 text-[11px] font-mono uppercase tracking-[0.14em] shadow-md flex items-center gap-2 z-30">
              <Link2 size={12} />
              <span>
                {connectFromId
                  ? 'Select a second card to connect'
                  : 'Select a card to start a thread'}
              </span>
              <button
                onClick={() => {
                  setConnectMode(false);
                  setConnectFromId(null);
                }}
                className="ml-1 opacity-80 hover:opacity-100 cursor-pointer"
              >
                <X size={12} />
              </button>
            </div>
          )}

          {/* Minimal Bottom-Left Zoom Controls */}
          <div className="absolute bottom-3 left-3 flex items-center bg-[#FAF7F2]/95 border border-black/12 shadow-sm backdrop-blur z-20">
            <button
              onClick={() => zoomBy(0.85)}
              className="p-2 hover:bg-black/5 cursor-pointer"
              title="Zoom out"
            >
              <Minus size={13} />
            </button>
            <span className="px-2 text-[11px] font-mono tabular-nums min-w-[46px] text-center">
              {Math.round(activeBoard.viewport.zoom * 100)}%
            </span>
            <button
              onClick={() => zoomBy(1.18)}
              className="p-2 hover:bg-black/5 cursor-pointer"
              title="Zoom in"
            >
              <Plus size={13} />
            </button>
            <button
              onClick={fitToContent}
              className="p-2 border-l border-black/10 hover:bg-black/5 cursor-pointer"
              title="Fit board to view"
            >
              <Maximize2 size={13} />
            </button>
            <button
              onClick={() =>
                updateActiveBoard((b) => ({ ...b, viewport: { x: 0, y: 0, zoom: 1 } }), {
                  persist: false,
                })
              }
              className="p-2 border-l border-black/10 hover:bg-black/5 cursor-pointer"
              title="Reset view"
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </div>

        {/* Right Side Drawer: Pocket, Artifacts, Add, Refraction */}
        {drawerOpen && (
          <aside className="w-[320px] sm:w-[356px] shrink-0 bg-[#FAF7F2] border-l border-black/12 flex flex-col min-h-0 z-20">
            {/* Drawer Tabs */}
            <div className="grid grid-cols-4 border-b border-black/10 text-[10px] font-mono uppercase tracking-[0.12em]">
              {(
                [
                  { id: 'pocket', label: 'Pocket' },
                  { id: 'artifacts', label: 'Refs' },
                  { id: 'add', label: 'Add' },
                  { id: 'refraction', label: 'Refract' },
                ] as Array<{ id: DrawerTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setDrawerTab(tab.id)}
                  className={`py-2.5 cursor-pointer transition-colors border-b-2 ${
                    drawerTab === tab.id
                      ? 'border-[#181615] text-[#181615] bg-white'
                      : 'border-transparent text-black/50 hover:text-black'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-0">
              {/* Pocket Tab */}
              {drawerTab === 'pocket' && (
                <>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search
                        size={12}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-black/40"
                      />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search The Pocket…"
                        className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-black/12 outline-none select-text"
                      />
                    </div>
                    <button
                      onClick={() => {
                        fetchCompletePocket(uid)
                          .then((items) => setPocketItems(items))
                          .catch(() => {});
                        setArtifactTick((t) => t + 1);
                      }}
                      title="Refresh Pocket"
                      className="p-1.5 border border-black/12 bg-white hover:bg-black/5 cursor-pointer"
                    >
                      <RefreshCw size={12} />
                    </button>
                  </div>

                  {filteredPocketCandidates.length === 0 ? (
                    <p className="text-xs text-black/50 py-8 text-center font-serif">
                      No matching Pocket captures yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {filteredPocketCandidates.slice(0, 60).map((item) => (
                        <button
                          key={item.key}
                          draggable={canEdit}
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              'application/x-mimi-artifact',
                              JSON.stringify(item)
                            );
                          }}
                          onClick={() => canEdit && addCandidateAtPoint(item)}
                          disabled={!canEdit}
                          className="text-left bg-white border border-black/10 hover:border-[#181615] p-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <div className="aspect-square w-full bg-black/[0.04] overflow-hidden mb-1.5">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            ) : item.colors?.[0] ? (
                              <div
                                className="w-full h-full"
                                style={{ backgroundColor: item.colors[0] }}
                              />
                            ) : (
                              <div className="w-full h-full p-2 text-[10px] font-serif text-black/60 overflow-hidden">
                                {item.body || item.title}
                              </div>
                            )}
                          </div>
                          <div className="font-serif text-[11px] truncate">{item.title}</div>
                          <div className="text-[9px] font-mono uppercase text-black/45 truncate">
                            {item.subtitle}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* Artifacts Tab (Wardrobe, Specimens, Scry, Zines) */}
              {drawerTab === 'artifacts' && (
                <>
                  <div className="relative">
                    <Search
                      size={12}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-black/40"
                    />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search garments, specimens, zines…"
                      className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-black/12 outline-none select-text"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(['all', 'wardrobe', 'specimen', 'scry', 'zine'] as ArtifactFilter[]).map(
                      (filter) => (
                        <button
                          key={filter}
                          onClick={() => setArtifactFilter(filter)}
                          className={`px-2 py-1 text-[9px] font-mono uppercase tracking-[0.12em] border cursor-pointer ${
                            artifactFilter === filter
                              ? 'bg-[#181615] text-[#F6F2EB] border-[#181615]'
                              : 'bg-white border-black/12 text-black/60 hover:text-black'
                          }`}
                        >
                          {filter}
                        </button>
                      )
                    )}
                  </div>
                  {filteredArtifactCandidates.length === 0 ? (
                    <p className="text-xs text-black/50 py-8 text-center font-serif">
                      No matching artifacts in this archive.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {filteredArtifactCandidates.slice(0, 60).map((item) => (
                        <button
                          key={item.key}
                          draggable={canEdit}
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              'application/x-mimi-artifact',
                              JSON.stringify(item)
                            );
                          }}
                          onClick={() => canEdit && addCandidateAtPoint(item)}
                          disabled={!canEdit}
                          className="w-full flex items-center gap-2.5 bg-white border border-black/10 hover:border-[#181615] p-2 text-left transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <div className="w-12 h-12 shrink-0 bg-black/[0.04] overflow-hidden">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[9px] font-mono uppercase text-black/40">
                                {item.sourceType}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-serif text-xs truncate">{item.title}</div>
                            <div className="text-[9px] font-mono uppercase tracking-[0.1em] text-black/50 truncate">
                              {item.sourceType}
                              {item.accessionCode ? ` · ${item.accessionCode}` : ''}
                            </div>
                          </div>
                          <Plus size={13} className="text-black/40 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* Add Tab */}
              {drawerTab === 'add' && canEdit && (
                <div className="space-y-4">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="w-full flex items-center justify-center gap-2 py-3 border border-dashed border-black/25 bg-white hover:border-[#181615] text-xs font-mono uppercase tracking-[0.14em] cursor-pointer"
                  >
                    <Upload size={14} /> Upload Image
                  </button>

                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-black/50 mb-2">
                      Add Note Card
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {NOTE_TONES.map((tone) => (
                        <button
                          key={tone.id}
                          onClick={() => {
                            const pos = getViewportCenterWorld();
                            addItem({
                              kind: 'note',
                              x: pos.x,
                              y: pos.y,
                              width: 240,
                              height: 190,
                              title: 'Note',
                              body: '',
                              noteTone: tone.id,
                            });
                          }}
                          className={`h-10 border text-[9px] font-mono cursor-pointer ${tone.className}`}
                        >
                          {tone.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-black/50 mb-2">
                      Add Color Swatch
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                      <input
                        type="color"
                        value={swatchHex}
                        onChange={(e) => setSwatchHex(e.target.value)}
                        className="w-9 h-9 border border-black/15 cursor-pointer bg-white"
                      />
                      <input
                        value={swatchLabel}
                        onChange={(e) => setSwatchLabel(e.target.value)}
                        placeholder="Swatch name"
                        className="flex-1 px-2.5 py-2 text-xs bg-white border border-black/12 outline-none select-text"
                      />
                      <button
                        onClick={() => {
                          const pos = getViewportCenterWorld();
                          addItem({
                            kind: 'swatch',
                            x: pos.x,
                            y: pos.y,
                            width: 180,
                            height: 150,
                            title: swatchLabel || swatchHex.toUpperCase(),
                            colorHex: swatchHex,
                          });
                        }}
                        className="px-3 py-2 text-[10px] font-mono uppercase tracking-[0.12em] bg-[#181615] text-[#F6F2EB] cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {ARCHIVAL_SWATCHES.map((sw) => (
                        <button
                          key={sw.hex}
                          onClick={() => {
                            const pos = getViewportCenterWorld();
                            addItem({
                              kind: 'swatch',
                              x: pos.x,
                              y: pos.y,
                              width: 175,
                              height: 145,
                              title: sw.label,
                              colorHex: sw.hex,
                            });
                          }}
                          className="flex items-center gap-1.5 p-1.5 bg-white border border-black/10 hover:border-[#181615] cursor-pointer"
                        >
                          <span
                            className="w-4 h-4 shrink-0 border border-black/10"
                            style={{ backgroundColor: sw.hex }}
                          />
                          <span className="text-[10px] truncate">{sw.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Refraction Tab */}
              {drawerTab === 'refraction' && (
                <div className="space-y-3.5">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-black/50 mb-1.5">
                      Analytical Lens
                    </div>
                    <div className="space-y-1">
                      {REFRACTION_LENSES.map((lens) => (
                        <button
                          key={lens.id}
                          onClick={() => setRefractionLens(lens.id)}
                          className={`w-full text-left px-2.5 py-2 border cursor-pointer transition-colors ${
                            refractionLens === lens.id
                              ? 'bg-[#181615] text-[#F6F2EB] border-[#181615]'
                              : 'bg-white border-black/10 hover:border-black/30'
                          }`}
                        >
                          <div className="text-xs font-serif">{lens.label}</div>
                          <div
                            className={`text-[10px] ${
                              refractionLens === lens.id ? 'text-white/70' : 'text-black/50'
                            }`}
                          >
                            {lens.desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-black/50 mb-1">
                      Curator Focus (optional)
                    </div>
                    <textarea
                      value={refractionFocus}
                      onChange={(e) => setRefractionFocus(e.target.value)}
                      rows={2}
                      placeholder="e.g. Where do textures contradict silhouette?"
                      className="w-full px-2.5 py-2 text-xs bg-white border border-black/12 outline-none resize-none select-text"
                    />
                  </div>

                  <button
                    onClick={handleRunRefraction}
                    disabled={isRunningRefraction}
                    className="w-full flex items-center justify-center gap-2 py-2.5 bg-[#181615] text-[#F6F2EB] text-[11px] font-mono uppercase tracking-[0.14em] hover:opacity-90 cursor-pointer disabled:opacity-60"
                  >
                    {isRunningRefraction ? (
                      <>
                        <Loader2 size={13} className="animate-spin" /> Running Refraction…
                      </>
                    ) : (
                      <>
                        <Sparkles size={13} /> Run Refraction Report
                      </>
                    )}
                  </button>

                  {/* Active Report */}
                  {activeReport ? (
                    <div className="bg-[#141212] text-[#F4EFE6] p-3.5 border border-black space-y-3 select-text">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[9px] font-mono uppercase tracking-[0.16em] text-[#F4EFE6]/55 mb-1">
                            Refraction Report
                          </div>
                          <h3 className="font-serif text-lg leading-snug">
                            {activeReport.diagnosisTitle}
                          </h3>
                        </div>
                      </div>

                      <p className="font-serif italic text-xs text-[#F4EFE6]/85 leading-relaxed">
                        “{activeReport.summaryQuote}”
                      </p>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div className="bg-white/5 border border-white/10 p-2">
                          <div className="text-[9px] font-mono uppercase text-[#F4EFE6]/50">
                            Resonance
                          </div>
                          <div className="font-serif text-xl">{activeReport.resonanceScore}%</div>
                        </div>
                        <div className="bg-white/5 border border-white/10 p-2">
                          <div className="text-[9px] font-mono uppercase text-[#F4EFE6]/50">
                            Stability
                          </div>
                          <div className="font-serif text-xl">{activeReport.stabilityPercent}%</div>
                        </div>
                      </div>

                      <div className="space-y-2 text-[11px] leading-relaxed border-t border-white/10 pt-2.5">
                        <div>
                          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#F4EFE6]/50 block">
                            Chromatic Mandate
                          </span>
                          {activeReport.chromaticMandate}
                        </div>
                        <div>
                          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#F4EFE6]/50 block">
                            Material Provenance
                          </span>
                          {activeReport.materialProvenance}
                        </div>
                        <div>
                          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#F4EFE6]/50 block">
                            Semiotic Density
                          </span>
                          {activeReport.semioticDensity}
                        </div>
                        {activeReport.structuralRisk && (
                          <div>
                            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#F4EFE6]/50 block">
                              Structural Risk
                            </span>
                            {activeReport.structuralRisk}
                          </div>
                        )}
                      </div>

                      <div className="flex gap-1.5 pt-1">
                        {canEdit && (
                          <button
                            onClick={() => handlePinReportToBoard(activeReport)}
                            className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-[#F4EFE6] text-[#141212] text-[10px] font-mono uppercase tracking-[0.12em] cursor-pointer hover:opacity-90"
                          >
                            <Pin size={11} /> Pin to Board
                          </button>
                        )}
                        <button
                          onClick={() => handleSaveReportToPocket(activeReport)}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 border border-white/20 text-[10px] font-mono uppercase tracking-[0.12em] cursor-pointer hover:bg-white/10"
                        >
                          {savedReportIds[activeReport.id] ? (
                            <>
                              <Check size={11} /> Saved
                            </>
                          ) : (
                            <>
                              <Bookmark size={11} /> Save Pocket
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-black/50 text-center py-4 font-serif">
                      Analyze every card, swatch, note, and referenced artifact currently on this
                      board.
                    </p>
                  )}

                  {/* Report History */}
                  {activeBoard.refractionReports.length > 1 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-black/50">
                        Previous Reports ({activeBoard.refractionReports.length})
                      </div>
                      {activeBoard.refractionReports.map((r) => (
                        <button
                          key={r.id}
                          onClick={() => setActiveReportId(r.id)}
                          className={`w-full text-left px-2.5 py-1.5 border text-xs cursor-pointer ${
                            activeReport?.id === r.id
                              ? 'border-[#181615] bg-white font-medium'
                              : 'border-black/10 bg-white/60 hover:bg-white'
                          }`}
                        >
                          <div className="font-serif truncate">{r.diagnosisTitle}</div>
                          <div className="text-[9px] font-mono text-black/45">
                            {new Date(r.analyzedAt).toLocaleDateString()} · {r.resonanceScore}%
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Share Modal */}
      {shareModalOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-[2px] flex items-center justify-center z-50 p-4"
          onClick={() => setShareModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#FAF7F2] border border-black/15 shadow-2xl p-5 space-y-4 select-text"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-black/50">
                  Share Moodboard
                </div>
                <h2 className="font-serif text-xl">{activeBoard.title}</h2>
              </div>
              <button
                onClick={() => setShareModalOpen(false)}
                className="p-1 text-black/50 hover:text-black cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {isSharedMode && activeBoard.shareUrl ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={activeBoard.shareUrl}
                    className="flex-1 px-2.5 py-2 text-xs font-mono bg-white border border-black/12"
                  />
                  <button
                    onClick={handleCopyShareUrl}
                    className="px-3 py-2 bg-[#181615] text-[#F6F2EB] text-[10px] font-mono uppercase tracking-[0.12em] cursor-pointer"
                  >
                    {copiedLink ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            ) : !isCloudUser(uid) ? (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-black/70">
                  Sign in with your account to publish a live unlisted link that anyone can view
                  and remix. You can also export this board as PNG or JSON right now.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={handleExportPng}
                    className="flex-1 py-2 border border-black/15 bg-white text-[11px] font-mono uppercase tracking-[0.12em] cursor-pointer hover:bg-black/5"
                  >
                    Export PNG
                  </button>
                  <button
                    onClick={handleExportJson}
                    className="flex-1 py-2 border border-black/15 bg-white text-[11px] font-mono uppercase tracking-[0.12em] cursor-pointer hover:bg-black/5"
                  >
                    Export JSON
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-black/65">
                  Publish an unlisted view-only link. Anyone with the link can pan, zoom, inspect
                  attached refraction reports, export PNG/JSON, or remix a copy into their own
                  boards.
                </p>

                {activeBoard.shareUrl && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        value={activeBoard.shareUrl}
                        className="flex-1 px-2.5 py-2 text-xs font-mono bg-white border border-black/12"
                      />
                      <button
                        onClick={handleCopyShareUrl}
                        className="px-3 py-2 border border-black/15 bg-white text-[10px] font-mono uppercase tracking-[0.12em] cursor-pointer hover:bg-black/5"
                      >
                        {copiedLink ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-black/50">
                      <span>Version {activeBoard.shareVersion || 1} · Unlisted</span>
                      <button
                        onClick={handleRevokeShare}
                        disabled={isPublishing}
                        className="text-red-700 hover:underline cursor-pointer"
                      >
                        Revoke link
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    onClick={handlePublishShare}
                    disabled={isPublishing}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-[#181615] text-[#F6F2EB] text-[11px] font-mono uppercase tracking-[0.14em] cursor-pointer hover:opacity-90 disabled:opacity-60"
                  >
                    {isPublishing ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Share2 size={13} />
                    )}
                    {activeBoard.shareUrl ? 'Update Shared Link' : 'Publish Share Link'}
                  </button>
                </div>
              </div>
            )}

            <div className="border-t border-black/10 pt-3 flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-black/45">
                Quick actions
              </span>
              <QuickActionToolbar
                itemId={activeBoard.id}
                title={activeBoard.title}
                shareText={`Moodboard: ${activeBoard.title}`}
                shareUrl={activeBoard.shareUrl || (typeof window !== 'undefined' ? window.location.href : '')}
                imageUrl={activeBoard.items.find((i) => i.imageUrl)?.imageUrl}
                userId={uid}
                tags={['moodboard']}
                showCopyLink
                compact
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MoodboardComposer;

import { matchesPocketSearch, isPocketScopeSelected } from '../utils/pocketSearch';
import {
  fetchCompleteFolders,
  saveCompletePocketItem,
  saveCompleteFolder,
  deleteCompleteFolder,
  updateCompletePocket,
  retryWorkspaceSync,
} from '../services/workspaceRecords';
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
  ClinicalAuditReport,
  PocketItem,
  PocketFolder,
  ZineAnnotation,
  ZineMetadata,
  Anchor,
  RefractionScope,
} from '../types';
import {
  fetchPocketItems,
  deleteFromPocket,
  fetchUserZines,
  addToPocket,
  uploadMediaToStorage,
} from '../services/firebase';
import {
  getFoundationalZines,
  getLocalAnchors,
  getLocalZines,
  getSavedRefractionAudit,
  saveRefractionAuditLocally,
} from '../services/localArchive';
import {
  getAllStickyNotesSync,
  linkStickyNoteToPocketItem,
  loadAllStickyNotes,
  removeStickyNote,
} from '../services/publication';
import {
  buildPocketZineCardFromStickyNote,
  getStickyNotesForPocketItem,
} from '../utils/stickyNotesPocketLink';
import { PocketStickyNotesSection } from './PocketStickyNotesSection';
import { SavedReadAloudClipsList } from './SavedReadAloudClipsList';
import { resolveMediaBlobUrl } from '../services/mediaBlobVault';
import {
  generateClinicalAudit,
  runCalibratedDecisions,
  runSmartSemanticMatch,
  type CalibratedDecisionResult,
} from '../services/geminiService';
import { CalibratedDecisionCard } from './CalibratedDecisionCard';
import { DocumentAnalysisPanel } from './DocumentAnalysisPanel';
import { useUser } from '../contexts/UserContext';
import { CirculateModal } from './CirculateModal';
import { ChamberInstruments, ChamberContinuityTray } from './ChamberInterior';
import { describePocketArtifact } from '../utils/interiorContinuity';
import { AscensionDrawerModal } from './AscensionDrawerModal';
import { ReferencePassportPanel } from './ReferencePassportPanel';
import { DestinationControls } from './DestinationControls';
import {
  AscensionReferenceSelection,
  buildReferencePassport,
  getAscensionDrawerSelections,
  resolvePocketAsset,
  upsertAscensionSelection,
} from '../utils/assetTranslation';
import {
  buildPocketSocialShareSpec,
  openSocialShareCard9x16,
} from '../utils/socialShareCard9x16';
import {
  Loader2,
  Trash2,
  Sparkles,
  RefreshCw,
  FileText,
  Layers,
  Eye,
  ShieldAlert,
  Folder,
  Tag,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  ChevronRight,
  CheckSquare,
  Square,
  Star,
  GripVertical,
  Smartphone,
  Edit2,
  Compass,
  BookmarkCheck,
  Plus,
  X,
  ImageOff,
  Lock,
  PenTool,
  Image as ImageIcon,
  Network,
  Sliders,
  Info,
  ArrowUpDown,
  Upload,
  Film,
  Music,
  File as FileIcon,
  Download,
  FolderPlus,
  StickyNote,
  HardDrive,
} from 'lucide-react';
import {
  type DriveUploadFileSpec,
  sanitizeDriveFilename,
} from '../services/googleDriveService';
import { openGoogleDriveSaveModal } from './GoogleDriveSaveModal';
import { parseDataUrlToMediaPayload } from '../utils/firebaseMediaPipeline';
import { loadLocalAudioBlob } from '../utils/audioAssetIntake';
import {
  calculatePocketCapacity,
  generateDynamicRefractionAudit,
} from '../utils/zineLogic';
import {
  POCKET_UPLOAD_ACCEPT,
  formatMediaDuration,
  formatPocketFileSize,
  uploadFileToPocket,
} from '../utils/pocketUpload';
import { ResilientImage } from './ResilientImage';
import {
  isHeicOrHeifCandidate,
  normalizeUploadedImageFile,
  repairStoredImageSource,
  replaceFileExtension,
} from '../utils/imageNormalization';
import { useMimiSuggestions } from '../hooks/useMimiSuggestions';
import { MimiObservationCard } from './intelligence/MimiObservationCard';
import { SuggestionEvidenceDrawer } from './intelligence/SuggestionEvidenceDrawer';

type PocketFilter =
  | 'all'
  | 'sticky_notes'
  | 'image'
  | 'video'
  | 'audio'
  | 'file'
  | 'zine_card'
  | 'palette'
  | 'omen'
  | 'mirror_reading'
  | 'script';

export const Pocket: React.FC<{
  onSelectZine: (zine: ZineMetadata) => void;
  onComposeInStudio?: () => void;
  onDevelopInDarkroom?: (item?: PocketItem) => void;
  onCalibrateInTailor?: (item?: PocketItem) => void;
  activeTab?: string;
  onChangeTab?: (tab: any) => void;
}> = ({
  onSelectZine,
  onComposeInStudio,
  onDevelopInDarkroom,
  onCalibrateInTailor,
  onChangeTab,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || 'ghost_user';

  const [items, setItems] = useState<PocketItem[]>([]);
  const [folders, setFolders] = useState<PocketFolder[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<string>('all');
  const pocketSuggestions = useMimiSuggestions({
    surface: 'pocket',
    activeProjectId: activeFolderId !== 'all' ? activeFolderId : undefined,
  });
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [isFoldersDrawerOpen, setIsFoldersDrawerOpen] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');

  // Inline confirmation states (no window.confirm / window.alert)
  const [pendingDeleteFolderId, setPendingDeleteFolderId] = useState<string | null>(null);
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);
  const [pendingDeleteItemId, setPendingDeleteItemId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Ascension Desk Intake (images, videos, audio, files, clippings) + Curated Folder Assignment
  const [uploadTargetFolderId, setUploadTargetFolderId] = useState<string>('');
  const [uploadNewFolderName, setUploadNewFolderName] = useState('');
  const [uploadNote, setUploadNote] = useState('');
  const [uploadTagsInput, setUploadTagsInput] = useState('');
  const [isUploadingFiles, setIsUploadingFiles] = useState(false);
  const [uploadProgressLabel, setUploadProgressLabel] = useState<string | null>(null);
  const [isDragOverPocket, setIsDragOverPocket] = useState(false);
  const pocketUploadInputRef = useRef<HTMLInputElement | null>(null);

  // App-wide Gemini intelligence states in Pocket (Smart Match, Auto-Triage, Doc Analysis)
  const [smartMatchScores, setSmartMatchScores] = useState<Record<string, number> | null>(null);
  const [smartMatchLoading, setSmartMatchLoading] = useState(false);
  const [smartMatchError, setSmartMatchError] = useState<string | null>(null);
  const [smartMatchLabel, setSmartMatchLabel] = useState<string | null>(null);
  const smartMatchFileRef = useRef<HTMLInputElement | null>(null);

  const [triageResult, setTriageResult] = useState<{ itemTitle: string; result: CalibratedDecisionResult } | null>(null);
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageError, setTriageError] = useState<string | null>(null);
  const [showPocketDocAnalysis, setShowPocketDocAnalysis] = useState(false);

  // Item Multiselect & Sort State
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'title'>('newest');

  // Contextual Artifact Inspector State
  const [inspectedItemId, setInspectedItemId] = useState<string | null>(null);
  const inspectorTriggerRef = useRef<HTMLButtonElement | null>(null);
  const inspectorCloseBtnRef = useRef<HTMLButtonElement | null>(null);

  // Refraction Scope: 'all' | 'folder' | 'selected'
  const [refractionScopeType, setRefractionScopeType] = useState<'all' | 'folder' | 'selected'>('all');
  const [isAuditExpanded, setIsAuditExpanded] = useState<boolean>(false);

  const [anchors, setAnchors] = useState<Anchor[]>([]);
  const [loading, setLoading] = useState(true);
  const [saveError, setSaveError] = useState('');
  const reportError = (error: unknown) =>
    setSaveError(
      error instanceof Error ? error.message : 'Could not save. Keep this page open and retry.'
    );
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [audit, setAudit] = useState<ClinicalAuditReport | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<PocketFilter>('all');

  // Incremental pagination: show 12 at a time with "Show More"
  const [visibleCount, setVisibleCount] = useState<number>(12);
  const [circulatePocketZine, setCirculatePocketZine] = useState<ZineMetadata | null>(null);
  const [showAscensionDrawer, setShowAscensionDrawer] = useState(false);
  const [ascensionFocusObjectId, setAscensionFocusObjectId] = useState<string | null>(null);
  const [ascensionSelections, setAscensionSelections] = useState<AscensionReferenceSelection[]>([]);
  const [showInspectorPassport, setShowInspectorPassport] = useState(false);
  const [stickyNotes, setStickyNotes] = useState<ZineAnnotation[]>(() => getAllStickyNotesSync());
  const [focusedStickyZineId, setFocusedStickyZineId] = useState<string | null>(null);
  const [knownZines, setKnownZines] = useState<ZineMetadata[]>([]);
  const [savingStickyZineIds, setSavingStickyZineIds] = useState<Set<string>>(() => new Set());

  const refreshKnownZines = useCallback(async () => {
    try {
      const [userZines, foundational, localZines] = await Promise.all([
        fetchUserZines(uid).catch(() => [] as ZineMetadata[]),
        Promise.resolve(getFoundationalZines()),
        Promise.resolve(getLocalZines()),
      ]);
      const merged = new Map<string, ZineMetadata>();
      for (const z of [...userZines, ...localZines, ...foundational]) {
        if (z?.id && !merged.has(z.id)) merged.set(z.id, z);
      }
      const list = Array.from(merged.values());
      setKnownZines(list);
      return list;
    } catch {
      return [] as ZineMetadata[];
    }
  }, [uid]);

  useEffect(() => {
    const loadPocket = async () => {
      setLoading(true);
      try {
        const [data, savedFolders, hydratedNotes] = await Promise.all([
          fetchPocketItems(uid),
          fetchCompleteFolders(uid),
          loadAllStickyNotes(uid),
        ]);
        setItems(data);
        setFolders(savedFolders);
        setStickyNotes(hydratedNotes);
        setAnchors(getLocalAnchors(uid).filter((a) => a.approvalState === 'approved'));
        setAscensionSelections(getAscensionDrawerSelections(uid));
        void refreshKnownZines();

        const savedAudit = getSavedRefractionAudit(uid);
        if (savedAudit) {
          setAudit(savedAudit);
        } else {
          const initial = generateDynamicRefractionAudit(data, {
            type: 'all',
            itemIds: data.map((d) => d.id),
          });
          setAudit(initial);
          saveRefractionAuditLocally(initial, uid);
        }
      } finally {
        setLoading(false);
      }
    };
    loadPocket().catch(reportError);
  }, [uid, refreshKnownZines]);

  useEffect(() => {
    const handleAnnotationsChanged = () => {
      setStickyNotes(getAllStickyNotesSync());
    };
    window.addEventListener('mimi:annotations-changed', handleAnnotationsChanged);
    return () => {
      window.removeEventListener('mimi:annotations-changed', handleAnnotationsChanged);
    };
  }, []);

  const inspectedItem = useMemo(
    () => (inspectedItemId ? items.find((i) => i.id === inspectedItemId) || null : null),
    [items, inspectedItemId]
  );

  // Escape key & focus restoration for contextual inspector
  useEffect(() => {
    if (!inspectedItem) return;
    inspectorCloseBtnRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedItemId(null);
        setPendingDeleteItemId(null);
        inspectorTriggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inspectedItem]);

  const closeInspector = () => {
    setInspectedItemId(null);
    setPendingDeleteItemId(null);
    setShowInspectorPassport(false);
    inspectorTriggerRef.current?.focus();
  };

  const handleReferenceInAscension = (item: PocketItem) => {
    const canonicalRef = resolvePocketAsset(item);
    const updated = upsertAscensionSelection(uid, canonicalRef, {
      destination: 'zine_image_plate',
      activeForGeneration: false,
    });
    setAscensionSelections(updated);
    setAscensionFocusObjectId(item.id);
    setShowAscensionDrawer(true);
    setStatusNotice(
      `Staged "${canonicalRef.title}" in Ascension Drawer (attached only — activate and assign role when ready). Source Pocket record untouched.`
    );
  };

  const handleSaveReportToPocket = (...args: Parameters<typeof handleSaveReportToPocketImpl>) =>
    handleSaveReportToPocketImpl(...args).catch(reportError);
  const handleBatchAssignFolder = (...args: Parameters<typeof handleBatchAssignFolderImpl>) =>
    handleBatchAssignFolderImpl(...args).catch(reportError);
  const handleCreateFolder = (...args: Parameters<typeof handleCreateFolderImpl>) =>
    handleCreateFolderImpl(...args).catch(reportError);
  const handleSaveRenameFolder = (...args: Parameters<typeof handleSaveRenameFolderImpl>) =>
    handleSaveRenameFolderImpl(...args).catch(reportError);
  const handleDeleteFolder = (...args: Parameters<typeof handleDeleteFolderImpl>) =>
    handleDeleteFolderImpl(...args).catch(reportError);
  const handleAssignFolder = (...args: Parameters<typeof handleAssignFolderImpl>) =>
    handleAssignFolderImpl(...args).catch(reportError);
  const handleToggleItemAnchor = (...args: Parameters<typeof handleToggleItemAnchorImpl>) =>
    handleToggleItemAnchorImpl(...args).catch(reportError);
  const handleDelete = (...args: Parameters<typeof handleDeleteImpl>) =>
    handleDeleteImpl(...args).catch(reportError);
  const handleBatchDeleteSelected = (...args: Parameters<typeof handleBatchDeleteSelectedImpl>) =>
    handleBatchDeleteSelectedImpl(...args).catch(reportError);

  const filteredItems = useMemo(() => {
    const matched = items.filter((item) => {
      const matchesType =
        filter === 'all' ||
        item.type === filter ||
        (filter === 'omen' && (item.type === 'omen' || item.type === 'mirror_reading'));
      const matchesFolder = activeFolderId === 'all' || item.folderId === activeFolderId;
      if (smartMatchScores) {
        return matchesType && matchesFolder && item.id in smartMatchScores;
      }
      return matchesType && matchesFolder && matchesPocketSearch(item, searchQuery);
    });
    return [...matched].sort((a, b) => {
      if (smartMatchScores) {
        return (smartMatchScores[b.id] ?? 0) - (smartMatchScores[a.id] ?? 0);
      }
      if (sortOrder === 'oldest') return (a.savedAt || 0) - (b.savedAt || 0);
      if (sortOrder === 'title') {
        return describePocketArtifact(a).title.localeCompare(describePocketArtifact(b).title);
      }
      return (b.savedAt || 0) - (a.savedAt || 0);
    });
  }, [items, filter, activeFolderId, searchQuery, sortOrder, smartMatchScores]);

  useEffect(() => setVisibleCount(12), [searchQuery, filter, activeFolderId, sortOrder]);
  const allInScopeSelected = isPocketScopeSelected(
    filteredItems.map((item) => item.id),
    selectedItemIds
  );

  const scopedItemsForRefraction = useMemo(() => {
    if (refractionScopeType === 'selected') {
      const selected = items.filter((i) => selectedItemIds.has(i.id));
      return selected.length > 0 ? selected : filteredItems;
    }
    if (refractionScopeType === 'folder') {
      return activeFolderId === 'all' ? items : items.filter((i) => i.folderId === activeFolderId);
    }
    return items;
  }, [items, filteredItems, selectedItemIds, refractionScopeType, activeFolderId]);

  const handleRunRefraction = async (overrideItems?: PocketItem[]) => {
    const targetItems = overrideItems || scopedItemsForRefraction;
    setIsCalibrating(true);
    setSaveError('');
    try {
      const activeFolder = folders.find((f) => f.id === activeFolderId);
      const scope: RefractionScope = {
        type: refractionScopeType,
        folderId: refractionScopeType === 'folder' && activeFolderId !== 'all' ? activeFolderId : undefined,
        folderName: refractionScopeType === 'folder' && activeFolder ? activeFolder.name : undefined,
        itemIds: targetItems.map((i) => i.id),
      };

      const result = await generateClinicalAudit(targetItems, scope);
      setAudit(result);
      saveRefractionAuditLocally(result, uid);
      setIsAuditExpanded(true);
    } catch (err) {
      reportError(err);
    } finally {
      setIsCalibrating(false);
    }
  };

  const handleSaveReportToPocketImpl = async () => {
    if (!audit) return;
    const now = Date.now();
    const item: PocketItem = {
      id: `report_${now}`,
      userId: uid,
      savedAt: now,
      type: 'zine_card',
      folderId: activeFolderId !== 'all' ? activeFolderId : undefined,
      content: {
        zineTitle: audit.diagnosisTitle,
        zineArchetype: 'ARCHIVE_AUDIT',
        metaphor: audit.summaryQuote,
        colors: audit.observedCharacteristics?.paletteAndLight || ['#109E6C', '#141413'],
        savedReport: audit,
      },
    };
    await saveCompletePocketItem(uid, item);
    setItems((prev) => [item, ...prev]);
    setStatusNotice('Refraction report saved on this device to your Pocket.');
  };

  const handleToggleSelectItem = (id: string) => {
    setConfirmBatchDelete(false);
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAllInScope = () => {
    setConfirmBatchDelete(false);
    if (allInScopeSelected) {
      setSelectedItemIds(
        (prev) => new Set([...prev].filter((id) => !filteredItems.some((item) => item.id === id)))
      );
    } else {
      setSelectedItemIds((prev) => new Set([...prev, ...filteredItems.map((item) => item.id)]));
    }
  };

  const handleClearSelection = () => {
    setSelectedItemIds(new Set());
    setConfirmBatchDelete(false);
    if (refractionScopeType === 'selected') {
      setRefractionScopeType('all');
    }
  };

  const handleRefractSelectedItems = () => {
    const selected = items.filter((i) => selectedItemIds.has(i.id));
    if (selected.length === 0) return;
    setRefractionScopeType('selected');
    handleRunRefraction(selected);
  };

  const handleBatchAssignFolderImpl = async (targetFolderId: string | undefined) => {
    let updated = items;
    for (const id of selectedItemIds) {
      updated = await updateCompletePocket(uid, id, { folderId: targetFolderId });
    }
    setItems(updated);
    const movedCount = selectedItemIds.size;
    setSelectedItemIds(new Set());
    setConfirmBatchDelete(false);
    const folderLabel = targetFolderId
      ? folders.find((f) => f.id === targetFolderId)?.name || 'folder'
      : 'Unfiled';
    setStatusNotice(`Moved ${movedCount} artifact${movedCount === 1 ? '' : 's'} to ${folderLabel} on this device.`);
  };

  const handleBatchDeleteSelectedImpl = async () => {
    const idsToDelete = Array.from(selectedItemIds);
    for (const id of idsToDelete) {
      await deleteFromPocket(uid, id);
    }
    setItems((prev) => prev.filter((i) => !selectedItemIds.has(i.id)));
    if (inspectedItemId && selectedItemIds.has(inspectedItemId)) {
      setInspectedItemId(null);
    }
    setSelectedItemIds(new Set());
    setConfirmBatchDelete(false);
    setStatusNotice(`Removed ${idsToDelete.length} selected artifact${idsToDelete.length === 1 ? '' : 's'} from Pocket.`);
  };

  const handleCreateFolderImpl = async () => {
    if (!newFolderName.trim()) return;
    const now = Date.now();
    const folder: PocketFolder = {
      id: `folder_${now}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      name: newFolderName.trim(),
      description: 'User-curated reference folder.',
      parentFolderId: activeFolderId !== 'all' ? activeFolderId : null,
    };
    await saveCompleteFolder(uid, folder);
    const updated = await fetchCompleteFolders(uid);
    setFolders(updated);
    setNewFolderName('');
    setShowNewFolderInput(false);
    setStatusNotice(`Created folder "${folder.name}" on this device.`);
  };

  const handleStartRenameFolder = (f: PocketFolder) => {
    setEditingFolderId(f.id);
    setEditingFolderName(f.name);
    setPendingDeleteFolderId(null);
  };

  const handleSaveRenameFolderImpl = async () => {
    if (!editingFolderId || !editingFolderName.trim()) return;
    const current = folders.find((folder) => folder.id === editingFolderId);
    if (!current) return;
    await saveCompleteFolder(uid, {
      ...current,
      name: editingFolderName.trim(),
      updatedAt: Date.now(),
    });
    const updated = await fetchCompleteFolders(uid);
    setFolders(updated);
    setStatusNotice(`Renamed folder to "${editingFolderName.trim()}".`);
    setEditingFolderId(null);
    setEditingFolderName('');
  };

  const handleDeleteFolderImpl = async (folderId: string) => {
    const folderName = folders.find((f) => f.id === folderId)?.name || 'folder';
    const { updatedFolders, updatedItems } = await deleteCompleteFolder(uid, folderId);
    setFolders(updatedFolders);
    setItems(updatedItems);
    setPendingDeleteFolderId(null);
    if (activeFolderId === folderId) setActiveFolderId('all');
    setStatusNotice(`Removed folder "${folderName}". Its artifacts remain safely in All Artifacts.`);
  };

  const handleAssignFolderImpl = async (itemId: string, folderId: string | undefined) => {
    const updated = await updateCompletePocket(uid, itemId, { folderId });
    setItems(updated);
  };

  // Keep upload folder target synced when user navigates into a curated folder
  useEffect(() => {
    if (activeFolderId !== 'all') {
      setUploadTargetFolderId(activeFolderId);
    }
  }, [activeFolderId]);

  // Persist repaired desktop-incompatible HEIC or oversized inline images back into durable storage
  const repairedPocketIdsRef = useRef<Set<string>>(new Set());

  const handleRepairPocketImage = useCallback(
    async (
      item: PocketItem,
      repaired: { dataUrl: string; mimeType: string; aspectRatio?: string }
    ) => {
      if (!item?.id || !repaired?.dataUrl) return;
      if (repairedPocketIdsRef.current.has(item.id)) return;
      repairedPocketIdsRef.current.add(item.id);

      let persistedUrl = repaired.dataUrl;
      const nextFileName = item.content.fileName
        ? /\.(heic|heif)$/i.test(item.content.fileName)
          ? replaceFileExtension(item.content.fileName, 'jpg')
          : item.content.fileName
        : undefined;

      try {
        const uploaded = await uploadMediaToStorage(
          uid,
          'specimens',
          repaired.dataUrl,
          `pocket_repaired_${item.id}.jpg`
        );
        if (uploaded && uploaded.startsWith('https://')) {
          persistedUrl = uploaded;
        }
      } catch {
        // Keep Firestore-safe compact JPEG data URL (<= 350 KB)
      }

      const nextContent: PocketItem['content'] = {
        ...item.content,
        imageUrl: persistedUrl,
        mimeType: repaired.mimeType || 'image/jpeg',
        aspectRatio: repaired.aspectRatio || item.content.aspectRatio,
        ...(nextFileName ? { fileName: nextFileName } : {}),
        fileSize: Math.round((repaired.dataUrl.length * 3) / 4),
      };

      try {
        const updated = await updateCompletePocket(uid, item.id, { content: nextContent });
        setItems(updated);
        void retryWorkspaceSync(uid).catch(() => {});
      } catch {
        // Still reflect repaired preview in-memory for the active session
        setItems((prev) =>
          prev.map((p) => (p.id === item.id ? { ...p, content: nextContent } : p))
        );
      }
    },
    [uid]
  );

  // Gently heal any existing oversized or desktop-unrenderable HEIC images in the background
  useEffect(() => {
    let cancelled = false;
    const candidates = items.filter((item) => {
      if (item.type !== 'image' || repairedPocketIdsRef.current.has(item.id)) return false;
      const url = item.content?.imageUrl;
      if (!url) return false;
      const isOversizedInline = url.startsWith('data:') && url.length > 480_000;
      const isBrokenDesktopFormat =
        isHeicOrHeifCandidate({
          fileName: item.content.fileName,
          mimeType: item.content.mimeType,
          url,
        }) ||
        url.startsWith('data:application/octet-stream') ||
        url.startsWith('data:binary/octet-stream');
      return isOversizedInline || isBrokenDesktopFormat;
    });
    if (candidates.length === 0) return;

    void (async () => {
      for (const candidate of candidates.slice(0, 12)) {
        if (cancelled) break;
        if (repairedPocketIdsRef.current.has(candidate.id)) continue;
        const repaired = await repairStoredImageSource(
          candidate.content.imageUrl || '',
          candidate.content.fileName
        );
        if (cancelled) break;
        if (repaired?.dataUrl) {
          await handleRepairPocketImage(candidate, repaired);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [items, handleRepairPocketImage]);

  const handleUploadFilesToPocket = async (
    fileList: FileList | File[],
    options?: { stageInAscension?: boolean }
  ) => {
    const selectedFiles = Array.from(fileList || []).filter(Boolean);
    if (selectedFiles.length === 0 || isUploadingFiles) return;

    setIsUploadingFiles(true);
    setSaveError('');
    setStatusNotice(null);

    try {
      let resolvedFolderId: string | undefined =
        uploadTargetFolderId || (activeFolderId !== 'all' ? activeFolderId : undefined);
      let resolvedFolderName: string | undefined = resolvedFolderId
        ? folders.find((f) => f.id === resolvedFolderId)?.name
        : undefined;

      // If user typed a new curated folder name inside the upload composer, create it first
      if (uploadNewFolderName.trim()) {
        const now = Date.now();
        const createdFolder: PocketFolder = {
          id: `folder_${now}`,
          ownerId: uid,
          createdAt: now,
          updatedAt: now,
          schemaVersion: 1,
          source: 'user_stated',
          approvalState: 'approved',
          visibility: 'private',
          name: uploadNewFolderName.trim(),
          description: 'User-curated Pocket folder.',
          parentFolderId: null,
        };
        await saveCompleteFolder(uid, createdFolder);
        const refreshedFolders = await fetchCompleteFolders(uid);
        setFolders(refreshedFolders);
        resolvedFolderId = createdFolder.id;
        resolvedFolderName = createdFolder.name;
        setActiveFolderId(createdFolder.id);
        setUploadTargetFolderId(createdFolder.id);
        setUploadNewFolderName('');
      }

      const parsedTags = uploadTagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const uploadedResults: Array<{ itemId: string; fileName: string }> = [];
      const failures: string[] = [];

      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        setUploadProgressLabel(
          `Ingesting ${i + 1} of ${selectedFiles.length}: ${file.name}`
        );
        try {
          const result = await uploadFileToPocket({
            uid,
            file,
            folderId: resolvedFolderId,
            note: uploadNote.trim() || undefined,
            tags: parsedTags,
          });
          uploadedResults.push({ itemId: result.itemId, fileName: result.fileName });
        } catch (err: any) {
          failures.push(err?.message || `Failed to upload ${file.name}`);
        }
      }

      const refreshedItems = await fetchPocketItems(uid);
      setItems(refreshedItems);

      if (options?.stageInAscension && uploadedResults.length > 0) {
        uploadedResults.forEach(({ itemId }) => {
          const match = refreshedItems.find((it) => it.id === itemId);
          if (match) {
            upsertAscensionSelection(uid, resolvePocketAsset(match), {
              destination: 'zine_image_plate',
              activeForGeneration: false,
            });
          }
        });
        setAscensionSelections(getAscensionDrawerSelections(uid));
      }

      if (uploadedResults.length > 0) {
        const folderSuffix = resolvedFolderName
          ? ` into “${resolvedFolderName}”`
          : '';
        setStatusNotice(
          options?.stageInAscension
            ? `Ingested & staged ${uploadedResults.length} ${
                uploadedResults.length === 1 ? 'asset' : 'assets'
              } via Ascension Desk${folderSuffix}.`
            : `Saved ${uploadedResults.length} ${
                uploadedResults.length === 1 ? 'file' : 'files'
              }${folderSuffix}.`
        );
        setUploadNote('');
        setUploadTagsInput('');
      }
      if (failures.length > 0) {
        setSaveError(failures.join(' · '));
      }
    } catch (err) {
      reportError(err);
    } finally {
      setIsUploadingFiles(false);
      setUploadProgressLabel(null);
    }
  };

  // Trophy Case Showcase & Ascension Desk drag-and-drop state
  const [isDragOverAscensionDock, setIsDragOverAscensionDock] = useState(false);
  const [isDragOverShowcase, setIsDragOverShowcase] = useState(false);
  const [draggingPocketItemId, setDraggingPocketItemId] = useState<string | null>(null);
  const [showcaseDragOverItemId, setShowcaseDragOverItemId] = useState<string | null>(null);

  // Future browser clipping extension ingestion hook (routes into Ascension Desk pipeline)
  useEffect(() => {
    const onExtensionClipping = (event: Event) => {
      const custom = event as CustomEvent<{ files?: File[] }>;
      if (custom.detail?.files?.length) {
        void handleUploadFilesToPocket(custom.detail.files, { stageInAscension: true });
      }
    };
    window.addEventListener('mimi:clipping-ingest', onExtensionClipping);
    return () => window.removeEventListener('mimi:clipping-ingest', onExtensionClipping);
  }, [uid, activeFolderId, folders]);

  const showcaseItems = useMemo(() => {
    return items
      .filter((item) => Boolean(item.pinned))
      .sort((a, b) => {
        const orderA = typeof a.showcaseOrder === 'number' ? a.showcaseOrder : Number.MAX_SAFE_INTEGER;
        const orderB = typeof b.showcaseOrder === 'number' ? b.showcaseOrder : Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return (b.savedAt || 0) - (a.savedAt || 0);
      });
  }, [items]);

  const persistShowcaseOrder = async (orderedPinnedItems: PocketItem[]) => {
    const orderMap = new Map<string, number>();
    orderedPinnedItems.forEach((it, idx) => orderMap.set(it.id, idx));

    // Optimistic local state update for instant visual response
    setItems((prev) =>
      prev.map((it) =>
        orderMap.has(it.id)
          ? { ...it, pinned: true, showcaseOrder: orderMap.get(it.id)! }
          : it
      )
    );

    let latest = items;
    for (let i = 0; i < orderedPinnedItems.length; i += 1) {
      const target = orderedPinnedItems[i];
      latest = await updateCompletePocket(uid, target.id, {
        pinned: true,
        showcaseOrder: i,
      });
    }
    setItems(latest);
  };

  const handleToggleShowcasePin = async (item: PocketItem) => {
    const nextPinned = !item.pinned;
    const nextOrder = nextPinned ? showcaseItems.length : undefined;

    setItems((prev) =>
      prev.map((it) =>
        it.id === item.id ? { ...it, pinned: nextPinned, showcaseOrder: nextOrder } : it
      )
    );

    const updated = await updateCompletePocket(uid, item.id, {
      pinned: nextPinned,
      showcaseOrder: nextOrder,
    });
    setItems(updated);

    const title = describePocketArtifact(item).title;
    setStatusNotice(
      nextPinned
        ? `Added “${title}” to your Trophy Case showcase.`
        : `Removed “${title}” from Trophy Case (kept safely in Pocket).`
    );
  };

  const handlePinSelectedToShowcase = async () => {
    if (selectedItemIds.size === 0) return;
    const existingIds = new Set(showcaseItems.map((i) => i.id));
    const additions = items.filter((i) => selectedItemIds.has(i.id) && !existingIds.has(i.id));
    if (additions.length === 0) {
      setStatusNotice('Selected items are already pinned in your Trophy Case.');
      return;
    }
    const nextOrdered = [...showcaseItems, ...additions];
    await persistShowcaseOrder(nextOrdered);
    setStatusNotice(
      `Pinned ${additions.length} ${additions.length === 1 ? 'piece' : 'pieces'} to your Trophy Case showcase.`
    );
  };

  const handleDropIntoShowcase = async (sourceItemId: string, beforeItemId?: string | null) => {
    const sourceItem = items.find((i) => i.id === sourceItemId);
    if (!sourceItem) return;

    const currentWithoutSource = showcaseItems.filter((i) => i.id !== sourceItemId);
    let insertIdx = currentWithoutSource.length;
    if (beforeItemId) {
      const foundIdx = currentWithoutSource.findIndex((i) => i.id === beforeItemId);
      if (foundIdx >= 0) insertIdx = foundIdx;
    }

    const nextOrdered = [
      ...currentWithoutSource.slice(0, insertIdx),
      sourceItem,
      ...currentWithoutSource.slice(insertIdx),
    ];

    await persistShowcaseOrder(nextOrdered);
    setStatusNotice(
      sourceItem.pinned
        ? `Reordered “${describePocketArtifact(sourceItem).title}” in Trophy Case.`
        : `Showcased “${describePocketArtifact(sourceItem).title}” in your Trophy Case.`
    );
  };

  const handleMoveShowcaseItem = async (itemId: string, direction: -1 | 1) => {
    const idx = showcaseItems.findIndex((i) => i.id === itemId);
    if (idx < 0) return;
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= showcaseItems.length) return;
    const nextOrdered = [...showcaseItems];
    const [moved] = nextOrdered.splice(idx, 1);
    nextOrdered.splice(swapIdx, 0, moved);
    await persistShowcaseOrder(nextOrdered);
  };

  const handleComposeWithItems = (targetItems: PocketItem[]) => {
    if (targetItems.length > 0) {
      targetItems.forEach((sel) => {
        upsertAscensionSelection(uid, resolvePocketAsset(sel), {
          destination: 'zine_image_plate',
          activeForGeneration: false,
        });
      });
      setAscensionSelections(getAscensionDrawerSelections(uid));
    }
    onComposeInStudio?.();
  };

  const handleSaveFolderToGoogleDrive = (targetFolder?: PocketFolder | null) => {
    const resolvedFolder =
      targetFolder !== undefined
        ? targetFolder
        : activeFolderId !== 'all'
          ? folders.find((f) => f.id === activeFolderId) || null
          : null;

    const folderItems = resolvedFolder
      ? items.filter((i) => i.folderId === resolvedFolder.id)
      : items;

    if (folderItems.length === 0) {
      setStatusNotice('Add at least one artifact before saving this folder to Google Drive.');
      return;
    }

    const folderLabel = resolvedFolder ? resolvedFolder.name : 'All Pocket Objects';
    const safeFolderSlug = sanitizeDriveFilename(folderLabel, 'Pocket');
    const exportedAt = new Date().toISOString();

    const markdownLines: string[] = [
      `# ${folderLabel}`,
      '',
      `Exported from Mimi Pocket on ${exportedAt}`,
      `Artifacts: ${folderItems.length}`,
      '',
      '---',
      '',
    ];

    const files: DriveUploadFileSpec[] = [];

    folderItems.forEach((item, idx) => {
      const c = item.content || {};
      const label =
        c.fileName ||
        c.zineTitle ||
        c.plateHeadline ||
        c.scriptHeadline ||
        c.editionTitle ||
        `Artifact ${idx + 1}`;
      markdownLines.push(`## ${idx + 1}. ${label}`);
      if (item.type) markdownLines.push(`- **Type:** ${item.type}`);
      if (c.tags && c.tags.length > 0) markdownLines.push(`- **Tags:** ${c.tags.join(', ')}`);
      if (c.sourceChamber) markdownLines.push(`- **Chamber:** ${c.sourceChamber}`);
      if (c.prompt) markdownLines.push(`- **Note / Prompt:** ${c.prompt}`);
      const textBody = c.textExcerpt || c.scriptBody || c.omenText || '';
      if (textBody) {
        markdownLines.push('', textBody.slice(0, 4000));
      }
      markdownLines.push('');

      // Attach visual/media blobs (up to 25 assets per batch)
      const mediaUrl = c.imageUrl || c.coverImageUrl || c.fileUrl || c.posterImageUrl;
      if (mediaUrl && files.length < 25) {
        const indexPrefix = String(idx + 1).padStart(2, '0');
        const safeTitle = sanitizeDriveFilename(label, `artifact-${indexPrefix}`).slice(0, 60);
        const mimeMatch = mediaUrl.match(/^data:([^;]+);base64,/i);
        const mimeType = c.mimeType || (mimeMatch ? mimeMatch[1] : 'image/png');
        const ext =
          mimeType.includes('jpeg') || mimeType.includes('jpg')
            ? 'jpg'
            : mimeType.includes('webp')
              ? 'webp'
              : mimeType.includes('gif')
                ? 'gif'
                : mimeType.includes('pdf')
                  ? 'pdf'
                  : 'png';

        files.push({
          name: `${indexPrefix}-${safeTitle}.${ext}`,
          mimeType,
          description: `Pocket artifact from ${folderLabel}`,
          optional: true,
          content: async () => {
            try {
              if (mediaUrl.startsWith('data:')) {
                const parsed = parseDataUrlToMediaPayload(mediaUrl, `${safeTitle}.${ext}`);
                const exactBytes = new Uint8Array(parsed.bytes.byteLength);
                exactBytes.set(parsed.bytes);
                return new Blob([exactBytes.buffer], { type: parsed.mimeType });
              }
              if (mediaUrl.startsWith('idb-audio://')) {
                return await loadLocalAudioBlob(mediaUrl);
              }
              const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
              const timer = controller ? setTimeout(() => controller.abort(), 15_000) : null;
              try {
                const resp = await fetch(mediaUrl, {
                  mode: mediaUrl.startsWith('blob:') || mediaUrl.startsWith('/') ? 'same-origin' : 'cors',
                  signal: controller?.signal,
                });
                if (!resp.ok) return null;
                return await resp.blob();
              } finally {
                if (timer) clearTimeout(timer);
              }
            } catch {
              return null;
            }
          },
        });
      }
    });

    const manifestPayload = {
      schema: 'mimi.pocket_folder_export.v1',
      exportedAt,
      folder: resolvedFolder
        ? { id: resolvedFolder.id, name: resolvedFolder.name, description: resolvedFolder.description }
        : { id: 'all', name: 'All Pocket Objects' },
      itemCount: folderItems.length,
      items: folderItems.map((item) => {
        const c = item.content || {};
        return {
          id: item.id,
          title:
            c.fileName ||
            c.zineTitle ||
            c.plateHeadline ||
            c.scriptHeadline ||
            c.editionTitle ||
            'Untitled',
          type: item.type,
          tags: c.tags || [],
          prompt: c.prompt || '',
          textExcerpt: c.textExcerpt || c.scriptBody || c.omenText || '',
          sourceChamber: c.sourceChamber || item.source || '',
          savedAt: item.savedAt,
          hasMediaAsset: Boolean(c.imageUrl || c.coverImageUrl || c.fileUrl),
        };
      }),
    };

    const batchFiles: DriveUploadFileSpec[] = [
      {
        name: `${safeFolderSlug}-dossier.md`,
        mimeType: 'text/markdown',
        content: markdownLines.join('\n'),
        description: `Archival Markdown dossier for Pocket folder ${folderLabel}`,
      },
      {
        name: `${safeFolderSlug}-index.json`,
        mimeType: 'application/json',
        content: JSON.stringify(manifestPayload, null, 2),
        description: `Structured JSON manifest for Pocket folder ${folderLabel}`,
      },
      ...files,
    ];

    openGoogleDriveSaveModal({
      title: `Save "${folderLabel}" to Google Drive`,
      description: `Exports a structured dossier, JSON index, and ${files.length} attached media ${
        files.length === 1 ? 'asset' : 'assets'
      } into Google Drive.`,
      defaultSubfolderPath: ['Mimi Archive', 'Pocket', safeFolderSlug],
      files: batchFiles,
      onSaved: (res) => {
        setStatusNotice(
          `Saved "${folderLabel}" (${res.uploadedFiles.length} files) to Google Drive folder "${res.folderName}".`
        );
      },
      postSaveLocalCleanup:
        folderItems.length > 0
          ? {
              label: `Delete backed-up items from Pocket (${folderItems.length})`,
              description: `Free up space in Mimi now that "${folderLabel}" is backed up to Google Drive.`,
              confirmButtonLabel: `Remove ${folderItems.length} from Pocket`,
              itemCount: folderItems.length,
              onDeleteLocal: async () => {
                const idsToRemove = folderItems.map((item) => item.id);
                for (const id of idsToRemove) {
                  await deleteFromPocket(uid, id);
                }
                const removedSet = new Set(idsToRemove);
                setItems((prev) => prev.filter((item) => !removedSet.has(item.id)));
                setSelectedItemIds((prev) => {
                  const next = new Set(prev);
                  idsToRemove.forEach((id) => next.delete(id));
                  return next;
                });
                if (inspectedItemId && removedSet.has(inspectedItemId)) {
                  setInspectedItemId(null);
                }
                setStatusNotice(
                  `Removed ${idsToRemove.length} backed-up ${
                    idsToRemove.length === 1 ? 'item' : 'items'
                  } from Pocket.`
                );
              },
            }
          : undefined,
    });
  };

  const handleToggleItemAnchorImpl = async (item: PocketItem, anchorId: string) => {
    const current = item.anchorIds || [];
    const next = current.includes(anchorId)
      ? current.filter((t: string) => t !== anchorId)
      : [...current, anchorId];
    const updated = await updateCompletePocket(uid, item.id, { anchorIds: next });
    setItems(updated);
  };

  const handleDeleteImpl = async (id: string) => {
    await deleteFromPocket(uid, id);
    setItems((prev) => prev.filter((i) => i.id !== id));
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (inspectedItemId === id) {
      setInspectedItemId(null);
    }
    setPendingDeleteItemId(null);
    setStatusNotice('Removed artifact from Pocket.');
  };

  const handleOpenSavedZine = async (zineId?: string) => {
    if (!zineId) {
      setSaveError('This referenced edition is unavailable. No other edition has been substituted.');
      return;
    }
    const existingMatch = knownZines.find((z) => z.id === zineId);
    if (existingMatch) {
      onSelectZine(existingMatch);
      return;
    }
    const refreshed = await refreshKnownZines();
    const found = refreshed.find((z) => z.id === zineId);
    if (found) {
      onSelectZine(found);
      return;
    }
    setSaveError('This referenced edition is unavailable. No other edition has been substituted.');
  };

  const handleSaveZineFromStickyNote = async (note: ZineAnnotation) => {
    if (!note.zineId) return;
    setSavingStickyZineIds((prev) => {
      const next = new Set(prev);
      next.add(note.zineId);
      return next;
    });
    setSaveError('');
    try {
      let resolvedZine = knownZines.find((z) => z.id === note.zineId) || null;
      if (!resolvedZine) {
        const allZines = await refreshKnownZines();
        resolvedZine = allZines.find((z) => z.id === note.zineId) || null;
      }
      const cardContent = buildPocketZineCardFromStickyNote(note, resolvedZine);
      const savedItemId = await addToPocket(uid, 'zine_card', cardContent, {
        folderId: activeFolderId !== 'all' ? activeFolderId : undefined,
      });

      const refreshedItems = await fetchPocketItems(uid);
      setItems(refreshedItems);

      const linkedItemId =
        savedItemId ||
        refreshedItems.find(
          (i) => i.type === 'zine_card' && i.content?.zineId === note.zineId
        )?.id;

      if (linkedItemId) {
        const sameZineNotes = stickyNotes.filter((n) => n.zineId === note.zineId);
        await Promise.all(
          sameZineNotes.map((n) => linkStickyNoteToPocketItem(n.id, linkedItemId))
        );
        setStickyNotes(getAllStickyNotesSync());
      }

      setStatusNotice(
        `Saved "${cardContent.zineTitle || 'Edition'}" to Pocket and linked its sticky notes.`
      );
    } catch (err) {
      reportError(err);
    } finally {
      setSavingStickyZineIds((prev) => {
        const next = new Set(prev);
        next.delete(note.zineId);
        return next;
      });
    }
  };

  const handleInspectLinkedPocketItem = (pocketItemId: string) => {
    setFilter('all');
    setActiveFolderId('all');
    setFocusedStickyZineId(null);
    setInspectedItemId(pocketItemId);
  };

  const handleOpenStickyNotesForZine = (zineId: string) => {
    setInspectedItemId(null);
    setFilter('sticky_notes');
    setFocusedStickyZineId(zineId);
  };

  const handleDeleteStickyNote = async (noteId: string) => {
    await removeStickyNote(noteId);
    setStickyNotes((prev) => prev.filter((n) => n.id !== noteId));
    setStatusNotice('Removed sticky note.');
  };

  const handleCirculatePocketZine = async (item: PocketItem) => {
    const all = await fetchUserZines(uid);
    const found = all.find((z) => z.id === item.content.zineId) || {
      id: item.content.zineId || `pocket_zine_${item.id}`,
      userId: uid,
      userHandle: profile?.handle || 'subject_01',
      title: item.content.zineTitle || 'Pocket Draft Issue',
      tone: item.content.zineTone || 'Cryptic',
      timestamp: item.savedAt,
      likes: 0,
      content: {
        title: item.content.zineTitle || 'Pocket Draft Issue',
        culturalContext: item.content.metaphor || 'Curated draft from Pocket.',
        pages: [],
        visualPalette: item.content.colors || [],
      },
    };
    setCirculatePocketZine(found as ZineMetadata);
  };

  const { totalIndexed } = calculatePocketCapacity(items.length);
  const displayedItems = filteredItems.slice(0, visibleCount);
  const hasActiveFilter = Boolean(searchQuery.trim() || filter !== 'all' || activeFolderId !== 'all');

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3" role="status">
        {saveError && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{saveError}</p>}
        <Loader2 className="animate-spin text-nous-subtle" size={24} />
        <span className="font-mono text-xs text-nous-subtle">Loading Pocket archive…</span>
      </div>
    );
  }

  const activeFolderName =
    activeFolderId === 'all'
      ? 'All Artifacts'
      : folders.find((f) => f.id === activeFolderId)?.name || 'Active Folder';

  const renderInspectorBody = (item: PocketItem) => {
    const desc = describePocketArtifact(item);
    const canonicalRef = resolvePocketAsset(item);
    const stagedSelection = ascensionSelections.find(
      (s) => s.objectId === item.id && s.sourceCollection === 'pocket'
    );
    const itemPassport = buildReferencePassport({
      asset: canonicalRef,
      role: stagedSelection?.role || canonicalRef.suggestedRole,
      roleAssignmentOrigin: stagedSelection?.roleAssignmentOrigin || 'suggested',
      referenceCategory: stagedSelection?.referenceCategory || canonicalRef.suggestedCategory,
      activeForGeneration: stagedSelection?.activeForGeneration ?? false,
      translationMode: canonicalRef.hasRealVisualMedia ? 'translation' : 'interpretation',
      preserveDirectives: stagedSelection?.preserveDirectives,
      excludeDirectives: stagedSelection?.excludeDirectives,
      destinationType: 'ZineImagePlate',
    });
    const folderName = item.folderId
      ? folders.find((f) => f.id === item.folderId)?.name || 'Folder'
      : 'Unfiled (All Artifacts)';
    const isConfirmingDelete = pendingDeleteItemId === item.id;

    const contextualActions = [
      {
        id: 'compose',
        label: 'Compose in Studio',
        subtitle: 'Use this reference in an edition',
        icon: PenTool,
        onClick: () => {
          handleReferenceInAscension(item);
          if (onComposeInStudio) {
            onComposeInStudio();
          }
        },
      },
      {
        id: 'darkroom',
        label: 'Develop in Darkroom',
        subtitle: 'Create a visual derivative',
        icon: ImageIcon,
        onClick: () => {
          if (onDevelopInDarkroom) {
            onDevelopInDarkroom(item);
          } else {
            setStatusNotice('Open The Darkroom from the navigation bar to develop visual derivatives.');
          }
        },
      },
      {
        id: 'tailor',
        label: 'Calibrate with Tailor',
        subtitle: 'Evaluate the associated preferences',
        icon: Sliders,
        onClick: () => {
          if (onCalibrateInTailor) {
            onCalibrateInTailor(item);
          } else {
            setStatusNotice('Open The Tailor to calibrate preferences associated with this reference.');
          }
        },
      },
      {
        id: 'provenance',
        label: 'Inspect provenance',
        subtitle: 'View source, permissions and lineage',
        icon: Info,
        onClick: () => setShowInspectorPassport((prev) => !prev),
      },
    ];

    return (
      <div className="space-y-5">
        {/* Compact Contextual Object Header */}
        <div className="flex items-start gap-3.5 border-b border-nous-border pb-4">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border border-nous-border bg-nous-panel shrink-0 flex items-center justify-center">
            {item.type === 'image' && item.content.imageUrl ? (
              <ResilientImage
                src={item.content.imageUrl}
                fileName={item.content.fileName}
                mimeType={item.content.mimeType}
                alt={desc.title}
                className="w-full h-full object-cover"
                onRepaired={(repaired) => void handleRepairPocketImage(item, repaired)}
              />
            ) : item.type === 'video' && item.content.posterImageUrl ? (
              <img
                src={item.content.posterImageUrl}
                alt={desc.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : item.type === 'video' ? (
              <Film size={20} className="text-[#0D7A53] dark:text-emerald-400" aria-hidden="true" />
            ) : item.type === 'audio' ? (
              <Music size={20} className="text-[#0D7A53] dark:text-emerald-400" aria-hidden="true" />
            ) : item.type === 'file' ? (
              <FileIcon size={20} className="text-[#0D7A53] dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Layers size={20} className="text-nous-subtle" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 block">
              POCKET / {desc.artifactTypeLabel.toUpperCase()}
            </span>
            <h3 className="font-serif italic text-xl text-nous-text leading-snug break-words">
              {desc.title}
            </h3>
            <p className="font-sans text-xs text-nous-subtle truncate">
              {desc.originLabel} · {folderName}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="px-2 py-0.5 rounded-full bg-nous-panel border border-nous-border font-mono text-[10px] text-nous-text">
                Private
              </span>
              <span className="font-sans text-[11px] text-nous-subtle">
                {desc.provenanceLabel}
              </span>
            </div>
          </div>
          <button
            ref={inspectorCloseBtnRef}
            type="button"
            onClick={closeInspector}
            aria-label="Close artifact inspector"
            className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 rounded-full flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-nous-panel transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Structured Contextual Object Menu */}
        <div
          data-testid="pocket-contextual-object-menu"
          className="divide-y divide-nous-border/70 border-b border-nous-border pb-2"
        >
          {contextualActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                data-testid={`pocket-object-action-${action.id}`}
                onClick={action.onClick}
                className="w-full py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-nous-panel/70 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-nous-panel border border-nous-border flex items-center justify-center text-nous-text shrink-0 group-hover:border-[#109E6C]/50">
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-sans text-sm font-semibold text-nous-text leading-tight">
                      {action.label}
                    </div>
                    <div className="font-sans text-xs text-nous-subtle leading-snug">
                      {action.subtitle}
                    </div>
                  </div>
                </div>
                <ChevronRight
                  size={15}
                  className="text-nous-subtle group-hover:text-nous-text shrink-0 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        {/* Visual, video, audio, or document preview */}
        {item.type === 'image' && (
          <div className="rounded-2xl overflow-hidden border border-nous-border bg-nous-panel">
            {item.content.imageUrl ? (
              <ResilientImage
                src={item.content.imageUrl}
                fileName={item.content.fileName}
                mimeType={item.content.mimeType}
                alt={desc.title}
                fallbackLabel="Media file unavailable. No substitute artwork is shown."
                className="w-full max-h-56 object-cover"
                onRepaired={(repaired) => void handleRepairPocketImage(item, repaired)}
              />
            ) : (
              <div className="p-6 flex flex-col items-center justify-center text-center gap-2 text-nous-subtle">
                <ImageOff size={22} aria-hidden="true" />
                <p className="font-sans text-xs">
                  Media file unavailable. No substitute artwork is shown.
                </p>
              </div>
            )}
          </div>
        )}

        {item.type === 'video' && (
          <div className="rounded-2xl overflow-hidden border border-nous-border bg-black space-y-2">
            {item.content.videoUrl ? (
              <video
                src={item.content.videoUrl}
                poster={item.content.posterImageUrl}
                controls
                playsInline
                preload="metadata"
                className="w-full max-h-64 bg-black"
              />
            ) : (
              <div className="p-6 flex flex-col items-center justify-center text-center gap-2 text-nous-subtle bg-nous-panel">
                <Film size={22} aria-hidden="true" />
                <p className="font-sans text-xs">Video file unavailable.</p>
              </div>
            )}
            {item.content.videoUrl && (
              <div className="px-3 pb-2.5 flex items-center justify-between gap-2 bg-nous-panel text-xs text-nous-subtle">
                <span className="font-mono text-[11px] tabular-nums truncate">
                  {[
                    item.content.fileName,
                    formatMediaDuration(item.content.duration),
                    formatPocketFileSize(item.content.fileSize),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <a
                  href={item.content.videoUrl}
                  download={item.content.fileName || `${desc.title}.mp4`}
                  className="inline-flex items-center gap-1 font-sans text-xs font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
                >
                  <Download size={12} aria-hidden="true" />
                  <span>Download</span>
                </a>
              </div>
            )}
          </div>
        )}

        {item.type === 'audio' && (
          <div className="p-4 rounded-2xl border border-nous-border bg-nous-panel space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Music size={15} className="text-[#0D7A53] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span className="font-sans text-xs font-medium text-nous-text truncate">
                  {item.content.fileName || desc.title}
                </span>
              </div>
              <span className="font-mono text-[11px] text-nous-subtle tabular-nums shrink-0">
                {[
                  formatMediaDuration(item.content.duration),
                  formatPocketFileSize(item.content.fileSize),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
            {item.content.audioUrl ? (
              <>
                <audio
                  src={resolveMediaBlobUrl(item.content.audioUrl) || undefined}
                  controls
                  preload="metadata"
                  className="w-full"
                />
                <div className="flex justify-end">
                  <a
                    href={resolveMediaBlobUrl(item.content.audioUrl)}
                    download={item.content.fileName || `${desc.title}.mp3`}
                    className="inline-flex items-center gap-1 font-sans text-xs font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    <Download size={12} aria-hidden="true" />
                    <span>Download audio</span>
                  </a>
                </div>
              </>
            ) : (
              <p className="font-sans text-xs text-nous-subtle">Audio file unavailable.</p>
            )}
          </div>
        )}

        {item.type === 'file' && (
          <div className="p-4 rounded-2xl border border-nous-border bg-nous-panel space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileIcon size={16} className="text-[#0D7A53] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-sans text-xs font-semibold text-nous-text truncate">
                    {item.content.fileName || desc.title}
                  </p>
                  <p className="font-mono text-[11px] text-nous-subtle tabular-nums">
                    {[item.content.mimeType, formatPocketFileSize(item.content.fileSize)]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </div>
              {item.content.fileUrl && (
                <a
                  href={item.content.fileUrl}
                  download={item.content.fileName || desc.title}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] font-sans text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                >
                  <Download size={12} aria-hidden="true" />
                  <span>Download</span>
                </a>
              )}
            </div>
            {item.content.textExcerpt && (
              <pre className="p-3 rounded-xl bg-nous-base border border-nous-border/80 font-mono text-[11px] text-nous-text whitespace-pre-wrap max-h-48 overflow-y-auto leading-relaxed">
                {item.content.textExcerpt}
              </pre>
            )}
            {item.content.fileUrl &&
              item.content.mimeType === 'application/pdf' && (
                <iframe
                  title={item.content.fileName || desc.title}
                  src={item.content.fileUrl}
                  className="w-full h-56 rounded-xl border border-nous-border bg-white"
                />
              )}
          </div>
        )}

        {/* Excerpt / Notes */}
        {desc.excerpt && (
          <div className="space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-nous-subtle block">
              Recorded Note
            </span>
            <p className="font-serif italic text-base text-nous-text leading-relaxed">
              “{desc.excerpt}”
            </p>
          </div>
        )}

        {/* Provenance, Origin, Storage & Permission Ledger */}
        <dl className="divide-y divide-nous-border border-y border-nous-border text-xs">
          <div className="py-2.5 flex items-baseline justify-between gap-3">
            <dt className="font-mono text-[11px] text-nous-subtle shrink-0">Artifact ID</dt>
            <dd className="font-mono text-[11px] text-nous-text truncate">{item.id}</dd>
          </div>
          <div className="py-2.5 flex items-baseline justify-between gap-3">
            <dt className="font-mono text-[11px] text-nous-subtle shrink-0">Origin</dt>
            <dd className="font-sans text-xs text-nous-text text-right">{desc.originLabel}</dd>
          </div>
          <div className="py-2.5 flex items-baseline justify-between gap-3">
            <dt className="font-mono text-[11px] text-nous-subtle shrink-0">Provenance</dt>
            <dd className="font-sans text-xs text-nous-text text-right">{desc.provenanceLabel}</dd>
          </div>
          <div className="py-2.5 flex items-baseline justify-between gap-3">
            <dt className="font-mono text-[11px] text-nous-subtle shrink-0">Storage State</dt>
            <dd className="font-sans text-xs text-nous-text text-right">{desc.storageStateLabel}</dd>
          </div>
          <div className="py-2.5 flex items-baseline justify-between gap-3">
            <dt className="font-mono text-[11px] text-nous-subtle shrink-0">Media Custody</dt>
            <dd className="font-sans text-xs text-nous-text text-right">{desc.mediaStatusLabel}</dd>
          </div>
          <div className="py-2.5 flex items-baseline justify-between gap-3">
            <dt className="font-mono text-[11px] text-nous-subtle shrink-0">Saved</dt>
            <dd className="font-mono text-[11px] text-nous-text text-right tabular-nums">
              {new Date(item.savedAt).toLocaleString()}
            </dd>
          </div>
        </dl>

        {/* Reference & Permission Boundary */}
        <div className="p-3.5 rounded-2xl bg-nous-panel border border-nous-border space-y-1.5">
          <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-nous-text font-semibold">
            <Lock size={12} className="text-[#0D7A53] dark:text-emerald-400" aria-hidden="true" />
            <span>Reference &amp; Permission Boundary</span>
          </div>
          <p className="font-sans text-xs text-nous-subtle leading-relaxed">
            {desc.permissionNotice}
          </p>
        </div>

        {/* Folder Organization */}
        <div className="space-y-1.5">
          <label
            htmlFor={`inspector-folder-${item.id}`}
            className="font-mono text-[11px] uppercase tracking-wider text-nous-subtle block"
          >
            Folder ({folderName})
          </label>
          <select
            id={`inspector-folder-${item.id}`}
            aria-label={`Assign folder for item ${item.id}`}
            value={item.folderId || ''}
            onChange={(e) =>
              handleAssignFolder(item.id, e.target.value ? e.target.value : undefined)
            }
            className="w-full min-h-[44px] rounded-xl bg-nous-panel border border-nous-border px-3 py-2 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
          >
            <option value="">Unfiled (All Artifacts)</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        {/* Semantic Anchors */}
        {anchors.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-nous-subtle">
              <Tag size={12} aria-hidden="true" />
              <span>Semantic Anchors</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {anchors.map((a) => {
                const attached = (item.anchorIds || []).includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    aria-pressed={attached}
                    onClick={() => handleToggleItemAnchor(item, a.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-full font-mono text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer ${
                      attached
                        ? 'bg-[#109E6C] text-white'
                        : 'bg-nous-panel border border-nous-border text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {attached && <Check size={11} aria-hidden="true" />}
                    <span>{a.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Downstream Actions */}
        <div className="pt-3 border-t border-nous-border space-y-2.5">
          {/* Canonical Visual Reference Translation Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="pocket-reference-in-ascension"
              onClick={() => handleReferenceInAscension(item)}
              className="flex-1 min-h-[44px] px-4 py-2 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Layers size={13} aria-hidden="true" />
              <span>
                {stagedSelection ? 'Open in Ascension Drawer' : 'Reference in Ascension'}
              </span>
            </button>
            <button
              type="button"
              data-testid="pocket-toggle-reference-passport"
              onClick={() => setShowInspectorPassport((prev) => !prev)}
              className="min-h-[44px] px-3.5 py-2 rounded-full border border-nous-border bg-nous-panel text-nous-text hover:border-[#109E6C] font-mono text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Eye size={13} aria-hidden="true" />
              <span>{showInspectorPassport ? 'Hide Passport' : 'Passport'}</span>
            </button>
          </div>

          {showInspectorPassport && (
            <ReferencePassportPanel
              passport={itemPassport}
              mediaUrl={canonicalRef.mediaUrl}
              compact
              onClose={() => setShowInspectorPassport(false)}
            />
          )}

          {desc.canReopenEdition && (
            <button
              type="button"
              onClick={() => handleOpenSavedZine(item.content.zineId)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-full bg-nous-text text-nous-base font-sans text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              Re-open Saved Edition
            </button>
          )}

          {(() => {
            const linkedNotes = getStickyNotesForPocketItem(item, stickyNotes);
            const targetZineId = item.content?.zineId || item.content?.editionId;
            if (linkedNotes.length === 0) return null;
            return (
              <div
                data-testid="pocket-inspector-linked-sticky-notes"
                className="p-3.5 rounded-2xl border border-nous-border bg-nous-panel/70 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-text inline-flex items-center gap-1.5">
                    <StickyNote size={12} className="text-[#109E6C]" aria-hidden="true" />
                    <span>
                      Linked Sticky Notes ({linkedNotes.length})
                    </span>
                  </span>
                  {targetZineId && (
                    <button
                      type="button"
                      onClick={() => handleOpenStickyNotesForZine(targetZineId)}
                      className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  )}
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                  {linkedNotes.slice(0, 4).map((note) => (
                    <div
                      key={note.id}
                      className="p-2.5 rounded-xl border border-nous-border/70 bg-nous-surface text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                        <span>{note.type}</span>
                        <span>@{note.authorHandle.replace(/^@/, '')}</span>
                      </div>
                      {note.targetQuote && (
                        <p className="font-serif italic text-[11px] text-nous-subtle line-clamp-2">
                          “{note.targetQuote}”
                        </p>
                      )}
                      {note.content && (
                        <p className="font-sans text-xs text-nous-text line-clamp-3">
                          {note.content}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
          <div className="flex flex-wrap items-center gap-2">
            {onComposeInStudio && (
              <button
                type="button"
                onClick={onComposeInStudio}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-full border border-nous-border bg-nous-panel text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] transition-colors cursor-pointer"
              >
                Compose with Pocket →
              </button>
            )}
            {desc.canCirculateEdition && (
              <button
                type="button"
                onClick={() => handleCirculatePocketZine(item)}
                className="min-h-[44px] px-4 py-2 rounded-full bg-[#109E6C] text-white font-sans text-xs font-semibold hover:bg-[#0D7A53] transition-colors cursor-pointer"
              >
                Circulate ↗
              </button>
            )}
            <button
              type="button"
              data-testid="pocket-share-9x16-btn"
              onClick={() =>
                openSocialShareCard9x16(
                  buildPocketSocialShareSpec(item, {
                    title: desc.title,
                    subtitle: desc.artifactTypeLabel,
                    imageUrl: canonicalRef.mediaUrl,
                  })
                )
              }
              className="min-h-[44px] px-4 py-2 rounded-full border border-[#109E6C]/45 bg-[#FAF8F5] dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] font-mono text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Generate 9:16 Social Share Card for this Pocket fragment"
            >
              <Smartphone size={13} aria-hidden="true" />
              <span>9:16 Card</span>
            </button>
          </div>

          {!isConfirmingDelete ? (
            <button
              type="button"
              onClick={() => setPendingDeleteItemId(item.id)}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-nous-border text-xs font-sans text-nous-subtle hover:text-rose-600 hover:border-rose-400/60 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={13} aria-hidden="true" />
              <span>Remove from Pocket</span>
            </button>
          ) : (
            <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 space-y-2">
              <p className="text-xs font-sans text-rose-800 dark:text-rose-200">
                Remove this artifact from your local Pocket archive?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-600 text-white font-sans text-xs font-semibold hover:bg-rose-700 cursor-pointer"
                >
                  Confirm Remove
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDeleteItemId(null)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-nous-border bg-nous-surface text-nous-text font-sans text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="space-y-6 sm:space-y-8 relative"
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          setIsDragOverPocket(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setIsDragOverPocket(false);
      }}
      onDrop={(e) => {
        if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
          e.preventDefault();
          setIsDragOverPocket(false);
          void handleUploadFilesToPocket(e.dataTransfer.files, { stageInAscension: true });
        }
      }}
    >
      {/* Hidden Multi-File Picker routed through Ascension Desk intake */}
      <input
        ref={pocketUploadInputRef}
        data-testid="pocket-upload-file-input"
        type="file"
        multiple
        accept={POCKET_UPLOAD_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const files = e.target.files;
          if (files && files.length > 0) {
            void handleUploadFilesToPocket(files, { stageInAscension: true });
          }
          e.target.value = '';
        }}
      />

      {/* Active Drag-and-Drop Overlay */}
      {isDragOverPocket && (
        <div
          aria-live="polite"
          className="fixed inset-4 z-40 rounded-3xl border-2 border-dashed border-[#109E6C] bg-nous-surface/95 backdrop-blur-xs flex flex-col items-center justify-center text-center p-8 gap-3 pointer-events-none shadow-2xl"
        >
          <Upload size={32} className="text-[#109E6C]" aria-hidden="true" />
          <p className="font-serif italic text-3xl text-nous-text">
            Drop files into Ascension Desk
          </p>
          <p className="font-sans text-sm text-nous-subtle">
            Assets save into {activeFolderId === 'all' ? 'The Pocket' : activeFolderName} and stage automatically in the Ascension Desk.
          </p>
        </div>
      )}

      {/* Mimi Intuition — Subtle Pocket Observation (max 1 per session, respects silence & preferences) */}
      {pocketSuggestions.suggestions[0] && (
        <MimiObservationCard
          suggestion={pocketSuggestions.suggestions[0]}
          compact
          onInspectEvidence={pocketSuggestions.openEvidenceDrawer}
          onFeedback={(action, details) => {
            void pocketSuggestions.submitFeedback({
              suggestion: pocketSuggestions.suggestions[0],
              action,
              correctedText: details?.correctedText,
              correctedScope: details?.correctedScope,
              note: details?.note,
            });
          }}
        />
      )}

      <SuggestionEvidenceDrawer
        ownerId={pocketSuggestions.ownerId}
        isOpen={Boolean(pocketSuggestions.inspectingTarget)}
        observation={pocketSuggestions.inspectingTarget?.observation}
        suggestion={pocketSuggestions.inspectingTarget?.suggestion}
        mios={pocketSuggestions.workspaceData.mios}
        pocketItems={pocketSuggestions.workspaceData.pocketItems}
        zines={pocketSuggestions.workspaceData.zines}
        tasteNodes={pocketSuggestions.workspaceData.tasteNodes}
        onClose={pocketSuggestions.closeEvidenceDrawer}
        onFeedback={
          pocketSuggestions.inspectingTarget?.suggestion
            ? (action, details) => {
                void pocketSuggestions.submitFeedback({
                  suggestion: pocketSuggestions.inspectingTarget!.suggestion!,
                  action,
                  correctedText: details?.correctedText,
                  correctedScope: details?.correctedScope,
                  note: details?.note,
                });
              }
            : undefined
        }
      />

      {/* Actionable Save Error or Status Notice */}
      {saveError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200 text-xs font-sans flex items-center justify-between gap-3"
        >
          <span>{saveError}</span>
          <button
            type="button"
            onClick={() => setSaveError('')}
            aria-label="Dismiss error"
            className="p-1 rounded-lg hover:bg-rose-500/15 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {statusNotice && (
        <div
          role="status"
          className="px-4 py-3 rounded-2xl border border-[#109E6C]/40 bg-[#E6F7F0] dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300 text-xs font-sans flex items-center justify-between gap-3"
        >
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            aria-label="Dismiss notice"
            className="p-1 rounded-lg hover:bg-[#109E6C]/15 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Cabinet Orientation Header (POCKET / ALL REFERENCES) */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-5 border-b border-nous-border pb-6">
        <div className="space-y-2 max-w-2xl">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-400 font-semibold block">
            POCKET / ALL REFERENCES
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif italic text-4xl sm:text-[42px] text-nous-text leading-none">
              The Pocket
            </h1>
            <span className="font-mono text-xs text-nous-subtle tabular-nums">
              {totalIndexed} {totalIndexed === 1 ? 'artifact' : 'artifacts'} · {folders.length}{' '}
              {folders.length === 1 ? 'folder' : 'folders'}
              {showcaseItems.length > 0 ? ` · ${showcaseItems.length} showcased` : ''}
            </span>
          </div>
          <p className="font-sans text-sm text-nous-subtle leading-relaxed">
            Curate your most-reached-for specimens into the showcase below, or drop incoming assets onto the Ascension Desk.
          </p>
        </div>

        {/* Header White Space: Ascension Desk Intake Dropzone + Quiet Archive Utilities */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Ascension Desk: Drag-and-drop intake surface + compact '+' local upload trigger */}
          <div
            data-testid="pocket-ascension-desk-dock"
            onDragOver={(e) => {
              const hasFiles = e.dataTransfer?.types?.includes('Files');
              const hasPocketCard = e.dataTransfer?.types?.includes('application/x-mimi-pocket-item');
              if (!hasFiles && !hasPocketCard) return;
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = 'copy';
              if (!isDragOverAscensionDock) setIsDragOverAscensionDock(true);
            }}
            onDragLeave={(e) => {
              if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
              setIsDragOverAscensionDock(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragOverAscensionDock(false);
              if (e.dataTransfer?.files?.length) {
                void handleUploadFilesToPocket(e.dataTransfer.files, { stageInAscension: true });
                return;
              }
              const draggedId = e.dataTransfer?.getData('application/x-mimi-pocket-item');
              if (draggedId) {
                const match = items.find((i) => i.id === draggedId);
                if (match) {
                  upsertAscensionSelection(uid, resolvePocketAsset(match), {
                    destination: 'zine_image_plate',
                    activeForGeneration: false,
                  });
                  setAscensionSelections(getAscensionDrawerSelections(uid));
                  setStatusNotice(
                    `Staged “${describePocketArtifact(match).title}” on the Ascension Desk.`
                  );
                }
              }
            }}
            className={`min-h-[44px] pl-3.5 pr-1.5 py-1 rounded-xl border border-dashed flex items-center gap-2.5 transition-colors ${
              isDragOverAscensionDock
                ? 'border-[#109E6C] bg-[#109E6C]/14 text-[#0D7A53] dark:text-emerald-300'
                : 'border-nous-border hover:border-[#109E6C]/70 bg-nous-surface text-nous-text'
            }`}
          >
            <button
              type="button"
              data-testid="pocket-open-ascension-drawer"
              onClick={() => {
                setAscensionFocusObjectId(null);
                setShowAscensionDrawer(true);
              }}
              className="flex items-center gap-2 text-left cursor-pointer py-1 whitespace-nowrap"
            >
              {isUploadingFiles ? (
                <Loader2 size={14} className="animate-spin text-[#109E6C] shrink-0" aria-hidden="true" />
              ) : (
                <Layers size={14} className="text-[#0D7A53] dark:text-emerald-400 shrink-0" aria-hidden="true" />
              )}
              <span className="font-sans text-xs font-medium text-nous-text">
                {isUploadingFiles
                  ? uploadProgressLabel || 'Ingesting…'
                  : isDragOverAscensionDock
                    ? 'Drop to stage'
                    : 'Ascension Desk'}
              </span>
              <span className="font-mono text-[11px] text-nous-subtle tabular-nums">
                {ascensionSelections.length}
              </span>
            </button>
            <button
              type="button"
              data-testid="pocket-ascension-plus-upload-btn"
              disabled={isUploadingFiles}
              onClick={(e) => {
                e.stopPropagation();
                pocketUploadInputRef.current?.click();
              }}
              aria-label="Add files to Ascension Desk"
              title="Add files or clippings via Ascension Desk"
              className="w-8 h-8 rounded-lg border border-nous-border bg-nous-base hover:border-[#109E6C] hover:bg-[#109E6C] hover:text-white text-nous-text flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-45"
            >
              <Plus size={14} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            data-testid="pocket-save-folder-drive-btn"
            disabled={items.length === 0}
            onClick={() => handleSaveFolderToGoogleDrive()}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-45"
          >
            <HardDrive size={13} className="text-[#0D7A53] dark:text-emerald-400" aria-hidden="true" />
            <span>{activeFolderId !== 'all' ? 'Save Folder' : 'Save to Drive'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleRunRefraction()}
            disabled={isCalibrating || items.length === 0}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-45"
          >
            {isCalibrating ? (
              <>
                <Loader2 size={13} className="animate-spin text-[#109E6C]" />
                <span>Refracting…</span>
              </>
            ) : (
              <>
                <Sparkles size={13} className="text-[#109E6C]" />
                <span>Refract</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Trophy Case: Pinned Most-Reached-For Showcase Strip (Drag-and-Drop + Manual Ordering) */}
      <section
        aria-label="Trophy Case pinned showcase"
        data-testid="pocket-trophy-case-showcase"
        onDragOver={(e) => {
          if (!e.dataTransfer?.types?.includes('application/x-mimi-pocket-item')) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (!isDragOverShowcase) setIsDragOverShowcase(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
          setIsDragOverShowcase(false);
          setShowcaseDragOverItemId(null);
        }}
        onDrop={(e) => {
          const draggedId = e.dataTransfer?.getData('application/x-mimi-pocket-item');
          setIsDragOverShowcase(false);
          setShowcaseDragOverItemId(null);
          if (!draggedId) return;
          e.preventDefault();
          void handleDropIntoShowcase(draggedId, null);
        }}
        className={`rounded-2xl border transition-colors p-4 sm:p-5 space-y-3 ${
          isDragOverShowcase
            ? 'border-[#109E6C] bg-[#109E6C]/8'
            : 'border-nous-border/80 bg-nous-surface/70'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2.5 min-w-0">
            <h2 className="font-serif italic text-xl text-nous-text leading-none">
              Trophy Case
            </h2>
            <span className="font-mono text-[11px] text-nous-subtle tabular-nums">
              {showcaseItems.length === 0
                ? 'Most reached for · Drag any Pocket card here'
                : `${showcaseItems.length} pinned · Drag to reorder`}
            </span>
          </div>

          {showcaseItems.length > 0 && onComposeInStudio && (
            <button
              type="button"
              data-testid="pocket-compose-showcase-btn"
              onClick={() => handleComposeWithItems(showcaseItems)}
              className="font-sans text-xs font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              Compose with Trophy Case →
            </button>
          )}
        </div>

        {showcaseItems.length === 0 ? (
          <div
            className={`py-4 px-4 rounded-xl border border-dashed text-center transition-colors ${
              isDragOverShowcase
                ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300'
                : 'border-nous-border/70 bg-nous-base/40 text-nous-subtle'
            }`}
          >
            <p className="font-sans text-xs">
              {isDragOverShowcase
                ? 'Release to pin this piece into your Trophy Case showcase'
                : 'Drag your go-to references here—or tap the star on any card below—to keep them visible at the top of Pocket.'}
            </p>
          </div>
        ) : (
          <div className="flex items-stretch gap-3 overflow-x-auto pb-1 -mx-1 px-1">
            {showcaseItems.map((item, idx) => {
              const desc = describePocketArtifact(item);
              const thumb =
                item.content.imageUrl ||
                item.content.coverImageUrl ||
                item.content.posterImageUrl;
              const isDropTarget = showcaseDragOverItemId === item.id;

              return (
                <div
                  key={item.id}
                  draggable
                  data-testid={`pocket-showcase-card-${item.id}`}
                  onDragStart={(e) => {
                    setDraggingPocketItemId(item.id);
                    e.dataTransfer.setData('application/x-mimi-pocket-item', item.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => {
                    setDraggingPocketItemId(null);
                    setIsDragOverShowcase(false);
                    setShowcaseDragOverItemId(null);
                  }}
                  onDragOver={(e) => {
                    if (!e.dataTransfer?.types?.includes('application/x-mimi-pocket-item')) return;
                    e.preventDefault();
                    e.stopPropagation();
                    if (showcaseDragOverItemId !== item.id) {
                      setShowcaseDragOverItemId(item.id);
                    }
                  }}
                  onDrop={(e) => {
                    const draggedId = e.dataTransfer?.getData('application/x-mimi-pocket-item');
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDragOverShowcase(false);
                    setShowcaseDragOverItemId(null);
                    if (draggedId && draggedId !== item.id) {
                      void handleDropIntoShowcase(draggedId, item.id);
                    }
                  }}
                  className={`group relative w-[200px] sm:w-[216px] shrink-0 rounded-xl border bg-nous-base/90 p-2.5 flex items-center gap-2.5 transition-all cursor-grab active:cursor-grabbing ${
                    isDropTarget
                      ? 'border-[#109E6C] ring-2 ring-[#109E6C]/40'
                      : inspectedItemId === item.id
                        ? 'border-[#109E6C]'
                        : 'border-nous-border hover:border-nous-text/50'
                  }`}
                >
                  {/* Thumbnail or Archival Swatch */}
                  <button
                    type="button"
                    onClick={() => setInspectedItemId(item.id)}
                    aria-label={`Inspect showcased item ${desc.title}`}
                    className="w-12 h-12 rounded-lg overflow-hidden border border-nous-border/70 bg-nous-panel shrink-0 flex items-center justify-center cursor-pointer"
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={desc.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : item.type === 'palette' && item.content.colors?.length ? (
                      <div className="w-full h-full flex">
                        {item.content.colors.slice(0, 4).map((hex, cIdx) => (
                          <span
                            key={`${item.id}-c-${cIdx}`}
                            className="flex-1 h-full"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    ) : (
                      <FileText size={16} className="text-nous-subtle" aria-hidden="true" />
                    )}
                  </button>

                  {/* Title & Subtle Controls */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => setInspectedItemId(item.id)}
                      className="block w-full text-left font-serif italic text-sm text-nous-text truncate hover:text-[#0D7A53] dark:hover:text-emerald-400 cursor-pointer"
                    >
                      {desc.title}
                    </button>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
                        {String(idx + 1).padStart(2, '0')} · {item.type.replace('_', ' ')}
                      </span>
                      <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 transition-opacity">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => void handleMoveShowcaseItem(item.id, -1)}
                            aria-label={`Move ${desc.title} left`}
                            title="Move left"
                            className="p-0.5 rounded text-nous-subtle hover:text-nous-text cursor-pointer"
                          >
                            <ChevronLeft size={12} />
                          </button>
                        )}
                        {idx < showcaseItems.length - 1 && (
                          <button
                            type="button"
                            onClick={() => void handleMoveShowcaseItem(item.id, 1)}
                            aria-label={`Move ${desc.title} right`}
                            title="Move right"
                            className="p-0.5 rounded text-nous-subtle hover:text-nous-text cursor-pointer"
                          >
                            <ChevronRight size={12} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleToggleShowcasePin(item)}
                          aria-label={`Remove ${desc.title} from Trophy Case`}
                          title="Remove from Trophy Case"
                          className="p-0.5 rounded text-nous-subtle hover:text-rose-600 cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Desktop 2-Column Spatial Architecture: Left Navigation Rail + Right Main Retrieval & 4-Col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Desktop Persistent Left Sidebar Navigation Rail */}
        <aside
          aria-label="Pocket archive navigation"
          data-testid="pocket-desktop-sidebar"
          className="hidden lg:flex lg:flex-col lg:col-span-3 xl:col-span-2 lg:sticky lg:top-28 rounded-3xl border border-nous-border bg-nous-surface paper-card p-5 space-y-6 shadow-2xs"
        >
          {/* Primary Scope */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setActiveFolderId('all');
                setFilter('all');
                setFocusedStickyZineId(null);
                if (refractionScopeType === 'folder') setRefractionScopeType('all');
              }}
              className={`w-full px-3 py-2 rounded-xl font-sans text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                activeFolderId === 'all' && filter === 'all'
                  ? 'bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                  : 'text-nous-text hover:bg-nous-panel'
              }`}
            >
              <span>All objects</span>
              <span className="font-mono text-[10px] opacity-80 tabular-nums">{items.length}</span>
            </button>

            <button
              type="button"
              data-testid="pocket-sidebar-sticky-notes-btn"
              onClick={() => {
                setFilter('sticky_notes');
                setFocusedStickyZineId(null);
                setInspectedItemId(null);
              }}
              className={`w-full px-3 py-2 rounded-xl font-sans text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                filter === 'sticky_notes'
                  ? 'bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                  : 'text-nous-text hover:bg-nous-panel'
              }`}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <StickyNote size={13} className="text-[#109E6C] shrink-0" aria-hidden="true" />
                <span className="truncate">Sticky Notes</span>
              </span>
              <span className="font-mono text-[10px] opacity-80 tabular-nums">
                {stickyNotes.length}
              </span>
            </button>
          </div>

          {/* Collections / Folders */}
          <div className="space-y-2 border-t border-nous-border/70 pt-3">
            <div className="flex items-center justify-between px-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                Collections
              </span>
              <button
                type="button"
                onClick={() => setShowNewFolderInput((prev) => !prev)}
                aria-label="Add new collection folder"
                title="Add new collection folder"
                className="w-6 h-6 rounded-full border border-nous-border bg-nous-panel flex items-center justify-center text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer"
              >
                <Plus size={12} />
              </button>
            </div>

            {showNewFolderInput && (
              <div className="space-y-1.5 pt-1">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateFolder();
                  }}
                  placeholder="New folder…"
                  aria-label="New collection folder title"
                  className="w-full rounded-xl bg-nous-panel border border-nous-border px-2.5 py-1.5 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
                <button
                  type="button"
                  onClick={handleCreateFolder}
                  disabled={!newFolderName.trim()}
                  className="w-full py-1.5 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider font-semibold hover:opacity-90 disabled:opacity-45 cursor-pointer"
                >
                  Create
                </button>
              </div>
            )}

            <div className="space-y-1 max-h-60 overflow-y-auto pr-0.5">
              {folders.length === 0 ? (
                <p className="px-2 py-1 font-sans text-[11px] text-nous-subtle">
                  No folders yet
                </p>
              ) : (
                folders.map((f) => {
                  const active = activeFolderId === f.id;
                  const count = items.filter((i) => i.folderId === f.id).length;
                  const isEditingThis = editingFolderId === f.id;
                  const isConfirmingDelete = pendingDeleteFolderId === f.id;

                  if (isEditingThis) {
                    return (
                      <div
                        key={f.id}
                        className="p-2 rounded-xl bg-nous-panel border border-nous-border space-y-1.5"
                      >
                        <input
                          type="text"
                          autoFocus
                          aria-label={`Rename folder ${f.name}`}
                          value={editingFolderName}
                          onChange={(e) => setEditingFolderName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRenameFolder();
                            if (e.key === 'Escape') setEditingFolderId(null);
                          }}
                          className="w-full rounded-lg bg-nous-base border border-nous-border px-2 py-1 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleSaveRenameFolder}
                            className="flex-1 py-1 rounded-lg bg-[#109E6C] text-white font-sans text-[11px] font-medium cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingFolderId(null)}
                            className="px-2 py-1 rounded-lg border border-nous-border text-nous-subtle hover:text-nous-text font-sans text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    );
                  }

                  if (isConfirmingDelete) {
                    return (
                      <div
                        key={f.id}
                        className="p-2 rounded-xl border border-rose-500/40 bg-rose-500/10 space-y-1.5 text-[11px]"
                      >
                        <p className="font-sans text-rose-800 dark:text-rose-200 leading-snug">
                          Delete “{f.name}”? Items stay in All objects.
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteFolder(f.id)}
                            className="flex-1 py-1 rounded-lg bg-rose-600 text-white font-sans text-[11px] font-medium cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteFolderId(null)}
                            className="px-2 py-1 rounded-lg border border-nous-border text-nous-text font-sans text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={f.id} className="group flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setActiveFolderId(f.id)}
                        className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-xl font-sans text-xs flex items-center justify-between gap-1.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#109E6C] text-white font-medium'
                            : 'text-nous-subtle hover:text-nous-text hover:bg-nous-panel'
                        }`}
                      >
                        <span className="truncate flex items-center gap-1.5">
                          <Folder size={12} className="shrink-0" aria-hidden="true" />
                          <span className="truncate">{f.name}</span>
                        </span>
                        <span className="font-mono text-[10px] opacity-80 tabular-nums shrink-0">
                          {count}
                        </span>
                      </button>
                      <div className="flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSaveFolderToGoogleDrive(f)}
                          aria-label={`Save folder ${f.name} to Google Drive`}
                          title="Save folder to Google Drive"
                          className="p-1 rounded-lg text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-400 hover:bg-nous-panel cursor-pointer"
                        >
                          <HardDrive size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartRenameFolder(f)}
                          aria-label={`Rename folder ${f.name}`}
                          title="Rename folder"
                          className="p-1 rounded-lg text-nous-subtle hover:text-nous-text hover:bg-nous-panel cursor-pointer"
                        >
                          <Edit2 size={11} />
                        </button>
                        {folders.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteFolderId(f.id)}
                            aria-label={`Delete folder ${f.name}`}
                            title="Delete folder (items remain in All objects)"
                            className="p-1 rounded-lg text-nous-subtle hover:text-rose-600 hover:bg-nous-panel cursor-pointer"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Artifact Type Navigation */}
          <div className="space-y-1 border-t border-nous-border/70 pt-3">
            <span className="block px-1 pb-1 font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
              Media &amp; Types
            </span>
            {(
              [
                { id: 'image', label: 'Images' },
                { id: 'video', label: 'Videos' },
                { id: 'audio', label: 'Audio' },
                { id: 'file', label: 'Files' },
                { id: 'zine_card', label: 'Editions' },
                { id: 'palette', label: 'Palettes' },
                { id: 'script', label: 'Text / Scripts' },
                { id: 'omen', label: 'Reflections' },
              ] as const
            ).map((cat) => {
              const active = filter === cat.id;
              const typeCount = items.filter((i) =>
                cat.id === 'omen'
                  ? i.type === 'omen' || i.type === 'mirror_reading'
                  : i.type === cat.id
              ).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFilter(active ? 'all' : cat.id)}
                  className={`w-full px-3 py-1.5 rounded-xl font-sans text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                      : 'text-nous-subtle hover:text-nous-text hover:bg-nous-panel'
                  }`}
                >
                  <span className="truncate">{cat.label}</span>
                  <span className="font-mono text-[10px] opacity-75 tabular-nums shrink-0">
                    {typeCount}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Main Content: Unified Search · Filter · Sort Bar + Grid + Contextual Inspector */}
        <div className="lg:col-span-9 xl:col-span-10 space-y-5 min-w-0">
          {/* Retrieval Controls: Unified Search · Filter · Sort Bar + Mobile Folders Drawer */}
          <section
            aria-label="Search and organize Pocket"
            data-testid="pocket-search-filter-sort-bar"
            className="space-y-4"
          >
            <div className="p-3.5 rounded-2xl border border-nous-border bg-nous-surface paper-card shadow-2xs space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                {/* Local Search Input */}
                <div className="md:col-span-8">
                  <label className="sr-only" htmlFor="pocket-local-search">
                    Retrieve from Pocket
                  </label>
                  <input
                    id="pocket-local-search"
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search · Filter · Retrieve titles, notes, prompts, or IDs"
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-text text-sm placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#109E6C] transition-colors"
                  />
                </div>

                {/* Sort Selector */}
                <div className="md:col-span-4 flex items-center gap-2">
                  <ArrowUpDown size={14} className="text-nous-subtle shrink-0" aria-hidden="true" />
                  <label className="sr-only" htmlFor="pocket-sort-select">
                    Sort artifacts
                  </label>
                  <select
                    id="pocket-sort-select"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest' | 'title')}
                    className="flex-1 min-h-[42px] rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  >
                    <option value="newest">Sort: Newest first</option>
                    <option value="oldest">Sort: Oldest first</option>
                    <option value="title">Sort: Title A–Z</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-nous-subtle">
                <span role="status">
                  {filteredItems.length} matching artifact{filteredItems.length === 1 ? '' : 's'}
                  {activeFolderId !== 'all' ? ` in ${activeFolderName}` : ''}.{' '}
                  {smartMatchLabel ? `Ranked by Smart Match (${smartMatchLabel}).` : 'Search runs locally, or use Smart Match.'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={smartMatchFileRef}
                    data-testid="pocket-match-media-input"
                    type="file"
                    accept="image/*,.heic,.heif,audio/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      const isAudio = file.type.startsWith('audio/');
                      setSmartMatchLoading(true);
                      setSmartMatchError(null);
                      try {
                        let dataUrl = '';
                        let queryMime = file.type;
                        if (isAudio) {
                          dataUrl = await new Promise<string>((resolve, reject) => {
                            const reader = new FileReader();
                            reader.onload = () => resolve(String(reader.result || ''));
                            reader.onerror = () => reject(reader.error || new Error('Could not read audio file.'));
                            reader.readAsDataURL(file);
                          });
                        } else {
                          const normalized = await normalizeUploadedImageFile(file, {
                            maxEdge: 1024,
                            quality: 0.82,
                            maxBytes: 600_000,
                          });
                          dataUrl = normalized.dataUrl;
                          queryMime = normalized.mimeType;
                        }
                        const candidates = items.slice(0, 32).map((item) => {
                          const desc = describePocketArtifact(item);
                          const imgUrl = typeof item.content?.imageUrl === 'string' && item.content.imageUrl.startsWith('data:image/')
                            ? item.content.imageUrl
                            : undefined;
                          return {
                            id: item.id,
                            label: desc.title,
                            text: [desc.title, desc.excerpt, item.content?.scriptBody, item.content?.prompt, (item.content?.tags || []).join(' ')].filter(Boolean).join(' — ').slice(0, 800),
                            ...(imgUrl ? { imageBase64: imgUrl } : {}),
                          };
                        });
                        const res = await runSmartSemanticMatch({
                          query: isAudio
                            ? { id: 'q', audioBase64: dataUrl, audioMimeType: queryMime, text: searchQuery.trim() || undefined }
                            : { id: 'q', imageBase64: dataUrl, imageMimeType: queryMime, text: searchQuery.trim() || undefined },
                          candidates,
                        });
                        const scoreMap: Record<string, number> = {};
                        res.matches.forEach((m) => {
                          scoreMap[m.id] = m.matchPercent;
                        });
                        setSmartMatchScores(scoreMap);
                        setSmartMatchLabel(file.name);
                      } catch (err: any) {
                        setSmartMatchError(err?.message || 'Multimodal Smart Match failed.');
                      } finally {
                        setSmartMatchLoading(false);
                      }
                    }}
                  />

                  <button
                    type="button"
                    data-testid="pocket-smart-match-btn"
                    disabled={smartMatchLoading || (!searchQuery.trim() && items.length === 0)}
                    onClick={async () => {
                      if (!searchQuery.trim()) {
                        smartMatchFileRef.current?.click();
                        return;
                      }
                      setSmartMatchLoading(true);
                      setSmartMatchError(null);
                      try {
                        const candidates = items.slice(0, 32).map((item) => {
                          const desc = describePocketArtifact(item);
                          const imgUrl = typeof item.content?.imageUrl === 'string' && item.content.imageUrl.startsWith('data:image/')
                            ? item.content.imageUrl
                            : undefined;
                          return {
                            id: item.id,
                            label: desc.title,
                            text: [desc.title, desc.excerpt, item.content?.scriptBody, item.content?.prompt, (item.content?.tags || []).join(' ')].filter(Boolean).join(' — ').slice(0, 800),
                            ...(imgUrl ? { imageBase64: imgUrl } : {}),
                          };
                        });
                        const res = await runSmartSemanticMatch({
                          query: { id: 'q', text: searchQuery.trim() },
                          candidates,
                        });
                        const scoreMap: Record<string, number> = {};
                        res.matches.forEach((m) => {
                          scoreMap[m.id] = m.matchPercent;
                        });
                        setSmartMatchScores(scoreMap);
                        setSmartMatchLabel(`“${searchQuery.trim()}”`);
                      } catch (err: any) {
                        setSmartMatchError(err?.message || 'Smart Match failed.');
                      } finally {
                        setSmartMatchLoading(false);
                      }
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-full border border-[#0D7A53]/50 bg-[#E6F7F0]/70 dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300 font-mono text-[10px] uppercase tracking-wider font-semibold hover:bg-[#0D7A53] hover:text-white transition-colors cursor-pointer disabled:opacity-45"
                  >
                    {smartMatchLoading ? 'Matching...' : 'Smart Match'}
                  </button>

                  <button
                    type="button"
                    onClick={() => smartMatchFileRef.current?.click()}
                    disabled={smartMatchLoading || items.length === 0}
                    className="min-h-[34px] px-3 py-1 rounded-full border border-nous-border bg-nous-panel text-nous-text font-mono text-[10px] uppercase tracking-wider hover:border-[#0D7A53] transition-colors cursor-pointer disabled:opacity-45"
                    title="Upload an image or audio clip to find semantically similar Pocket items"
                  >
                    Match Image/Audio
                  </button>

                  {smartMatchScores && (
                    <button
                      type="button"
                      onClick={() => {
                        setSmartMatchScores(null);
                        setSmartMatchLabel(null);
                      }}
                      className="min-h-[34px] px-2.5 py-1 rounded-full border border-nous-border text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                    >
                      Clear Match
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="pocket-triage-btn"
                    disabled={triageLoading || filteredItems.length === 0}
                    onClick={async () => {
                      const target =
                        items.find((i) => selectedItemIds.has(i.id)) || filteredItems[0];
                      if (!target) return;
                      const desc = describePocketArtifact(target);
                      setTriageLoading(true);
                      setTriageError(null);
                      try {
                        const textPayload = [
                          `Title: ${desc.title}`,
                          desc.excerpt ? `Summary: ${desc.excerpt}` : '',
                          target.content?.scriptBody ? `Note: ${target.content.scriptBody}` : '',
                          target.content?.prompt ? `Prompt: ${target.content.prompt}` : '',
                          target.content?.tags?.length ? `Tags: ${target.content.tags.join(', ')}` : '',
                        ]
                          .filter(Boolean)
                          .join('\n');
                        const res = await runCalibratedDecisions({
                          input: textPayload,
                          preset: 'pocket_specimen_triage',
                        });
                        setTriageResult({ itemTitle: desc.title, result: res });
                      } catch (err: any) {
                        setTriageError(err?.message || 'Specimen triage failed.');
                      } finally {
                        setTriageLoading(false);
                      }
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-full border border-nous-border bg-nous-panel text-nous-text font-mono text-[10px] uppercase tracking-wider hover:border-[#0D7A53] transition-colors cursor-pointer disabled:opacity-45"
                  >
                    {triageLoading ? 'Scoring...' : 'Auto-Triage'}
                  </button>

                  <button
                    type="button"
                    data-testid="pocket-doc-analysis-btn"
                    aria-pressed={showPocketDocAnalysis}
                    onClick={() => setShowPocketDocAnalysis((prev) => !prev)}
                    className={`min-h-[34px] px-3 py-1 rounded-full border font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                      showPocketDocAnalysis
                        ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                        : 'border-nous-border bg-nous-panel text-nous-text hover:border-[#0D7A53]'
                    }`}
                  >
                    Analyze Doc
                  </button>

                  {filteredItems.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSelectAllInScope}
                      className="min-h-[34px] px-3 py-1 rounded-full border border-nous-border bg-nous-panel inline-flex items-center gap-1.5 font-sans text-xs font-medium text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer"
                    >
                      {allInScopeSelected ? (
                        <CheckSquare size={13} className="text-[#109E6C]" aria-hidden="true" />
                      ) : (
                        <Square size={13} className="text-nous-subtle" aria-hidden="true" />
                      )}
                      <span>{allInScopeSelected ? 'Deselect visible' : 'Select visible'}</span>
                    </button>
                  )}
                  <span className="font-mono text-[11px] tabular-nums">
                    Showing {Math.min(visibleCount, filteredItems.length)} / {filteredItems.length}
                  </span>
                </div>
              </div>

              {(smartMatchError || triageError) && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-xl border border-red-300/70 bg-red-50/80 dark:bg-red-950/30 text-xs font-sans text-red-700 dark:text-red-300"
                >
                  {smartMatchError || triageError}
                </div>
              )}

              {smartMatchScores && (
                <div
                  data-testid="pocket-smart-match-banner"
                  className="px-3.5 py-2.5 rounded-xl border border-[#0D7A53]/35 bg-[#E6F7F0]/50 dark:bg-emerald-950/30 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-semibold">
                    Smart Match active · Top similarity:{' '}
                    {Math.max(0, ...Object.values(smartMatchScores))}%
                  </span>
                  <span className="font-sans text-[11px] text-nous-subtle">
                    Ordered by neural cosine similarity ({smartMatchLabel})
                  </span>
                </div>
              )}

              {triageResult && (
                <CalibratedDecisionCard
                  title={`Specimen Triage · ${triageResult.itemTitle}`}
                  result={triageResult.result}
                  onClose={() => setTriageResult(null)}
                  applyLabel={onComposeInStudio ? 'Promote to Studio' : undefined}
                  onApplyRecommendation={onComposeInStudio ? () => onComposeInStudio() : undefined}
                />
              )}

              {showPocketDocAnalysis && (
                <DocumentAnalysisPanel
                  compact
                  title="Pocket Document Ingest & Q&A"
                  onClose={() => setShowPocketDocAnalysis(false)}
                  onSaveToPocket={async ({ fileName, title, summary, keyPoints, entities }) => {
                    const body = `${summary}\n\nKey Points:\n- ${keyPoints.join('\n- ')}`;
                    await addToPocket(
                      uid,
                      'script',
                      {
                        scriptHeadline: `${title} (${fileName})`,
                        scriptBody: body,
                        prompt: summary,
                        sourceChamber: 'pocket',
                        tags: ['Document Analysis', ...entities.slice(0, 4)],
                      },
                      { folderId: activeFolderId === 'all' ? 'folder_notes' : activeFolderId, source: 'user_stated', approvalState: 'approved' }
                    );
                    const refreshed = await fetchPocketItems(uid);
                    setItems(refreshed);
                    setStatusNotice(`Saved document analysis “${title}” into Pocket.`);
                  }}
                />
              )}
            </div>

            {/* Collection Folders Disclosure (accessible across mobile & folder management) */}
            <div className="lg:hidden rounded-2xl bg-nous-surface paper-card border border-nous-border overflow-hidden shadow-2xs">
              <div className="px-4 py-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  aria-expanded={isFoldersDrawerOpen}
                  aria-controls="pocket-folders"
                  onClick={() => setIsFoldersDrawerOpen((value) => !value)}
                  className="flex items-center gap-2.5 min-h-[44px] text-left flex-1 min-w-0 cursor-pointer"
                >
                  <Folder size={15} className="text-[#109E6C] shrink-0" aria-hidden="true" />
                  <span className="font-sans text-xs font-semibold text-nous-text truncate">
                    Folders ({folders.length})
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F0] dark:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-300 font-mono text-[11px] truncate max-w-[140px]">
                    {activeFolderName}
                  </span>
                  <span className="ml-auto text-nous-subtle">
                    {isFoldersDrawerOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowNewFolderInput(!showNewFolderInput);
                    setIsFoldersDrawerOpen(true);
                  }}
                  title="Add new folder"
                  aria-label="Add new folder"
                  className="min-h-[36px] min-w-[36px] rounded-full bg-nous-panel border border-nous-border flex items-center justify-center text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer shrink-0"
                >
                  <Plus size={14} />
                </button>
              </div>

              {isFoldersDrawerOpen && (
                <div
                  id="pocket-folders"
                  className="p-4 space-y-3 border-t border-nous-border bg-nous-base/40"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFolderId('all');
                        if (refractionScopeType === 'folder') setRefractionScopeType('all');
                      }}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-full font-sans text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                        activeFolderId === 'all'
                          ? 'bg-[#109E6C] text-white'
                          : 'bg-nous-panel border border-nous-border text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      <Folder size={12} aria-hidden="true" />
                      <span>All Artifacts ({items.length})</span>
                    </button>

                    {folders.map((f) => {
                      const active = activeFolderId === f.id;
                      const parent = f.parentFolderId
                        ? folders.find((p) => p.id === f.parentFolderId)
                        : null;
                      const count = items.filter((i) => i.folderId === f.id).length;
                      const isEditingThis = editingFolderId === f.id;
                      const isConfirmingFolderDelete = pendingDeleteFolderId === f.id;

                      if (isEditingThis) {
                        return (
                          <div
                            key={f.id}
                            className="inline-flex items-center gap-1.5 bg-nous-panel border border-nous-border rounded-full px-3 py-1"
                          >
                            <input
                              type="text"
                              autoFocus
                              aria-label={`Rename folder ${f.name}`}
                              value={editingFolderName}
                              onChange={(e) => setEditingFolderName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveRenameFolder();
                                if (e.key === 'Escape') setEditingFolderId(null);
                              }}
                              className="bg-transparent font-sans text-xs text-nous-text focus:outline-none w-28"
                            />
                            <button
                              type="button"
                              onClick={handleSaveRenameFolder}
                              className="text-[#0D7A53] dark:text-emerald-400 font-mono text-[11px] font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingFolderId(null)}
                              aria-label="Cancel folder rename"
                              className="text-nous-subtle hover:text-nous-text font-mono text-[11px] cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        );
                      }

                      if (isConfirmingFolderDelete) {
                        return (
                          <div
                            key={f.id}
                            className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-rose-500/40 bg-rose-500/10 text-xs"
                          >
                            <span className="font-sans text-rose-800 dark:text-rose-200">
                              Delete “{f.name}”? (Items stay in All)
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteFolder(f.id)}
                              className="font-mono text-[11px] font-semibold text-rose-700 dark:text-rose-300 underline cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteFolderId(null)}
                              className="font-mono text-[11px] text-nous-subtle hover:text-nous-text cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div key={f.id} className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setActiveFolderId(f.id)}
                            className={`min-h-[36px] px-3.5 py-1.5 rounded-full font-sans text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#109E6C] text-white'
                                : 'bg-nous-panel border border-nous-border text-nous-subtle hover:text-nous-text'
                            }`}
                          >
                            <Folder size={12} aria-hidden="true" />
                            <span>
                              {parent ? `${parent.name} / ` : ''}
                              {f.name} ({count})
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStartRenameFolder(f)}
                            aria-label={`Rename folder ${f.name}`}
                            title="Rename folder"
                            className="min-h-[32px] min-w-[32px] rounded-full flex items-center justify-center text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
                          >
                            <Edit2 size={12} />
                          </button>

                          {folders.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteFolderId(f.id)}
                              aria-label={`Delete folder ${f.name} (preserves items)`}
                              title="Delete folder (preserves all items in All Artifacts)"
                              className="min-h-[32px] min-w-[32px] rounded-full flex items-center justify-center text-nous-subtle hover:text-rose-600 transition-colors cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {showNewFolderInput && (
                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-nous-border">
                      <input
                        type="text"
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCreateFolder();
                        }}
                        placeholder={
                          activeFolderId !== 'all'
                            ? 'Nested sub-folder title…'
                            : 'New folder title…'
                        }
                        aria-label="New folder title"
                        className="flex-1 min-w-[180px] min-h-[40px] rounded-xl bg-nous-panel border border-nous-border px-3.5 py-2 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                      />
                      <button
                        type="button"
                        onClick={handleCreateFolder}
                        disabled={!newFolderName.trim()}
                        className="min-h-[40px] px-4 py-2 rounded-full bg-nous-text text-nous-base font-sans text-xs font-semibold hover:opacity-90 disabled:opacity-45 transition-opacity cursor-pointer"
                      >
                        Create Folder
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Category Filter Tabs (mobile horizontal scrollable chip strip) */}
            <div className="flex lg:hidden items-center border-b border-nous-border pb-3 -mx-1 px-1">
              <div
                className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar w-full"
                role="tablist"
                aria-label="Filter Pocket by artifact type"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'sticky_notes', label: `Sticky Notes (${stickyNotes.length})` },
                    { id: 'image', label: 'Images' },
                    { id: 'video', label: 'Videos' },
                    { id: 'audio', label: 'Audio' },
                    { id: 'file', label: 'Files' },
                    { id: 'zine_card', label: 'Editions' },
                    { id: 'palette', label: 'Palettes' },
                    { id: 'script', label: 'Scripts' },
                    { id: 'omen', label: 'Reflections' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === tab.id}
                    onClick={() => {
                      setFilter(tab.id);
                      if (tab.id !== 'sticky_notes') setFocusedStickyZineId(null);
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-full font-sans text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      filter === tab.id
                        ? 'bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300 border border-[#109E6C]/40 font-semibold'
                        : 'text-nous-subtle hover:text-nous-text border border-transparent hover:border-nous-border'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Selection-Dependent Batch Action Bar (appears ONLY when items are selected) */}
            {selectedItemIds.size > 0 && (
              <div
                data-testid="pocket-batch-action-bar"
                role="region"
                aria-label="Selected artifact batch actions"
                className="px-4 py-3 rounded-2xl bg-nous-surface paper-card border border-[#109E6C]/50 shadow-xs flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-1 rounded-full bg-[#E6F7F0] dark:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-300 font-mono text-xs font-semibold">
                    {selectedItemIds.size} selected
                  </span>
                  <button
                    type="button"
                    onClick={handleClearSelection}
                    className="font-sans text-xs text-nous-subtle hover:text-nous-text underline underline-offset-2 cursor-pointer"
                  >
                    Clear selection
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onComposeInStudio && (
                    <button
                      type="button"
                      data-testid="pocket-selection-compose-btn"
                      onClick={() => {
                        const selected = items.filter((i) => selectedItemIds.has(i.id));
                        handleComposeWithItems(selected);
                      }}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Compose with Pocket ({selectedItemIds.size}) →</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="pocket-selection-pin-showcase-btn"
                    onClick={() => void handlePinSelectedToShowcase()}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-nous-border bg-nous-base text-nous-text hover:border-[#109E6C] font-sans text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Star size={13} className="text-[#0D7A53] dark:text-emerald-400" aria-hidden="true" />
                    <span>Pin to Trophy Case</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRefractSelectedItems}
                    disabled={isCalibrating}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-medium flex items-center gap-1.5 hover:opacity-90 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                  >
                    <Sparkles size={13} className="text-emerald-400" aria-hidden="true" />
                    <span>Refract ({selectedItemIds.size})</span>
                  </button>

                  <select
                    aria-label="Move selected items to folder"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value !== '') {
                        handleBatchAssignFolder(e.target.value === 'unfiled' ? undefined : e.target.value);
                        e.target.value = '';
                      }
                    }}
                    className="min-h-[38px] rounded-full bg-nous-panel border border-nous-border px-3 py-1.5 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  >
                    <option value="" disabled>
                      Move to folder…
                    </option>
                    <option value="unfiled">Unfiled (All Artifacts)</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>

                  {!confirmBatchDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmBatchDelete(true)}
                      className="min-h-[38px] px-3 py-1.5 rounded-full border border-nous-border text-xs font-sans text-nous-subtle hover:text-rose-600 hover:border-rose-400/60 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/40 text-xs">
                      <span className="font-sans text-rose-800 dark:text-rose-200">
                        Delete {selectedItemIds.size}?
                      </span>
                      <button
                        type="button"
                        onClick={handleBatchDeleteSelected}
                        className="font-semibold text-rose-700 dark:text-rose-300 underline cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmBatchDelete(false)}
                        className="text-nous-subtle hover:text-nous-text cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Saved Read-Aloud Recitation Clips Shelf (visible in Audio view) */}
          {filter === 'audio' && (
            <section
              aria-label="Saved read-aloud clips"
              data-testid="pocket-saved-read-aloud-shelf"
              className="mb-6 rounded-3xl border border-nous-border bg-nous-surface p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 block">
                    Read-Aloud Library
                  </span>
                  <p className="text-xs text-nous-subtle">
                    Replay, download, or remove recitations saved from the floating audio pill.
                  </p>
                </div>
              </div>
              <SavedReadAloudClipsList uid={user?.uid} variant="adaptive" />
            </section>
          )}

          {/* Dominant Artifact Collection (4-Col Desktop Grid) + Contextual Desktop Inspector */}
          <section aria-label="Pocket artifacts">
            {filter === 'sticky_notes' ? (
              <PocketStickyNotesSection
                notes={stickyNotes}
                pocketItems={items}
                knownZines={knownZines}
                searchQuery={searchQuery}
                focusedZineId={focusedStickyZineId}
                onClearFocusedZine={() => setFocusedStickyZineId(null)}
                onSelectFocusedZine={(zineId) => setFocusedStickyZineId(zineId)}
                onOpenZine={(zineId) => void handleOpenSavedZine(zineId)}
                onInspectPocketItem={handleInspectLinkedPocketItem}
                onSaveZineToPocket={handleSaveZineFromStickyNote}
                onDeleteNote={handleDeleteStickyNote}
                savingZineIds={savingStickyZineIds}
              />
            ) : items.length === 0 ? (
              <div
                data-testid="pocket-empty-state"
                className="p-8 sm:p-12 rounded-3xl border border-nous-border bg-nous-surface paper-card text-center max-w-2xl mx-auto space-y-5"
              >
                <div className="space-y-2">
                  <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 block">
                    Empty Cabinet
                  </span>
                  <h2 className="font-serif italic text-3xl text-nous-text">
                    No saved Pocket artifacts yet
                  </h2>
                  <p className="font-sans text-sm text-nous-subtle leading-relaxed">
                    Save visual specimens, Studio editions, Curatorial Salon pins, or Obsidian Mirror readings to build your private reference archive on this device. Nothing is auto-seeded into your personal history.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => pocketUploadInputRef.current?.click()}
                    className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>Add Files via Ascension Desk</span>
                  </button>
                  {onComposeInStudio && (
                    <button
                      type="button"
                      onClick={onComposeInStudio}
                      className="min-h-[44px] px-5 py-2.5 rounded-full bg-nous-text text-nous-base font-sans text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      Open Studio →
                    </button>
                  )}
                  {onChangeTab && (
                    <>
                      <button
                        type="button"
                        onClick={() => onChangeTab('issues')}
                        className="min-h-[44px] px-4 py-2.5 rounded-full border border-nous-border bg-nous-panel text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] transition-colors cursor-pointer"
                      >
                        Open Stands
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeTab('dolls')}
                        className="min-h-[44px] px-4 py-2.5 rounded-full border border-nous-border bg-nous-panel text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] transition-colors cursor-pointer"
                      >
                        Open Doll Cabinet
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeTab('mint_tin')}
                        className="min-h-[44px] px-4 py-2.5 rounded-full border border-nous-border bg-nous-panel text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] transition-colors cursor-pointer"
                      >
                        Would you care for a Mint? · Open the Tin
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="p-8 sm:p-12 rounded-3xl border border-nous-border bg-nous-surface paper-card text-center space-y-4">
                <p className="font-serif italic text-2xl text-nous-text">
                  No artifacts match this search, folder, or category.
                </p>
                <p className="font-sans text-xs text-nous-subtle">
                  Active scope: {activeFolderName}
                  {searchQuery.trim() ? ` · Query “${searchQuery.trim()}”` : ''}
                  {filter !== 'all' ? ` · Category: ${filter}` : ''}
                </p>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setFilter('all');
                      setActiveFolderId('all');
                    }}
                    className="min-h-[44px] px-5 py-2 rounded-full border border-nous-border bg-nous-panel text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] transition-colors cursor-pointer"
                  >
                    Clear search &amp; filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
                {/* Artifact Collection Grid (2 columns on phones, 3–4 columns on desktop with gallery margins) */}
                <div
                  data-testid="pocket-artifact-grid"
                  className={`${
                    inspectedItem ? 'lg:col-span-7 xl:col-span-8' : 'lg:col-span-12'
                  } grid grid-cols-2 ${
                    inspectedItem ? 'xl:grid-cols-2' : 'lg:grid-cols-3 xl:grid-cols-4'
                  } gap-3.5 sm:gap-5 lg:gap-6`}
                >
                  {displayedItems.map((item) => {
                    const isSelected = selectedItemIds.has(item.id);
                    const isInspected = inspectedItemId === item.id;
                    const desc = describePocketArtifact(item);
                    const folderName = item.folderId
                      ? folders.find((f) => f.id === item.folderId)?.name
                      : null;

                    return (
                      <article
                        key={item.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggingPocketItemId(item.id);
                          e.dataTransfer.setData('application/x-mimi-pocket-item', item.id);
                          e.dataTransfer.effectAllowed = 'copyMove';
                        }}
                        onDragEnd={() => {
                          setDraggingPocketItemId(null);
                          setIsDragOverShowcase(false);
                          setIsDragOverAscensionDock(false);
                          setShowcaseDragOverItemId(null);
                        }}
                        className={`mimi-card p-3.5 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4 transition-all ${
                          draggingPocketItemId === item.id ? 'opacity-60' : ''
                        } ${
                          isInspected
                            ? 'ring-2 ring-[#109E6C] border-[#109E6C]'
                            : isSelected
                            ? 'ring-2 ring-[#109E6C]/70 bg-[#E6F7F0]/25 dark:bg-emerald-950/20'
                            : 'hover:border-nous-text/40'
                        }`}
                      >
                        {/* Card Top Control Row */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleSelectItem(item.id)}
                              aria-label={`Select artifact ${desc.title}`}
                              aria-pressed={isSelected}
                              className="min-h-[34px] inline-flex items-center gap-1.5 font-sans text-xs text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
                            >
                              {isSelected ? (
                                <CheckSquare size={15} className="text-[#109E6C]" aria-hidden="true" />
                              ) : (
                                <Square size={15} className="text-nous-subtle" aria-hidden="true" />
                              )}
                              <span>{isSelected ? 'Selected' : 'Select'}</span>
                            </button>
                            <button
                              type="button"
                              data-testid={`pocket-pin-showcase-${item.id}`}
                              onClick={() => void handleToggleShowcasePin(item)}
                              aria-label={
                                item.pinned
                                  ? `Remove ${desc.title} from Trophy Case`
                                  : `Pin ${desc.title} to Trophy Case`
                              }
                              aria-pressed={Boolean(item.pinned)}
                              title={
                                item.pinned
                                  ? 'Pinned in Trophy Case (click to unpin)'
                                  : 'Pin to Trophy Case showcase'
                              }
                              className={`min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                                item.pinned
                                  ? 'text-[#0D7A53] dark:text-emerald-400 bg-[#109E6C]/12'
                                  : 'text-nous-subtle hover:text-nous-text hover:bg-nous-panel'
                              }`}
                            >
                              <Star
                                size={13}
                                fill={item.pinned ? 'currentColor' : 'none'}
                                aria-hidden="true"
                              />
                            </button>
                          </div>

                          <span className="font-mono text-[10px] text-nous-subtle truncate max-w-[48%] inline-flex items-center gap-1">
                            <GripVertical size={11} className="opacity-45 shrink-0" aria-hidden="true" />
                            <span className="truncate">{desc.originLabel}</span>
                          </span>
                        </div>

                        {/* Artifact Media / Editorial Lead */}
                        <div className="space-y-2.5">
                          {item.type === 'image' && (
                            <div className="group relative aspect-square rounded-2xl overflow-hidden border border-nous-border bg-nous-panel flex items-center justify-center">
                              {item.content.imageUrl ? (
                                <ResilientImage
                                  src={item.content.imageUrl}
                                  fileName={item.content.fileName}
                                  mimeType={item.content.mimeType}
                                  alt={desc.title}
                                  className="w-full h-full object-cover"
                                  onRepaired={(repaired) => void handleRepairPocketImage(item, repaired)}
                                />
                              ) : (
                                <div className="p-4 text-center space-y-1.5 text-nous-subtle">
                                  <ImageOff size={18} className="mx-auto" aria-hidden="true" />
                                  <span className="block font-mono text-[10px]">
                                    Media unavailable
                                  </span>
                                </div>
                              )}
                              <DestinationControls
                                canonicalObjectId={item.content?.canonicalObjectId || item.id}
                                sourceType={item.content?.canonicalSourceType || 'pocket_item'}
                                sourceChamber={(item.content?.sourceChamber as any) || 'pocket'}
                                title={desc.title}
                                subtitle={desc.originLabel}
                                summary={desc.excerpt}
                                imageUrl={item.content.imageUrl}
                                tags={item.content?.tags || [item.type]}
                                editionId={item.content?.editionId || item.content?.zineId}
                                editionTitle={item.content?.editionTitle || item.content?.zineTitle}
                                plateNumber={item.content?.plateNumber}
                                visibility="private"
                                publicationAuthorized={false}
                                variant="overlay"
                                only="open_desk"
                                position="top-right"
                                size="sm"
                                uid={uid}
                              />
                            </div>
                          )}

                          {item.type === 'video' && (
                            <div className="relative aspect-video rounded-2xl overflow-hidden border border-nous-border bg-black flex items-center justify-center">
                              {item.content.videoUrl ? (
                                <video
                                  src={item.content.videoUrl}
                                  poster={item.content.posterImageUrl}
                                  controls
                                  playsInline
                                  preload="metadata"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="p-4 text-center space-y-1.5 text-nous-subtle bg-nous-panel w-full h-full flex flex-col items-center justify-center">
                                  <Film size={18} aria-hidden="true" />
                                  <span className="block font-mono text-[10px]">Video unavailable</span>
                                </div>
                              )}
                              {item.content.duration ? (
                                <span className="pointer-events-none absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/75 text-white font-mono text-[10px] tabular-nums">
                                  {formatMediaDuration(item.content.duration)}
                                </span>
                              ) : null}
                            </div>
                          )}

                          {item.type === 'audio' && (
                            <div className="p-3 rounded-2xl border border-nous-border bg-nous-panel space-y-2.5">
                              <div className="flex items-center justify-between gap-2 text-nous-subtle">
                                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                                  <Music size={13} aria-hidden="true" />
                                  <span>Audio</span>
                                </span>
                                <span className="font-mono text-[10px] tabular-nums">
                                  {[
                                    formatMediaDuration(item.content.duration),
                                    formatPocketFileSize(item.content.fileSize),
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                              </div>
                              {item.content.audioUrl ? (
                                <audio
                                  src={resolveMediaBlobUrl(item.content.audioUrl) || undefined}
                                  controls
                                  preload="metadata"
                                  className="w-full h-9"
                                />
                              ) : (
                                <span className="block font-mono text-[10px] text-nous-subtle">
                                  Audio unavailable
                                </span>
                              )}
                            </div>
                          )}

                          {item.type === 'file' && (
                            <div className="p-3.5 rounded-2xl border border-nous-border bg-nous-panel space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#0D7A53] dark:text-emerald-400">
                                  <FileIcon size={14} aria-hidden="true" />
                                  <span>
                                    {item.content.fileName?.includes('.')
                                      ? item.content.fileName.split('.').pop()!.toUpperCase()
                                      : 'FILE'}
                                  </span>
                                </span>
                                <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
                                  {formatPocketFileSize(item.content.fileSize)}
                                </span>
                              </div>
                              {item.content.textExcerpt && (
                                <p className="font-mono text-[11px] text-nous-subtle line-clamp-3 leading-relaxed">
                                  {item.content.textExcerpt}
                                </p>
                              )}
                            </div>
                          )}

                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                                {desc.artifactTypeLabel}
                              </span>
                              <span className="font-mono text-[10px] text-nous-subtle truncate">
                                {desc.provenanceLabel}
                              </span>
                            </div>

                            <h3 className="font-serif italic text-lg text-nous-text leading-snug line-clamp-2">
                              {desc.title}
                            </h3>

                            {desc.excerpt && desc.excerpt !== desc.title && (
                              <p className="font-sans text-xs text-nous-subtle line-clamp-2 leading-relaxed">
                                {desc.excerpt}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Metadata + Contextual Inspector Trigger */}
                        <div className="pt-2.5 border-t border-nous-border/70 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-nous-subtle tabular-nums">
                            <span>{new Date(item.savedAt).toLocaleDateString()}</span>
                            <span className="truncate max-w-[110px]">{folderName || 'Unfiled'}</span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                inspectorTriggerRef.current = e.currentTarget;
                                setPendingDeleteItemId(null);
                                setInspectedItemId((prev) => (prev === item.id ? null : item.id));
                              }}
                              aria-expanded={isInspected}
                              className={`flex-1 min-h-[38px] px-3 py-1.5 rounded-full font-sans text-xs font-medium transition-colors cursor-pointer ${
                                isInspected
                                  ? 'bg-[#109E6C] text-white'
                                  : 'border border-nous-border bg-nous-panel text-nous-text hover:border-[#109E6C]'
                              }`}
                            >
                              {isInspected ? 'Inspecting' : 'Inspect'}
                            </button>

                            <DestinationControls
                              canonicalObjectId={item.content?.canonicalObjectId || item.id}
                              sourceType={item.content?.canonicalSourceType || 'pocket_item'}
                              sourceChamber={(item.content?.sourceChamber as any) || 'pocket'}
                              title={desc.title}
                              subtitle={desc.originLabel}
                              summary={desc.excerpt}
                              imageUrl={item.content?.imageUrl}
                              tags={item.content?.tags || [item.type]}
                              editionId={item.content?.editionId || item.content?.zineId}
                              editionTitle={item.content?.editionTitle || item.content?.zineTitle}
                              plateNumber={item.content?.plateNumber}
                              visibility="private"
                              publicationAuthorized={false}
                              variant="inline"
                              only="open_desk"
                              size="sm"
                              uid={uid}
                            />

                            {(() => {
                              const linkedNotes = getStickyNotesForPocketItem(item, stickyNotes);
                              const linkedZineId = item.content?.zineId || item.content?.editionId;
                              if (linkedNotes.length === 0 || !linkedZineId) return null;
                              return (
                                <button
                                  type="button"
                                  data-testid={`pocket-card-sticky-notes-link-${item.id}`}
                                  onClick={() => handleOpenStickyNotesForZine(linkedZineId)}
                                  title="View sticky notes pinned on this edition"
                                  className="min-h-[38px] px-2.5 py-1.5 rounded-full border border-[#109E6C]/40 bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C]/20 font-mono text-[10px] font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
                                >
                                  <StickyNote size={12} aria-hidden="true" />
                                  <span>{linkedNotes.length}</span>
                                </button>
                              );
                            })()}

                            {desc.canReopenEdition && (
                              <button
                                type="button"
                                onClick={() => handleOpenSavedZine(item.content.zineId)}
                                className="min-h-[38px] px-3 py-1.5 rounded-full bg-nous-text text-nous-base font-sans text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer"
                              >
                                Re-open
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Contextual Desktop Artifact Inspector (lg+) */}
                {inspectedItem && (
                  <aside
                    aria-label="Artifact inspector"
                    data-testid="pocket-artifact-inspector"
                    className="hidden lg:block lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 p-5 rounded-3xl bg-nous-surface paper-card border border-nous-border shadow-sm"
                  >
                    {renderInspectorBody(inspectedItem)}
                  </aside>
                )}
              </div>
            )}

            {/* Mobile / Tablet Bottom-Sheet Artifact Inspector (<1024px) */}
            {inspectedItem && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Inspect Pocket artifact"
                data-testid="pocket-mobile-inspector-sheet"
                className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center p-0 sm:p-6"
                onClick={closeInspector}
              >
                <div
                  className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-nous-surface paper-card border-t sm:border border-nous-border px-5 pt-3 pb-7 sm:p-6 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex justify-center pb-3 sm:hidden" aria-hidden="true">
                    <span className="w-10 h-1 rounded-full bg-nous-border" />
                  </div>
                  {renderInspectorBody(inspectedItem)}
                </div>
              </div>
            )}

            {/* Pagination / Load More */}
            {filteredItems.length > visibleCount && (
              <div className="pt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 12)}
                  className="min-h-[44px] px-6 py-2.5 rounded-full border border-nous-border bg-nous-surface text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] transition-colors cursor-pointer"
                >
                  Show More Artifacts (+12)
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Full-Width Bottom Selection & Studio Handoff Continuity Tray */}
      <ChamberContinuityTray
        data-testid="pocket-bottom-selection-bar"
        stickyMobile
        label={
          selectedItemIds.size > 0
            ? `${selectedItemIds.size} ${selectedItemIds.size === 1 ? 'reference' : 'references'} selected`
            : `${filteredItems.length} ${filteredItems.length === 1 ? 'reference' : 'references'} in view`
        }
        actions={
          <>
            {selectedItemIds.size > 0 && (
              <button
                type="button"
                onClick={handleClearSelection}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-nous-border bg-nous-panel text-xs font-sans text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
            {onComposeInStudio && selectedItemIds.size > 0 && (
              <button
                type="button"
                data-testid="pocket-send-to-studio-btn"
                onClick={() => {
                  const selected = items.filter((i) => selectedItemIds.has(i.id));
                  handleComposeWithItems(selected);
                }}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer shadow-2xs whitespace-nowrap"
              >
                Compose with Pocket ({selectedItemIds.size}) →
              </button>
            )}
            {onComposeInStudio && selectedItemIds.size === 0 && showcaseItems.length > 0 && (
              <button
                type="button"
                data-testid="pocket-send-to-studio-btn"
                onClick={() => handleComposeWithItems(showcaseItems)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Compose with Trophy Case →
              </button>
            )}
          </>
        }
      >
        <span className="font-sans text-xs text-nous-subtle">
          {selectedItemIds.size > 0
            ? 'Selected pieces stage cleanly onto the Ascension Desk for Studio composition.'
            : 'Select cards to reveal Compose with Pocket, or drag favorites into your Trophy Case.'}
        </span>
      </ChamberContinuityTray>

      {/* Contextual Analytical Instrument: Pocket Refraction (subordinate to collection browsing) */}
      <ChamberInstruments label="Collection Refraction · Optional multimodal reading">
        <section
          className={`rounded-3xl bg-nous-surface paper-container paper-card border border-nous-border overflow-hidden transition-all ${
            isAuditExpanded
              ? 'fixed inset-4 md:inset-10 z-50 overflow-y-auto max-w-7xl mx-auto shadow-2xl'
              : 'shadow-xs'
          }`}
        >
          <div className="p-5 sm:p-7 border-b border-nous-border flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-mono text-xs text-[#0D7A53] dark:text-emerald-400">
                <Sparkles size={14} aria-hidden="true" />
                <span>Pocket Refraction · Generated Interpretation</span>
              </div>
              <h3 className="font-serif italic text-2xl sm:text-3xl text-nous-text">
                {audit ? audit.diagnosisTitle : 'Read aesthetic signals across this collection'}
              </h3>
              <p className="font-sans text-xs text-nous-subtle">
                Scope:{' '}
                <span className="font-medium text-nous-text">
                  {refractionScopeType === 'selected'
                    ? `Selected items (${scopedItemsForRefraction.length})`
                    : refractionScopeType === 'folder'
                    ? `Folder: ${activeFolderName} (${scopedItemsForRefraction.length})`
                    : `Entire Pocket (${items.length} artifacts)`}
                </span>
                {audit?.analyzedAt && (
                  <span className="ml-2 font-mono text-[11px] text-nous-subtle">
                    · Updated {new Date(audit.analyzedAt).toLocaleTimeString()}
                  </span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Scope Selector */}
              <div className="inline-flex rounded-full bg-nous-panel p-1 border border-nous-border">
                <button
                  type="button"
                  onClick={() => setRefractionScopeType('all')}
                  className={`min-h-[34px] px-3 py-1 rounded-full font-mono text-[11px] transition-colors cursor-pointer ${
                    refractionScopeType === 'all'
                      ? 'bg-nous-surface text-nous-text shadow-2xs font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  All ({items.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRefractionScopeType('folder')}
                  className={`min-h-[34px] px-3 py-1 rounded-full font-mono text-[11px] transition-colors cursor-pointer ${
                    refractionScopeType === 'folder'
                      ? 'bg-nous-surface text-nous-text shadow-2xs font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Folder ({activeFolderName.slice(0, 12)})
                </button>
                {selectedItemIds.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setRefractionScopeType('selected')}
                    className={`min-h-[34px] px-3 py-1 rounded-full font-mono text-[11px] transition-colors cursor-pointer ${
                      refractionScopeType === 'selected'
                        ? 'bg-nous-surface text-nous-text shadow-2xs font-semibold'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    Selected ({selectedItemIds.size})
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleRunRefraction()}
                disabled={isCalibrating || scopedItemsForRefraction.length === 0}
                className="min-h-[40px] px-4 py-2 rounded-full bg-nous-text text-nous-base font-sans text-xs font-medium flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-45"
              >
                <RefreshCw size={12} className={isCalibrating ? 'animate-spin' : ''} />
                <span>{isCalibrating ? 'Analyzing…' : 'Re-read'}</span>
              </button>

              <button
                type="button"
                onClick={handleSaveReportToPocket}
                disabled={!audit}
                className="min-h-[40px] px-4 py-2 rounded-full bg-[#109E6C] text-white font-sans text-xs font-medium flex items-center gap-1.5 hover:bg-[#0D7A53] transition-colors cursor-pointer disabled:opacity-45"
              >
                <BookmarkCheck size={13} />
                <span>Save to Pocket</span>
              </button>

              <button
                type="button"
                onClick={() => setIsAuditExpanded(!isAuditExpanded)}
                className="min-h-[40px] px-4 py-2 rounded-full border border-nous-border bg-nous-panel font-sans text-xs text-nous-text hover:border-[#109E6C] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{isAuditExpanded ? 'Close Full View' : 'Read Full Report'}</span>
                {isAuditExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            </div>
          </div>

          {isAuditExpanded && audit && (
            <div className="p-6 sm:p-10 grid lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-8 space-y-8">
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E6F7F0] dark:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-300 font-mono text-[11px] font-medium">
                    <BookmarkCheck size={12} />
                    <span>Generated Editorial Reading · Does not alter approved Tailor profile</span>
                  </span>
                  <h3 className="font-serif italic text-3xl sm:text-4xl text-nous-text leading-tight">
                    {audit.diagnosisTitle}
                  </h3>
                  <p className="font-serif italic text-xl text-nous-subtle leading-relaxed">
                    “{audit.summaryQuote}”
                  </p>
                </div>

                {/* Observed Characteristics vs Interpretive Hypotheses */}
                <div className="grid sm:grid-cols-2 gap-6 bg-nous-panel p-5 rounded-2xl border border-nous-border">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#0D7A53] dark:text-emerald-400">
                      <Layers size={14} />
                      <span>01 · Observed Characteristics</span>
                    </div>
                    <div className="space-y-2.5 text-xs">
                      <div>
                        <span className="font-mono text-[11px] text-nous-subtle block">
                          Observed Materials &amp; Media
                        </span>
                        <p className="font-serif italic text-sm text-nous-text">
                          {audit.observedCharacteristics?.materialsAndTextures.join(' · ') ||
                            'No concrete material observations recorded.'}
                        </p>
                      </div>
                      <div>
                        <span className="font-mono text-[11px] text-nous-subtle block">
                          Compositional Forms
                        </span>
                        <p className="font-sans text-xs text-nous-subtle">
                          {audit.observedCharacteristics?.compositionalForms.join('; ') ||
                            'No compositional forms logged.'}
                        </p>
                      </div>
                      {audit.observedCharacteristics?.paletteAndLight && (
                        <div className="flex items-center gap-1.5 pt-1">
                          {audit.observedCharacteristics.paletteAndLight.map((hex: string, i: number) => (
                            <div
                              key={i}
                              title={hex}
                              className="w-5 h-5 rounded-full border border-nous-border"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3 sm:border-l sm:border-nous-border sm:pl-6">
                    <div className="flex items-center gap-2 font-mono text-xs font-semibold text-nous-text">
                      <Compass size={14} />
                      <span>02 · Interpretive Hypotheses</span>
                    </div>
                    <div className="space-y-2.5 text-xs">
                      <div>
                        <span className="font-mono text-[11px] text-nous-subtle block">
                          Proposed Archetype
                        </span>
                        <p className="font-serif italic text-sm text-nous-text">
                          {audit.interpretiveHypotheses?.culturalArchetype || 'Unassigned'}
                        </p>
                      </div>
                      <div>
                        <span className="font-mono text-[11px] text-nous-subtle block">
                          Interpretive Tension
                        </span>
                        <p className="font-sans text-xs text-nous-subtle">
                          {audit.interpretiveHypotheses?.criticalTension || 'None noted'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Editorial Sections */}
                <div className="pt-4 border-t border-nous-border grid sm:grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 font-mono text-xs text-nous-subtle">
                      <Layers size={12} />
                      <span>Material Provenance</span>
                    </div>
                    <p className="font-serif italic text-base text-nous-text leading-relaxed">
                      {audit.materialProvenance}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 font-mono text-xs text-nous-subtle">
                      <FileText size={12} />
                      <span>Semiotic Density</span>
                    </div>
                    <p className="font-serif italic text-base text-nous-text leading-relaxed">
                      {audit.semioticDensity}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 font-mono text-xs text-nous-subtle">
                      <Eye size={12} />
                      <span>Aesthetic Trajectory</span>
                    </div>
                    <p className="font-serif italic text-base text-nous-text leading-relaxed">
                      {audit.aestheticTrajectory}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 font-mono text-xs text-nous-subtle">
                      <ShieldAlert size={12} />
                      <span>Structural Risk</span>
                    </div>
                    <p className="font-serif italic text-base text-nous-text leading-relaxed">
                      {audit.structuralRisk}
                    </p>
                  </div>
                </div>

                {/* Source-Item Traceability */}
                {audit.sourceItemIds && audit.sourceItemIds.length > 0 && (
                  <div className="pt-4 border-t border-nous-border space-y-2">
                    <span className="block font-mono text-xs text-nous-subtle">
                      Cited Source Artifacts ({audit.sourceItemIds.length})
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {audit.sourceItemIds.map((id) => {
                        const item = items.find((i) => i.id === id);
                        const title = item ? describePocketArtifact(item).title : id;
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-nous-panel border border-nous-border font-mono text-[11px] text-nous-text"
                          >
                            <span className="font-semibold text-[#0D7A53] dark:text-emerald-400">{id}</span>
                            <span className="text-nous-subtle">·</span>
                            <span className="font-serif italic">{title}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Diagnostic Column */}
              <div className="lg:col-span-4 lg:border-l border-nous-border lg:pl-8 flex flex-col items-center text-center space-y-6">
                <div className="relative w-32 h-32 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-120" viewBox="0 0 120 120" aria-hidden="true">
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      fill="none"
                      stroke="currentColor"
                      className="text-nous-border"
                      strokeWidth="3"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      fill="none"
                      stroke="#109E6C"
                      strokeWidth="3"
                      strokeDasharray="314"
                      strokeDashoffset={314 - (314 * (audit.resonanceScore ?? 0)) / 100}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-sans font-bold text-3xl text-nous-text tabular-nums">
                      {audit.resonanceScore ?? 0}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                      Resonance
                    </span>
                  </div>
                </div>

                <div className="w-full space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-nous-subtle">
                    <span>Stability</span>
                    <span>{audit.stabilityPercent}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-nous-panel rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#109E6C]"
                      style={{ width: `${audit.stabilityPercent}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block font-mono text-xs text-nous-subtle">
                    Chromatic Mandate
                  </span>
                  <p className="font-serif italic text-base text-nous-text leading-relaxed">
                    {audit.chromaticMandate}
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      </ChamberInstruments>

      {circulatePocketZine && (
        <CirculateModal
          isOpen={Boolean(circulatePocketZine)}
          onClose={() => setCirculatePocketZine(null)}
          zine={circulatePocketZine}
          authorHandle={profile?.handle || 'subject_01'}
          onSuccess={() => {
            setCirculatePocketZine(null);
          }}
        />
      )}

      <AscensionDrawerModal
        isOpen={showAscensionDrawer}
        onClose={() => setShowAscensionDrawer(false)}
        uid={uid}
        destination="zine_image_plate"
        initialFocusObjectId={ascensionFocusObjectId}
        onSelectionsChange={(next) => setAscensionSelections(next)}
        onAssetsIngested={() => {
          void fetchPocketItems(uid).then((refreshed) => setItems(refreshed));
        }}
      />
    </div>
  );
};

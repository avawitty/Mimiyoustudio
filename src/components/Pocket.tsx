import { matchesPocketSearch, isPocketScopeSelected } from '../utils/pocketSearch';
import { fetchCompleteFolders, saveCompletePocketItem, saveCompleteFolder, deleteCompleteFolder, updateCompletePocket } from '../services/workspaceRecords';
import React, { useEffect, useState, useMemo } from 'react';
import {
  ClinicalAuditReport,
  PocketItem,
  PocketFolder,
  ZineMetadata,
  Anchor,
  RefractionScope,
} from '../types';
import { fetchPocketItems, deleteFromPocket, fetchUserZines } from '../services/firebase';
import {
  getLocalAnchors,
  getSavedRefractionAudit,
  saveRefractionAuditLocally,
} from '../services/localArchive';
import { generateClinicalAudit } from '../services/geminiService';
import { useUser } from '../contexts/UserContext';
import { CirculateModal } from './CirculateModal';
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
  FolderPlus,
  Tag,
  Check,
  ChevronDown,
  ChevronUp,
  CheckSquare,
  Square,
  Edit2,
  Compass,
  ArrowRight,
  BookmarkCheck,
  BookOpen,
  User,
  Anchor as AnchorIcon,
  Box,
  Plus,
} from 'lucide-react';
import {
  calculatePocketCapacity,
  createEditorialSvgDataUri,
  generateDynamicRefractionAudit,
  analyzePocketCollectionDeterministically,
} from '../utils/zineLogic';

type PocketFilter = 'all' | 'image' | 'zine_card' | 'palette' | 'omen' | 'mirror_reading' | 'script';

export const Pocket: React.FC<{
  onSelectZine: (zine: ZineMetadata) => void;
  onComposeInStudio?: () => void;
  activeTab?: string;
  onChangeTab?: (tab: any) => void;
}> = ({ onSelectZine, onComposeInStudio, activeTab = 'pocket', onChangeTab }) => {
  const { user, profile } = useUser();
  const uid = user?.uid || 'ghost_user';

  const [items, setItems] = useState<PocketItem[]>([]);
  const [folders, setFolders] = useState<PocketFolder[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<string>('all');
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [isFoldersDrawerOpen, setIsFoldersDrawerOpen] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');

  // Item Multiselect State
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());

  // Refraction Scope: 'all' | 'folder' | 'selected'
  const [refractionScopeType, setRefractionScopeType] = useState<'all' | 'folder' | 'selected'>('all');

  // Report display: Collapsed by default; expandable after generation or when user toggles
  const [isAuditExpanded, setIsAuditExpanded] = useState<boolean>(false);

  const [anchors, setAnchors] = useState<Anchor[]>([]);
  const [loading, setLoading] = useState(true);
  const [saveError, setSaveError] = useState('');
  const reportError = (error: unknown) => setSaveError(error instanceof Error ? error.message : 'Could not save. Keep this page open and retry.');
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [audit, setAudit] = useState<ClinicalAuditReport | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<PocketFilter>('all');

  // Incremental pagination: show 12 at a time with "Show More"
  const [visibleCount, setVisibleCount] = useState<number>(12);
  const [circulatePocketZine, setCirculatePocketZine] = useState<ZineMetadata | null>(null);

  useEffect(() => {
    const loadPocket = async () => {
      setLoading(true);
      try {
        const data = await fetchPocketItems(uid);
        setItems(data);
        const savedFolders = await fetchCompleteFolders(uid);
        setFolders(savedFolders);
        setAnchors(getLocalAnchors(uid).filter((a) => a.approvalState === 'approved'));

        // Load persisted refraction report or generate dynamic initial report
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
  }, [uid]);

  const handleSaveReportToPocket = (...args: Parameters<typeof handleSaveReportToPocketImpl>) => handleSaveReportToPocketImpl(...args).catch(reportError);
  const handleBatchAssignFolder = (...args: Parameters<typeof handleBatchAssignFolderImpl>) => handleBatchAssignFolderImpl(...args).catch(reportError);
  const handleCreateFolder = (...args: Parameters<typeof handleCreateFolderImpl>) => handleCreateFolderImpl(...args).catch(reportError);
  const handleSaveRenameFolder = (...args: Parameters<typeof handleSaveRenameFolderImpl>) => handleSaveRenameFolderImpl(...args).catch(reportError);
  const handleDeleteFolder = (...args: Parameters<typeof handleDeleteFolderImpl>) => handleDeleteFolderImpl(...args).catch(reportError);
  const handleAssignFolder = (...args: Parameters<typeof handleAssignFolderImpl>) => handleAssignFolderImpl(...args).catch(reportError);
  const handleToggleItemAnchor = (...args: Parameters<typeof handleToggleItemAnchorImpl>) => handleToggleItemAnchorImpl(...args).catch(reportError);
  const handleDelete = (...args: Parameters<typeof handleDeleteImpl>) => handleDeleteImpl(...args).catch(reportError);
  const handleBatchDeleteSelected = (...args: Parameters<typeof handleBatchDeleteSelectedImpl>) => handleBatchDeleteSelectedImpl(...args).catch(reportError);

  // Determine items in current active filter & folder
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesType =
        filter === 'all' ||
        item.type === filter ||
        (filter === 'omen' && (item.type === 'omen' || item.type === 'mirror_reading'));
      const matchesFolder = activeFolderId === 'all' || item.folderId === activeFolderId;
      return matchesType && matchesFolder && matchesPocketSearch(item, searchQuery);
    });
  }, [items, filter, activeFolderId, searchQuery]);

  useEffect(() => setVisibleCount(12), [searchQuery, filter, activeFolderId]);
  const allInScopeSelected = isPocketScopeSelected(filteredItems.map(item => item.id), selectedItemIds);

  // Determine items within the active Refraction Scope
  const scopedItemsForRefraction = useMemo(() => {
    if (refractionScopeType === 'selected') {
      const selected = items.filter((i) => selectedItemIds.has(i.id));
      return selected.length > 0 ? selected : filteredItems;
    }
    if (refractionScopeType === 'folder') {
      return activeFolderId === 'all'
        ? items
        : items.filter((i) => i.folderId === activeFolderId);
    }
    return items;
  }, [items, filteredItems, selectedItemIds, refractionScopeType, activeFolderId]);

  // Handle dynamic multimodal refraction
  const handleRunRefraction = async (overrideItems?: PocketItem[]) => {
    const targetItems = overrideItems || scopedItemsForRefraction;
    setIsCalibrating(true);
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
      setIsAuditExpanded(true); // Automatically expand once new analysis is generated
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
        metaphor: audit.summaryQuote,
        colors: audit.observedCharacteristics?.paletteAndLight || ['#109E6C', '#141413'],
        savedReport: audit,
      },
    };
    await saveCompletePocketItem(uid, item);
    setItems((prev) => [item, ...prev]);
    alert('Audit report successfully saved to Pocket.');
  };

  // Multiselect actions
  const handleToggleSelectItem = (id: string) => {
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
    if (allInScopeSelected) {
      setSelectedItemIds(prev => new Set([...prev].filter(id => !filteredItems.some(item => item.id === id))));
    } else {
      setSelectedItemIds(prev => new Set([...prev, ...filteredItems.map(item => item.id)]));
    }
  };

  const handleClearSelection = () => {
    setSelectedItemIds(new Set());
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
    for (const id of selectedItemIds) updated = await updateCompletePocket(uid, id, { folderId: targetFolderId });
    setItems(updated);
    setSelectedItemIds(new Set());
  };

  const handleBatchDeleteSelectedImpl = async () => {
    if (!window.confirm(`Delete ${selectedItemIds.size} selected artifacts?`)) return;
    const idsToDelete = Array.from(selectedItemIds);
    for (const id of idsToDelete) {
      await deleteFromPocket(uid, id);
    }
    setItems((prev) => prev.filter((i) => !selectedItemIds.has(i.id)));
    setSelectedItemIds(new Set());
  };

  // Folder Actions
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
  };

  const handleStartRenameFolder = (f: PocketFolder) => {
    setEditingFolderId(f.id);
    setEditingFolderName(f.name);
  };

  const handleSaveRenameFolderImpl = async () => {
    if (!editingFolderId || !editingFolderName.trim()) return;
    const current = folders.find(folder => folder.id === editingFolderId);
    if (!current) return;
    await saveCompleteFolder(uid, { ...current, name: editingFolderName.trim(), updatedAt: Date.now() });
    const updated = await fetchCompleteFolders(uid);
    setFolders(updated);
    setEditingFolderId(null);
    setEditingFolderName('');
  };

  const handleDeleteFolderImpl = async (folderId: string) => {
    const folderName = folders.find((f) => f.id === folderId)?.name || 'this folder';
    if (!window.confirm(`Delete folder "${folderName}"? All contained artifacts will safely return to All Artifacts.`)) {
      return;
    }
    // Safely delete folder without losing items
    const { updatedFolders, updatedItems } = await deleteCompleteFolder(uid, folderId);
    setFolders(updatedFolders);
    setItems(updatedItems);
    if (activeFolderId === folderId) setActiveFolderId('all');
  };

  const handleAssignFolderImpl = async (itemId: string, folderId: string | undefined) => {
    const updated = await updateCompletePocket(uid, itemId, { folderId });
    setItems(updated);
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
  };

  const handleOpenSavedZine = async (zineId?: string) => {
    const all = await fetchUserZines(uid);
    const found = all.find((z) => z.id === zineId);
    if (found) onSelectZine(found);
    else setSaveError('This referenced edition is unavailable. No other edition has been substituted.');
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

  const collectionIntel = useMemo(
    () => analyzePocketCollectionDeterministically(activeFolderId, filteredItems),
    [activeFolderId, filteredItems]
  );

  const { totalIndexed } = calculatePocketCapacity(items.length);
  const displayedItems = filteredItems.slice(0, visibleCount);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
      {saveError && <p role="alert">{saveError}</p>}
        <Loader2 className="animate-spin text-nous-subtle" size={24} />
      </div>
    );
  }

  const activeFolderName =
    activeFolderId === 'all'
      ? 'All Artifacts'
      : folders.find((f) => f.id === activeFolderId)?.name || 'Active Folder';

  return (
    <div className="space-y-10">
      {saveError && <p role="alert">{saveError}</p>}
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border-b border-nous-border pb-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <h2 className="font-serif italic text-4xl text-nous-text">The Pocket.</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F0] text-[#0D7A53] font-mono text-[9px] uppercase tracking-wider font-semibold">
              Uncapped Archive
            </span>
          </div>
          <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.26em] text-nous-subtle">
            LIVING ARCHIVE // MULTIMODAL REFRACTION & RECURRING SIGNAL EXTRACTION
          </p>
        </div>

        {/* Retrieval and composition remain independent of AI analysis. */}
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          {onComposeInStudio && <button type="button" onClick={onComposeInStudio}
            className="min-h-11 px-5 py-3 bg-nous-text text-nous-base rounded-full text-sm">
            Compose with Pocket →
          </button>}
          <div className="space-y-1 text-left sm:text-right">
            <div className="text-[9px] font-mono uppercase tracking-[0.2em] text-nous-subtle tabular-nums">
              TOTAL INDEXED: <span className="text-nous-text font-semibold">{totalIndexed} ARTIFACTS</span>
            </div>
            <div className="font-sans text-[10px] text-zinc-500">
              Paginated incremental loading active
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleRunRefraction()}
            disabled={isCalibrating || items.length === 0}
            className="px-6 py-3 rounded-full bg-[#141413] hover:bg-zinc-800 text-white font-sans text-[10px] font-semibold uppercase tracking-[0.24em] flex items-center gap-2.5 transition-all shadow-md cursor-pointer disabled:opacity-50"
          >
            {isCalibrating ? (
              <>
                <Loader2 size={13} className="animate-spin text-emerald-400" />
                <span>REFRACTING SIGNALS...</span>
              </>
            ) : (
              <>
                <Sparkles size={13} className="text-emerald-400" />
                <span>REFRACT COLLECTION</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Horizontal Scrollable Named Tag Section beneath Header */}
      <div
        role="navigation"
        aria-label="Atelier Sub-Chamber Tags"
        className="overflow-x-auto whitespace-nowrap flex items-center gap-2.5 pb-3 pt-1 border-b border-nous-border/60 no-scrollbar"
      >
        {(
          [
            { id: 'pocket', label: 'THE POCKET (FOLDERS & INTEL)', icon: Folder },
            { id: 'issues', label: 'STANDS (ISSUE SHELF)', icon: BookOpen },
            { id: 'dolls', label: 'DOLL CABINET (CHARACTERS)', icon: User },
            { id: 'anchors', label: 'SEMANTIC MARKERS (*TAGS)', icon: AnchorIcon },
            { id: 'specimens', label: 'SPECIMEN CABINET (*BOXES)', icon: Box },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab?.(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`px-4 py-2 rounded-full text-[10px] font-sans font-semibold uppercase tracking-[0.2em] flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#141413] text-white shadow-xs'
                  : 'border border-nous-border/80 bg-white dark:bg-[#121110] text-nous-subtle hover:text-nous-text shadow-2xs'
              }`}
            >
              <Icon size={12} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Understated Collection Folders in a Collapsible Drawer (IMG_5600 reference) */}
      <div className="rounded-3xl bg-white dark:bg-[#121110] paper-card border border-nous-border/80 overflow-hidden shadow-xs">
        <div
          className="px-5 py-3.5 flex items-center justify-between cursor-pointer select-none bg-[#FCFBF8]/60 dark:bg-zinc-900/40"
        >
          <button type="button" aria-expanded={isFoldersDrawerOpen} aria-controls="pocket-folders"
            onClick={() => setIsFoldersDrawerOpen(value => !value)}
            className="flex items-center gap-2.5 min-h-11 text-left">
            <Folder size={14} className="text-[#109E6C]" />
            <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] font-semibold text-nous-text">
              Collection Folders ({folders.length})
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#E6F7F0] text-[#0D7A53] font-mono text-[9px] font-bold">
              {activeFolderId === 'all' ? 'All Artifacts' : activeFolderName}
            </span>
            {isFoldersDrawerOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowNewFolderInput(!showNewFolderInput);
                setIsFoldersDrawerOpen(true);
              }}
              title="Add new folder"
              aria-label="Add new folder"
              className="w-7 h-7 rounded-full bg-nous-panel border border-nous-border flex items-center justify-center text-nous-text hover:border-[#109E6C] transition-colors"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>

        {isFoldersDrawerOpen && (
          <div id="pocket-folders" className="p-5 space-y-4 border-t border-nous-border bg-white dark:bg-zinc-900">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveFolderId('all');
                  if (refractionScopeType === 'folder') setRefractionScopeType('all');
                }}
                className={`px-3.5 py-1.5 rounded-full font-sans text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-1.5 transition-all ${
                  activeFolderId === 'all'
                    ? 'bg-[#109E6C] text-white shadow-xs'
                    : 'bg-[#F4F0E8] text-nous-subtle hover:text-nous-text'
                }`}
              >
                <Folder size={12} />
                <span>All Artifacts ({items.length})</span>
              </button>

              {folders.map((f) => {
                const active = activeFolderId === f.id;
                const parent = f.parentFolderId
                  ? folders.find((p) => p.id === f.parentFolderId)
                  : null;
                const count = items.filter((i) => i.folderId === f.id).length;
                const isEditingThis = editingFolderId === f.id;

                if (isEditingThis) {
                  return (
                    <div key={f.id} className="inline-flex items-center gap-1.5 bg-[#F4F0E8] rounded-full px-3 py-1">
                      <input
                        type="text"
                        autoFocus
                        value={editingFolderName}
                        onChange={(e) => setEditingFolderName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRenameFolder();
                          if (e.key === 'Escape') setEditingFolderId(null);
                        }}
                        className="bg-transparent font-sans text-[10px] font-semibold uppercase tracking-wider text-nous-text focus:outline-none w-28"
                      />
                      <button
                        type="button"
                        onClick={handleSaveRenameFolder}
                        className="text-[#0D7A53] hover:text-[#109E6C] font-mono text-[9px] font-bold"
                      >
                        SAVE
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingFolderId(null)}
                        className="text-zinc-400 hover:text-black font-mono text-[9px]"
                      >
                        ✕
                      </button>
                    </div>
                  );
                }

                return (
                  <div key={f.id} className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFolderId(f.id);
                      }}
                      className={`px-3.5 py-1.5 rounded-full font-sans text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-1.5 transition-all ${
                        active
                          ? 'bg-[#109E6C] text-white shadow-xs'
                          : 'bg-[#F4F0E8] text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      <Folder size={12} />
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
                      className="text-zinc-400 hover:text-zinc-800 p-1 transition-colors"
                    >
                      <Edit2 size={11} />
                    </button>

                    {folders.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFolder(f.id)}
                        aria-label={`Delete folder ${f.name} (preserves items)`}
                        title="Delete folder (preserves all items in All Artifacts)"
                        className="text-zinc-400 hover:text-red-600 p-1 transition-colors"
                      >
                        <Trash2 size={11} />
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
                  placeholder={
                    activeFolderId !== 'all'
                      ? 'Nested sub-folder title...'
                      : 'Top-level folder title...'
                  }
                  className="flex-1 min-w-[220px] rounded-xl bg-[#F4F0E8] border border-nous-border px-3.5 py-2 font-serif text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
                <button
                  type="button"
                  onClick={handleCreateFolder}
                  className="px-5 py-2 rounded-full bg-[#141413] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-zinc-800 transition-colors"
                >
                  Create Folder
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <label className="block space-y-2 font-sans text-sm text-nous-text">
        <span>Retrieve from Pocket</span>
        <input type="search" value={searchQuery} onChange={event => setSearchQuery(event.target.value)}
          placeholder="Search titles, notes or artifact identifiers"
          className="w-full min-h-11 px-4 py-3 border border-nous-border bg-nous-surface rounded-xl" />
        <span role="status" className="block text-xs text-nous-subtle">{filteredItems.length} matching artifacts. Search runs locally, without AI.</span>
      </label>

      {/* Minimalist Select Items Bar */}
      <div className="px-5 py-3 rounded-2xl bg-white dark:bg-[#121110] border border-nous-border/80 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSelectAllInScope}
            className="inline-flex items-center gap-2 font-sans text-[10px] font-semibold uppercase tracking-wider text-nous-text hover:text-[#0D7A53] transition-colors"
          >
            {allInScopeSelected ? (
              <CheckSquare size={14} className="text-[#109E6C]" />
            ) : (
              <Square size={14} className="text-zinc-400" />
            )}
            <span>Select Items</span>
          </button>
          <span className="text-zinc-300">·</span>
          <button
            type="button"
            onClick={handleSelectAllInScope}
            className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-600 hover:text-black"
          >
            {allInScopeSelected
              ? 'Deselect All'
              : 'Select All'}
          </button>
          {selectedItemIds.size > 0 && (
            <span className="px-2 py-0.5 rounded bg-[#E6F7F0] text-[#0D7A53] font-mono text-[9px] font-bold">
              {selectedItemIds.size} Selected
            </span>
          )}
        </div>

        {selectedItemIds.size > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRefractSelectedItems}
              disabled={isCalibrating}
              className="px-3.5 py-1.5 rounded-full bg-[#141413] text-white font-sans text-[9px] font-semibold uppercase tracking-wider flex items-center gap-1.5"
            >
              <Sparkles size={11} className="text-emerald-400" />
              <span>Refract ({selectedItemIds.size})</span>
            </button>
            <select
              aria-label="Move selected items to folder"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value !== '') {
                  handleBatchAssignFolder(e.target.value === 'unfiled' ? undefined : e.target.value);
                }
              }}
              className="rounded-full bg-white border border-nous-border px-3 py-1.5 font-mono text-[9px] text-nous-text focus:outline-none"
            >
              <option value="" disabled>Move to Folder...</option>
              <option value="unfiled">Unfiled</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleBatchDeleteSelected}
              className="text-zinc-400 hover:text-red-600 p-1"
              title="Delete Selected"
            >
              <Trash2 size={13} />
            </button>
            <button
              type="button"
              onClick={handleClearSelection}
              className="font-mono text-[9px] text-zinc-500 hover:text-black"
            >
              Clear
            </button>
          </div>
        ) : (
          <div className="text-[9.5px] font-mono uppercase tracking-widest text-nous-subtle">
            Select items to analyze or organize
          </div>
        )}
      </div>

      {/* Filter Tabs Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-nous-border pb-3">
        <div className="flex flex-wrap items-center gap-6">
          {(
            [
              { id: 'all', label: 'EVERYTHING' },
              { id: 'image', label: 'VISIONS' },
              { id: 'zine_card', label: 'ISSUES' },
              { id: 'omen', label: 'MIRROR' },
              { id: 'script', label: 'SCRIPTS' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`pb-2 font-sans text-[10px] uppercase tracking-[0.24em] transition-colors ${
                filter === tab.id
                  ? 'text-[#0D7A53] border-b-2 border-[#109E6C] font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="font-mono text-[9px] text-zinc-400 uppercase tracking-widest">
          SHOWING {Math.min(visibleCount, filteredItems.length)} OF {filteredItems.length} ARTIFACTS
        </div>
      </div>

      {/* 3-Column Specimen Cards Grid with Individual Multiselect */}
      {filteredItems.length === 0 ? (
        <div className="py-20 text-center rounded-2xl border border-nous-border bg-white/40 dark:bg-white/[0.02]">
          <p className="font-serif italic text-2xl text-nous-subtle">
            No artifacts match this search, folder or category.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {displayedItems.map((item) => {
            const isSelected = selectedItemIds.has(item.id);
            return (
              <div
                key={item.id}
                className={`mimi-card p-6 flex flex-col justify-between space-y-5 group relative transition-all ${
                  isSelected
                    ? 'ring-2 ring-[#109E6C] bg-[#FAFDFB]'
                    : 'hover:border-zinc-400'
                }`}
              >
                {/* Multiselect Checkbox Overlay in Card Header */}
                <div className="flex items-center justify-between pb-1">
                  <button
                    type="button"
                    onClick={() => handleToggleSelectItem(item.id)}
                    aria-label={`Select item ${item.id}`}
                    className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider text-zinc-500 hover:text-black transition-colors"
                  >
                    {isSelected ? (
                      <CheckSquare size={14} className="text-[#109E6C]" />
                    ) : (
                      <Square size={14} className="text-zinc-300 group-hover:text-zinc-500" />
                    )}
                    <span>{isSelected ? 'Selected' : 'Select'}</span>
                  </button>

                  <span className="font-mono text-[8px] uppercase tracking-widest text-zinc-400">
                    {item.id}
                  </span>
                </div>

                {item.type === 'image' && (
                  <div className="space-y-4">
                    <div className="relative aspect-square bg-zinc-100 dark:bg-zinc-800 rounded-xl overflow-hidden">
                      <img
                        src={
                          item.content.imageUrl ||
                          createEditorialSvgDataUri(item.content.prompt || 'Saved Plate', 'Plate')
                        }
                        alt={item.content.prompt || 'Saved plate'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        aria-label={`Remove Pocket item ${item.id}`}
                        onClick={() => handleDelete(item.id)}
                        className="absolute top-3 right-3 w-7 h-7 rounded-full bg-black/50 text-white/80 hover:text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <p className="font-serif italic text-sm text-zinc-600 dark:text-zinc-300 line-clamp-2 leading-relaxed">
                      “{item.content.prompt}”
                    </p>
                  </div>
                )}

                {item.type === 'zine_card' && (
                  <div className="space-y-6 pt-2">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <span className="block font-mono text-[8px] uppercase tracking-[0.22em] text-zinc-400">
                          ISSUE ARCHIVE
                        </span>
                        <h4 className="font-serif italic text-2xl text-zinc-900 dark:text-white">
                          {item.content.zineTitle}
                        </h4>
                      </div>
                      <FileText size={16} className="text-zinc-300" />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenSavedZine(item.content.zineId)}
                        className="flex-1 py-2.5 rounded-md border border-zinc-200 dark:border-zinc-700 hover:border-black dark:hover:border-white font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-900 dark:text-white transition-colors"
                      >
                        RE-OPEN
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCirculatePocketZine(item)}
                        className="px-4 py-2.5 rounded-md bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[9px] font-bold uppercase tracking-[0.18em] transition-colors flex items-center gap-1 shadow-2xs"
                      >
                        <span>CIRCULATE ↗</span>
                      </button>
                    </div>
                  </div>
                )}

                {(item.type === 'omen' || item.type === 'mirror_reading') && (
                  <div className="py-4 space-y-3">
                    <span className="block font-mono text-[8px] uppercase tracking-[0.22em] text-zinc-400">
                      {item.type === 'mirror_reading' ? 'OBSIDIAN MIRROR READING' : 'OBSIDIAN OMEN'}
                    </span>
                    <p className="font-serif italic text-xl text-zinc-900 dark:text-white leading-snug">
                      “{item.content.omenText || item.content.mirrorReading?.reflectiveInterpretation}”
                    </p>
                    {item.content.mirrorReading?.todaysMotif?.title && (
                      <span className="inline-block mt-2 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 font-mono text-[8px] uppercase tracking-wider text-emerald-400">
                        {item.content.mirrorReading.todaysMotif.title}
                      </span>
                    )}
                  </div>
                )}

                {item.type === 'script' && (
                  <div className="py-4 space-y-3">
                    <span className="block font-mono text-[8px] uppercase tracking-[0.22em] text-zinc-400">
                      {item.content.scriptHeadline || 'SONIC DECOUPLING'}
                    </span>
                    <p className="font-serif italic text-base text-zinc-700 dark:text-zinc-300 line-clamp-4">
                      {item.content.scriptBody}
                    </p>
                  </div>
                )}

                {/* Folder Assignment & Semantic Anchor Tagging */}
                <div className="space-y-3 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[8px] uppercase tracking-widest text-zinc-400">
                      FOLDER:
                    </span>
                    <select
                      aria-label={`Assign folder for item ${item.id}`}
                      value={item.folderId || ''}
                      onChange={(e) =>
                        handleAssignFolder(item.id, e.target.value ? e.target.value : undefined)
                      }
                      className="rounded-lg bg-[#F4F0E8] border border-nous-border px-2.5 py-1 font-mono text-[9px] text-nous-text focus:outline-none"
                    >
                      <option value="">Unfiled (All)</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {anchors.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1 font-mono text-[8px] uppercase tracking-widest text-zinc-400">
                        <Tag size={10} />
                        <span>SEMANTIC ANCHORS</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {anchors.slice(0, 4).map((a) => {
                          const attached = (item.anchorIds || []).includes(a.id);
                          return (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => handleToggleItemAnchor(item, a.id)}
                              className={`px-2 py-0.5 rounded-full font-mono text-[8px] uppercase tracking-wider flex items-center gap-1 transition-all ${
                                attached
                                  ? 'bg-[#109E6C] text-white'
                                  : 'bg-[#F4F0E8] text-nous-subtle hover:text-nous-text'
                              }`}
                            >
                              {attached && <Check size={8} />}
                              <span>{a.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-between items-center text-[9px] font-mono uppercase tracking-[0.18em] text-zinc-400 tabular-nums pt-1">
                    <span>{new Date(item.savedAt).toLocaleDateString()}</span>
                    <div className="flex items-center gap-3">
                      <span>{item.type.replace('_', ' ')}</span>
                      {item.type !== 'image' && (
                        <button
                          type="button"
                          aria-label={`Delete item ${item.id}`}
                          onClick={() => handleDelete(item.id)}
                          className="text-zinc-400 hover:text-red-500 transition-colors"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination / Incremental Loading (Load More Button) */}
      {filteredItems.length > visibleCount && (
        <div className="pt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + 12)}
            className="px-6 py-2.5 rounded-full border border-nous-border bg-white text-nous-text font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:border-black transition-colors"
          >
            Show More Artifacts (+12)
          </button>
        </div>
      )}

      {/* Circulate Pocket Draft Modal */}
      {/* POCKET REFRACTION: DYNAMIC MULTIMODAL AUDIT REPORT (Collapsible Drawer, Full-Screen when expanded, with Save to Pocket) */}
      <section className={`rounded-3xl bg-white dark:bg-[#121110] paper-container paper-card border border-nous-border/80 overflow-hidden transition-all ${isAuditExpanded ? 'fixed inset-4 md:inset-10 z-50 overflow-y-auto max-w-7xl mx-auto shadow-2xl' : 'shadow-sm'}`}>
        {/* Accordion / Trigger Header */}
        <div className="p-6 sm:p-8 border-b border-nous-border/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[10px] font-sans font-semibold uppercase tracking-[0.26em] text-[#0D7A53]">
              <Sparkles size={13} className="text-[#109E6C]" />
              <span>POCKET REFRACTION // DYNAMIC MULTIMODAL AUDIT</span>
            </div>
            <h3 className="font-serif italic text-2xl sm:text-3xl text-zinc-900 dark:text-white">
              {audit ? audit.diagnosisTitle : 'Read the Collection’s Aesthetic Signals'}
            </h3>
            <p className="font-sans text-[11px] text-zinc-500">
              Active Scope:{' '}
              <span className="font-semibold text-zinc-800 uppercase font-mono">
                {refractionScopeType === 'selected'
                  ? `Selected Items (${scopedItemsForRefraction.length})`
                  : refractionScopeType === 'folder'
                  ? `Folder: ${activeFolderName} (${scopedItemsForRefraction.length})`
                  : `Entire Pocket (${items.length} Artifacts)`}
              </span>
              {audit?.analyzedAt && (
                <span className="ml-3 text-zinc-400 font-mono text-[9px]">
                  Refracted: {new Date(audit.analyzedAt).toLocaleTimeString()}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Scope Selector Filter */}
            <div className="inline-flex rounded-full bg-[#F4F0E8] p-1 border border-nous-border">
              <button
                type="button"
                onClick={() => setRefractionScopeType('all')}
                className={`px-3 py-1 rounded-full font-mono text-[9px] uppercase tracking-wider transition-all ${
                  refractionScopeType === 'all'
                    ? 'bg-white text-zinc-900 shadow-2xs font-semibold'
                    : 'text-zinc-500 hover:text-black'
                }`}
              >
                All ({items.length})
              </button>
              <button
                type="button"
                onClick={() => setRefractionScopeType('folder')}
                className={`px-3 py-1 rounded-full font-mono text-[9px] uppercase tracking-wider transition-all ${
                  refractionScopeType === 'folder'
                    ? 'bg-white text-zinc-900 shadow-2xs font-semibold'
                    : 'text-zinc-500 hover:text-black'
                }`}
              >
                Folder ({activeFolderName.slice(0, 10)})
              </button>
              {selectedItemIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setRefractionScopeType('selected')}
                  className={`px-3 py-1 rounded-full font-mono text-[9px] uppercase tracking-wider transition-all ${
                    refractionScopeType === 'selected'
                      ? 'bg-white text-zinc-900 shadow-2xs font-semibold'
                      : 'text-zinc-500 hover:text-black'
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
              className="px-4 py-2 rounded-full bg-[#141413] text-white font-sans text-[9.5px] font-semibold uppercase tracking-[0.2em] flex items-center gap-1.5 hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <RefreshCw size={11} className={isCalibrating ? 'animate-spin' : ''} />
              <span>{isCalibrating ? 'Analyzing...' : 'Re-Read'}</span>
            </button>

            {/* Save to Pocket Button on Reports */}
            <button
              type="button"
              onClick={handleSaveReportToPocket}
              disabled={!audit}
              className="px-4 py-2 rounded-full bg-[#109E6C] text-white font-sans text-[9.5px] font-semibold uppercase tracking-[0.2em] flex items-center gap-1.5 hover:opacity-90 transition-opacity"
            >
              <BookmarkCheck size={11} />
              <span>Save to Pocket</span>
            </button>

            {/* Expand / Collapse / Full-Screen Toggle */}
            <button
              type="button"
              onClick={() => setIsAuditExpanded(!isAuditExpanded)}
              className="px-4 py-2 rounded-full border border-nous-border font-mono text-[9.5px] uppercase tracking-wider text-zinc-700 hover:text-black flex items-center gap-1.5 transition-colors"
            >
              <span>{isAuditExpanded ? 'Close Full-Screen' : 'Expand Report'}</span>
              {isAuditExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>
        </div>

        {/* Collapsible Audit Body */}
        {isAuditExpanded && audit && (
          <div className="p-8 md:p-12 grid lg:grid-cols-12 gap-10 items-start animate-in fade-in duration-200">
            <div className="lg:col-span-8 space-y-8">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E6F7F0] text-[#0D7A53] font-mono text-[9px] uppercase tracking-wider font-semibold">
                  <BookmarkCheck size={11} />
                  <span>SPECIALIZED EDITORIAL READING</span>
                </div>

                <h3 className="font-serif italic text-4xl md:text-5xl text-zinc-900 dark:text-white leading-[1.08] tracking-tight">
                  {audit.diagnosisTitle}
                </h3>

                <p className="font-serif italic text-xl md:text-2xl text-zinc-600 dark:text-zinc-300 leading-relaxed pt-1">
                  “{audit.summaryQuote}”
                </p>
              </div>

              {/* Crucial Note 02 Requirement: Distinguish Observed Characteristics from Interpretive Hypotheses */}
              <div className="pt-6 border-t border-zinc-100 dark:border-zinc-800 grid sm:grid-cols-2 gap-6 bg-[#FCFBF8] p-5 rounded-2xl border border-black/5">
                {/* 1. OBSERVED CHARACTERISTICS (Concrete, inspectable facts directly observable from artifacts) */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-[9.5px] font-sans font-semibold uppercase tracking-[0.22em] text-[#0D7A53]">
                    <Layers size={13} />
                    <span>01 // OBSERVED CHARACTERISTICS</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-400 block">
                        Observed Materials & Media:
                      </span>
                      <p className="font-serif italic text-sm text-zinc-800">
                        {audit.observedCharacteristics?.materialsAndTextures.join(' · ') ||
                          'Silver halide 35mm grain, honed travertine, fluted glass'}
                      </p>
                    </div>

                    <div>
                      <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-400 block">
                        Compositional Forms:
                      </span>
                      <p className="font-sans text-[11px] text-zinc-600">
                        {audit.observedCharacteristics?.compositionalForms.join('; ') ||
                          '1:1 square plates, asymmetric margins'}
                      </p>
                    </div>

                    {audit.observedCharacteristics?.paletteAndLight && (
                      <div className="flex items-center gap-1.5 pt-1">
                        {audit.observedCharacteristics.paletteAndLight.map((hex: string, i: number) => (
                          <div
                            key={i}
                            title={hex}
                            className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. INTERPRETIVE HYPOTHESES (Mimi's editorial reading, marked as interpretive) */}
                <div className="space-y-3 sm:border-l sm:border-zinc-200 sm:pl-6">
                  <div className="flex items-center gap-2 text-[9.5px] font-sans font-semibold uppercase tracking-[0.22em] text-zinc-700">
                    <Compass size={13} />
                    <span>02 // INTERPRETIVE HYPOTHESES</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-400 block">
                        Curatorial Persona Archetype:
                      </span>
                      <p className="font-serif italic text-sm text-zinc-800">
                        {audit.interpretiveHypotheses?.culturalArchetype || 'The Quiet Archivist'}
                      </p>
                    </div>

                    <div>
                      <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-400 block">
                        Subconscious Drive:
                      </span>
                      <p className="font-serif italic text-xs text-zinc-600">
                        {audit.interpretiveHypotheses?.subconsciousDrive ||
                          'Archival permanence through physical withholding.'}
                      </p>
                    </div>

                    <div>
                      <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-400 block">
                        Critical Tension:
                      </span>
                      <p className="font-sans text-[11px] text-zinc-600">
                        {audit.interpretiveHypotheses?.criticalTension ||
                          'Monastic Stillness vs. Public Spectacle'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Standard Editorial Audit Sections */}
              <div className="pt-6 border-t border-zinc-100 dark:border-zinc-800 grid sm:grid-cols-2 gap-8">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[9px] font-sans font-semibold uppercase tracking-[0.22em] text-zinc-400">
                    <Layers size={11} />
                    <span>MATERIAL PROVENANCE</span>
                  </div>
                  <p className="font-serif italic text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {audit.materialProvenance}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[9px] font-sans font-semibold uppercase tracking-[0.22em] text-zinc-400">
                    <FileText size={11} />
                    <span>SEMIOTIC DENSITY</span>
                  </div>
                  <p className="font-serif italic text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {audit.semioticDensity}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[9px] font-sans font-semibold uppercase tracking-[0.22em] text-zinc-400">
                    <Eye size={11} />
                    <span>AESTHETIC TRAJECTORY</span>
                  </div>
                  <p className="font-serif italic text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {audit.aestheticTrajectory}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[9px] font-sans font-semibold uppercase tracking-[0.22em] text-zinc-400">
                    <ShieldAlert size={11} />
                    <span>STRUCTURAL RISK</span>
                  </div>
                  <p className="font-serif italic text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {audit.structuralRisk}
                  </p>
                </div>
              </div>

              {/* Source-Item Traceability (Requirement from Note 02) */}
              {audit.sourceItemIds && audit.sourceItemIds.length > 0 && (
                <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
                  <span className="block font-mono text-[9px] uppercase tracking-widest text-zinc-400">
                    EVIDENCE TRACEABILITY // CITED SOURCE ARTIFACTS ({audit.sourceItemIds.length}):
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {audit.sourceItemIds.map((id) => {
                      const item = items.find((i) => i.id === id);
                      const title =
                        item?.content.zineTitle ||
                        item?.content.prompt?.slice(0, 24) ||
                        item?.content.omenText?.slice(0, 24) ||
                        id;
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F0E8] border border-nous-border font-mono text-[9px] text-zinc-800"
                        >
                          <span className="font-semibold text-[#0D7A53]">{id}</span>
                          <span className="text-zinc-400">·</span>
                          <span className="font-serif italic">{title}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Right Diagnostic Gauge Panel */}
            <div className="lg:col-span-4 lg:border-l border-zinc-100 dark:border-zinc-800 lg:pl-10 flex flex-col items-center text-center space-y-8">
              <div className="relative w-36 h-36 flex items-center justify-center">
                <svg className="w-full h-full -rotate-120" viewBox="0 0 120 120">
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="#F4F4F5"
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
                  <span className="font-sans font-bold text-4xl text-zinc-900 dark:text-white tabular-nums">
                    {audit.resonanceScore ?? 0}
                  </span>
                  <span className="font-mono text-[8px] uppercase tracking-[0.22em] text-zinc-400 mt-0.5">
                    RESONANCE
                  </span>
                </div>
              </div>

              <div className="w-full space-y-2">
                <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                  <span>STABILITY</span>
                  <span>{audit.stabilityPercent}%</span>
                </div>
                <div className="w-full h-1 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#109E6C]"
                    style={{ width: `${audit.stabilityPercent}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-400">
                  CHROMATIC MANDATE
                </span>
                <p className="font-serif italic text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {audit.chromaticMandate}
                </p>
              </div>

              <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 w-full">
                <span className="font-mono text-[8px] uppercase tracking-[0.26em] text-zinc-400">
                  EVIDENCE-CITED ARCHIVE AUDIT
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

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
    </div>
  );
};


import { ChamberInterior } from './ChamberInterior';
import { bridgeWardrobeToEdit } from '../services/collectionPersistence';
import { useUser } from '../contexts/UserContext';
import { useRecordCollection } from '../hooks/useRecordCollection';
import { useRecordDraft } from '../hooks/useRecordDraft';
import { DestinationControls } from './DestinationControls';
import { QuickActionToolbar } from './QuickActionToolbar';
import {
  WardrobeBatchImportModal,
  type WardrobeBatchSeedPayload,
} from './WardrobeBatchImportModal';
import {
  importWardrobeFromUrl,
  runSmartSemanticMatch,
} from '../services/geminiService';
import {
  parseExternalAffiliateLink,
  sanitizeExternalHttpUrl,
} from '../utils/wardrobeLinkImport';
import { uploadMediaToStorage } from '../services/firebase';
import {
  createFirestoreSafeImageDataUrl,
  normalizeUploadedImageFile,
} from '../utils/imageNormalization';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Plus,
  Sparkles,
  ShoppingBag,
  Check,
  X,
  Upload,
  ShieldCheck,
  Copy,
  BookOpen,
  ArrowRight,
  Layers,
  Asterisk,
  RefreshCw,
  FileText,
  ExternalLink,
  Bookmark,
  MoreHorizontal,
  Search,
  Image as ImageIcon,
  Tag,
  Trash2,
  Globe,
  RotateCcw,
  Smartphone,
  Loader2,
} from 'lucide-react';
import {
  buildWardrobeSocialShareSpec,
  openSocialShareCard9x16,
} from '../utils/socialShareCard9x16';
import {
  WardrobeItem,
  WardrobeCategory,
  WardrobeCapsule,
  WardrobeOwnershipStatus,
  ObservationCategory,
  GarmentCondition,
  GarmentImageRole,
  GarmentImageDossierItem,
} from '../types';
import {
  OWNERSHIP_STATUS_META,
  CLAIM_PROVENANCE_META,
  normalizeOwnershipStatus,
  canReportLongTermWear,
  computeEconomicCostPerWear,
  hydrateWardrobeItemLedger,
  ensureUniqueWardrobeStarTag,
  buildSpecimenRecordFromWardrobeItem,
  synthesizeAuditableClaimStatement,
  transitionSourcingToAcquired,
  appendGarmentObservation,
  logGarmentWearEvent,
  formatObservationForMimi,
  buildDefaultWardrobeItems,
  buildDefaultWardrobeCapsules,
} from '../utils/wardrobeIntelligence';
import {
  MIMI_CURATORIAL_SEED_IDS,
  runWardrobeCuratorialSeedMigration,
} from '../utils/wardrobeCuratorialSeed';
import { stageWardrobeItemsToProscenium } from '../utils/wardrobeProsceniumBridge';
import { formatStarTag, computeCryptographicLedger } from '../utils/starTagLedger';
import { describeWardrobeObjectDimensions } from '../utils/interiorContinuity';
import {
  OMNI_WARDROBE_DEFAULTS,
  getCategoryPlaceholder,
  isWardrobeDefaultUrl,
} from '../utils/wardrobeDefaults';
import {
  deleteLocalSpecimen,
  getLocalSpecimens,
  getLocalZines,
  saveLocalAnchor,
  saveLocalSpecimen,
} from '../services/localArchive';
import { buildSpecimenFromWardrobeItem } from '../utils/specimenCabinetSync';
import { SemanticMarkerMintModal } from './SemanticMarkerMintModal';
import type { SpecimenRecord } from '../types';
import {
  buildWardrobeAlias,
  deriveMaterialPassport,
  getIntentMeta,
  getObjectLineageForWardrobeItem,
  INSTRUMENT_LABELS,
  normalizeAliasHandle,
} from '../utils/materialReferenceResolver';

const CATEGORIES: ('All' | WardrobeCategory)[] = [
  'All',
  'Outerwear',
  'Tailoring',
  'Tops',
  'Bottoms',
  'Footwear',
  'Objects & Accessories',
];

const OBSERVATION_CATEGORIES: ObservationCategory[] = [
  'Material',
  'Fit',
  'Wear',
  'Value',
  'Critique',
];

type PrimaryFilter = 'all' | 'edit' | 'thimble' | 'looks' | 'materials' | 'archive';
type DossierTab = 'details' | 'wear_log' | 'looks' | 'notes' | 'sources' | 'lineage';

interface WardrobeChamberProps {
  onSendToTheEdit?: (items: WardrobeItem[]) => void;
  onSendToStudio?: (items: WardrobeItem[]) => void;
  onOpenProscenium?: (tab?: 'field-guide' | 'stage' | 'circulation') => void;
}

export const WardrobeChamber: React.FC<WardrobeChamberProps> = ({
  onSendToTheEdit,
  onSendToStudio,
  onOpenProscenium,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const itemPersistence = useRecordCollection<WardrobeItem>(uid, 'wardrobe', buildDefaultWardrobeItems, {
    migrate: async (accountUid, initial, observed) => {
      const { items: migratedItems, plan } = await runWardrobeCuratorialSeedMigration(
        accountUid,
        initial,
        buildDefaultWardrobeItems(),
        observed
      );
      return { items: migratedItems, changed: plan.migrated };
    },
  });
  const capsulePersistence = useRecordCollection<WardrobeCapsule>(uid, 'capsules', buildDefaultWardrobeCapsules);
  const { items, setItems } = itemPersistence;
  const { items: capsules, setItems: setCapsules } = capsulePersistence;

  // Filter & Navigation State
  const [primaryFilter, setPrimaryFilter] = useState<PrimaryFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState<'All' | WardrobeCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [wardrobeMatchScores, setWardrobeMatchScores] = useState<Record<string, number> | null>(null);
  const [wardrobeMatchLabel, setWardrobeMatchLabel] = useState<string | null>(null);
  const [wardrobeMatchLoading, setWardrobeMatchLoading] = useState(false);
  const [wardrobeMatchError, setWardrobeMatchError] = useState<string | null>(null);
  const wardrobeMatchFileRef = useRef<HTMLInputElement | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const bookmarkedIds = useMemo(() => new Set(items.filter(item => item.bookmarked).map(item => item.id)), [items]);
  const [brokenImageIds, setBrokenImageIds] = useState<Set<string>>(new Set());
  const [activeDossierId, setActiveDossierId] = useState<string | null>(() => items[0]?.id || null);
  const [activeDossierTab, setActiveDossierTab] = useState<DossierTab>('details');
  const [activeDossierImageIndex, setActiveDossierImageIndex] = useState<number>(0);
  const [pendingUploadRole, setPendingUploadRole] = useState<GarmentImageRole>('front');
  const [showDefaultsDrawer, setShowDefaultsDrawer] = useState<boolean>(false);
  const [showDossierMenu, setShowDossierMenu] = useState<boolean>(false);
  const [showLookComposer, setShowLookComposer] = useState<boolean>(false);

  // Look Composer State
  const [lookTitle, setLookTitle] = useState('');
  const [lookTheme, setLookTheme] = useState('');
  const [lookItemIds, setLookItemIds] = useState<string[]>([]);

  // Inline Garment Intel Editor State
  const [isEditingIntel, setIsEditingIntel] = useState(false);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBatchImportOpen, setIsBatchImportOpen] = useState(false);
  const [pendingBatchSeed, setPendingBatchSeed] = useState<WardrobeBatchSeedPayload | null>(null);
  const [batchImportNotice, setBatchImportNotice] = useState<{
    count: number;
    capsuleTitle?: string;
  } | null>(null);
  const [isLogWearModalOpen, setIsLogWearModalOpen] = useState(false);
  const [logWearOccasion, setLogWearOccasion] = useState('');
  const [logWearDuration, setLogWearDuration] = useState('4');
  const [logWearNotes, setLogWearNotes] = useState('');

  // Garment Dossier Observation Ledger Input State
  const [obsCategory, setObsCategory] = useState<ObservationCategory>('Material');
  const [obsNote, setObsNote] = useState<string>('');
  const [obsOccasion, setObsOccasion] = useState<string>('');
  const [copiedObsId, setCopiedObsId] = useState<string | null>(null);

  // Inline Delete Confirmation & Proscenium Staging State
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState<boolean>(false);
  const [prosceniumModalItems, setProsceniumModalItems] = useState<WardrobeItem[] | null>(null);
  const [prosceniumTitle, setProsceniumTitle] = useState<string>('');
  const [prosceniumNote, setProsceniumNote] = useState<string>('');
  const [isStagingProscenium, setIsStagingProscenium] = useState<boolean>(false);
  const [prosceniumToast, setProsceniumToast] = useState<{ message: string; staged: boolean } | null>(null);

  const omniDefaultCatalog = useMemo(() => buildDefaultWardrobeItems(), []);
  const omniDefaultIdSet = useMemo(() => new Set<string>(MIMI_CURATORIAL_SEED_IDS), []);
  const activeOmniDefaultCount = useMemo(
    () => items.filter((item) => omniDefaultIdSet.has(item.id)).length,
    [items, omniDefaultIdSet]
  );

  // Add Piece Modal State
  const [newTitle, setNewTitle] = useState('');
  const [newStarTag, setNewStarTag] = useState('');
  const [newCategory, setNewCategory] = useState<WardrobeCategory>('Outerwear');
  const [newStatus, setNewStatus] = useState<WardrobeOwnershipStatus>('owned');
  const [newBrand, setNewBrand] = useState('');
  const [newPrice, setNewPrice] = useState<string>('');
  const [newInitialWearCount, setNewInitialWearCount] = useState<string>('0');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newAssetDataUrl, setNewAssetDataUrl] = useState<string>('');
  const [newAssetName, setNewAssetName] = useState<string>('');
  const [newAssetMimeType, setNewAssetMimeType] = useState<string>('');
  const [newFiber, setNewFiber] = useState('');
  const [newWeight, setNewWeight] = useState('');
  const [newCare, setNewCare] = useState('');
  const [newSeason, setNewSeason] = useState('');
  const [newSilhouette, setNewSilhouette] = useState('');
  const [newColor, setNewColor] = useState('');
  const [newMaterials, setNewMaterials] = useState('');
  const [newProvenance, setNewProvenance] = useState('');
  const [newMakerProvenanceNotes, setNewMakerProvenanceNotes] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newAffiliateUrl, setNewAffiliateUrl] = useState('');
  const [newReceiptVerified, setNewReceiptVerified] = useState(false);
  const [newIsDemo, setNewIsDemo] = useState(false);
  const [newInitialObsCat, setNewInitialObsCat] = useState<ObservationCategory>('Material');
  const [newInitialObsNote, setNewInitialObsNote] = useState('');
  const [addLinkInput, setAddLinkInput] = useState('');
  const [isFetchingAddLink, setIsFetchingAddLink] = useState(false);
  const [addLinkFeedback, setAddLinkFeedback] = useState<string | null>(null);
  const [addLinkError, setAddLinkError] = useState<string | null>(null);
  const [addLinkCollectionOffer, setAddLinkCollectionOffer] =
    useState<WardrobeBatchSeedPayload | null>(null);
  const addPieceFileInputRef = useRef<HTMLInputElement | null>(null);
  const dossierFileInputRef = useRef<HTMLInputElement | null>(null);

  const PROVENANCE_SLOTS: { role: GarmentImageRole; label: string }[] = [
    { role: 'front', label: 'Front' },
    { role: 'back', label: 'Back' },
    { role: 'detail', label: 'Detail' },
    { role: 'material', label: 'Material' },
    { role: 'label', label: 'Label' },
    { role: 'on_body', label: 'On-Body' },
  ];

  const [bridgeError, setBridgeError] = useState('');
  const [shelvedSpecimenIds, setShelvedSpecimenIds] = useState<Set<string>>(() => {
    const existing = getLocalSpecimens(uid);
    return new Set(existing.map((s) => s.id));
  });
  const [mintModalSpecimen, setMintModalSpecimen] = useState<SpecimenRecord | null>(null);
  const [cabinetFeedback, setCabinetFeedback] = useState<string | null>(null);

  useEffect(() => {
    const refreshShelved = () => {
      setShelvedSpecimenIds(new Set(getLocalSpecimens(uid).map((s) => s.id)));
    };
    refreshShelved();
    window.addEventListener('mimi:specimens-updated', refreshShelved);
    return () => window.removeEventListener('mimi:specimens-updated', refreshShelved);
  }, [uid]);

  const handleShelveGarmentInCabinet = (item: WardrobeItem) => {
    const record = buildSpecimenFromWardrobeItem(uid, item);
    saveLocalSpecimen(uid, record);
    setShelvedSpecimenIds((prev) => new Set([...prev, record.id]));
    setCabinetFeedback(`Shelved "${item.title}" in Specimen Cabinet (${record.starTag}).`);
    window.setTimeout(() => setCabinetFeedback(null), 4000);
  };

  const handleOpenMintForGarment = (item: WardrobeItem) => {
    const record = buildSpecimenFromWardrobeItem(uid, item);
    setMintModalSpecimen(record);
  };
  const storageFailureNotice = itemPersistence.error || capsulePersistence.error || bridgeError;
  const lookDraft = { id: 'look_composer', title: lookTitle, theme: lookTheme, itemIds: lookItemIds, garment: { newTitle, newStarTag, newCategory, newStatus, newBrand, newPrice, newInitialWearCount, newImageUrl, newAssetDataUrl, newAssetName, newAssetMimeType, newFiber, newWeight, newCare, newSeason, newSilhouette, newColor, newMaterials, newProvenance, newMakerProvenanceNotes, newAffiliateUrl, newReceiptVerified, newIsDemo, newInitialObsCat, newInitialObsNote } };
  const lookPersistence = useRecordDraft(uid, 'wardrobeDrafts', lookDraft, saved => {
    setLookTitle(saved.title); setLookTheme(saved.theme); setLookItemIds(saved.itemIds);
    if (saved.garment) {
      if (saved.garment.newTitle !== undefined) setNewTitle(saved.garment.newTitle);
      if (saved.garment.newStarTag !== undefined) setNewStarTag(saved.garment.newStarTag);
      if (saved.garment.newCategory !== undefined) setNewCategory(saved.garment.newCategory);
      if (saved.garment.newStatus !== undefined) setNewStatus(saved.garment.newStatus);
      if (saved.garment.newBrand !== undefined) setNewBrand(saved.garment.newBrand);
      if (saved.garment.newPrice !== undefined) setNewPrice(saved.garment.newPrice);
      if (saved.garment.newInitialWearCount !== undefined) setNewInitialWearCount(saved.garment.newInitialWearCount);
      if (saved.garment.newImageUrl !== undefined) setNewImageUrl(saved.garment.newImageUrl);
      if (saved.garment.newAssetDataUrl !== undefined) setNewAssetDataUrl(saved.garment.newAssetDataUrl);
      if (saved.garment.newAssetName !== undefined) setNewAssetName(saved.garment.newAssetName);
      if (saved.garment.newAssetMimeType !== undefined) setNewAssetMimeType(saved.garment.newAssetMimeType);
      if (saved.garment.newFiber !== undefined) setNewFiber(saved.garment.newFiber);
      if (saved.garment.newWeight !== undefined) setNewWeight(saved.garment.newWeight);
      if (saved.garment.newCare !== undefined) setNewCare(saved.garment.newCare);
      if (saved.garment.newSeason !== undefined) setNewSeason(saved.garment.newSeason);
      if (saved.garment.newSilhouette !== undefined) setNewSilhouette(saved.garment.newSilhouette);
      if (saved.garment.newColor !== undefined) setNewColor(saved.garment.newColor);
      if (saved.garment.newMaterials !== undefined) setNewMaterials(saved.garment.newMaterials);
      if (saved.garment.newProvenance !== undefined) setNewProvenance(saved.garment.newProvenance);
      if (saved.garment.newMakerProvenanceNotes !== undefined) setNewMakerProvenanceNotes(saved.garment.newMakerProvenanceNotes);
      if (saved.garment.newAffiliateUrl !== undefined) setNewAffiliateUrl(saved.garment.newAffiliateUrl);
      if (saved.garment.newReceiptVerified !== undefined) setNewReceiptVerified(saved.garment.newReceiptVerified);
      if (saved.garment.newIsDemo !== undefined) setNewIsDemo(saved.garment.newIsDemo);
      if (saved.garment.newInitialObsCat !== undefined) setNewInitialObsCat(saved.garment.newInitialObsCat);
      if (saved.garment.newInitialObsNote !== undefined) setNewInitialObsNote(saved.garment.newInitialObsNote);
    }
  });

  // Keep all valid garments visible even when a product photograph is pending or fails to load
  const displayableItems = items;

  const activeDossierItem =
    displayableItems.find((i) => i.id === activeDossierId) || displayableItems[0] || null;

  const activeObjectLineage = useMemo(() => {
    if (!activeDossierItem) return [];
    return getObjectLineageForWardrobeItem(activeDossierItem.id, getLocalZines(uid));
  }, [activeDossierItem, uid]);

  const handleMarkImageBroken = (id: string) => {
    setBrokenImageIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const handleToggleSelect = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleToggleBookmark = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setItems(previous => previous.map(item => item.id === id ? { ...item, bookmarked: !item.bookmarked } : item));
  };

  const handleOpenDossier = (id: string) => {
    setActiveDossierId(id);
    setActiveDossierImageIndex(0);
  };

  const handleQuickIncrementWear = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? logGarmentWearEvent(item, {
              occasion: 'Logged Studio / Daily Wear',
              durationHours: 6,
            })
          : item
      )
    );
  };

  const handleUpdateDossierField = (patch: Partial<WardrobeItem>) => {
    if (!activeDossierItem) return;
    setItems((prev) =>
      prev.map((item, idx) =>
        item.id === activeDossierItem.id
          ? hydrateWardrobeItemLedger(
              {
                ...item,
                ...patch,
                updatedAt: new Date().toISOString(),
              },
              idx
            )
          : item
      )
    );
  };

  const handleSaveComposedLook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookTitle.trim() || lookItemIds.length === 0) return;
    const nowIso = new Date().toISOString();
    const newCapsule: WardrobeCapsule = {
      id: `capsule_${crypto.randomUUID()}`,
      starTag: formatStarTag(`look-${lookTitle.trim()}`),
      title: lookTitle.trim(),
      theme: lookTheme.trim() || 'Curated multi-garment architectural look.',
      purpose: 'creative_project',
      visibility: 'studio_export',
      itemIds: lookItemIds,
      notes: `${lookItemIds.length} structured specimens composed in Look Composer.`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    try {
      await capsulePersistence.flush([newCapsule, ...capsules]);
      setCapsules(previous => [newCapsule, ...previous]);
    } catch { return; }
    setLookTitle('');
    setLookTheme('');
    setLookItemIds([]);
  };

  const handleLogWearSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDossierItem) return;
    const dur = logWearDuration ? Number(logWearDuration) : undefined;
    setItems((prev) =>
      prev.map((item) =>
        item.id === activeDossierItem.id
          ? logGarmentWearEvent(item, {
              occasion: logWearOccasion.trim() || 'Daily Studio & Street Wear',
              durationHours: dur,
              notes: logWearNotes.trim() || undefined,
            })
          : item
      )
    );
    setIsLogWearModalOpen(false);
    setLogWearOccasion('');
    setLogWearNotes('');
  };

  const handleTransitionToAcquired = (id: string, verifyReceipt = false) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? transitionSourcingToAcquired(
              item,
              item.purchasePrice,
              'Acquired from Thimble sourcing target into personal Wardrobe archive',
              { verifiedReceipt: verifyReceipt, initialWearCount: item.wearCount ?? 0 }
            )
          : item
      )
    );
  };

  const handleAddObservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDossierItem || !obsNote.trim()) return;
    setItems((prev) =>
      prev.map((item) =>
        item.id === activeDossierItem.id
          ? appendGarmentObservation(item, {
              category: obsCategory,
              note: obsNote,
              provenance: 'personal_observation',
              context: obsOccasion.trim() || undefined,
            })
          : item
      )
    );
    setObsNote('');
    setObsOccasion('');
  };

  const handleCopyObservationForMimi = (
    item: WardrobeItem,
    obs?: NonNullable<WardrobeItem['observations']>[number]
  ) => {
    const targetObs = obs || item.observations?.[0];
    const text = targetObs
      ? formatObservationForMimi(item, targetObs)
      : `[${item.specimenCode || 'WARDROBE'} · ${item.starTag || formatStarTag(item.title)}] ${item.title} (${item.brandOrMaker}): ${synthesizeAuditableClaimStatement(item)}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedObsId(targetObs?.id || 'dossier_summary');
    setTimeout(() => setCopiedObsId(null), 2000);
  };

  const prepareWardrobeImageForSave = async (
    file: File
  ): Promise<{ url: string; fileName: string; mimeType: string }> => {
    const normalized = await normalizeUploadedImageFile(file, {
      maxEdge: 1400,
      quality: 0.85,
      maxBytes: 1_500_000,
    });
    try {
      const uploaded = await uploadMediaToStorage(
        uid,
        'specimens',
        normalized.blob,
        `wardrobe_${Date.now()}_${normalized.fileName}`
      );
      if (uploaded && uploaded.startsWith('https://')) {
        return {
          url: uploaded,
          fileName: normalized.fileName,
          mimeType: normalized.mimeType,
        };
      }
    } catch {
      // Fall back to Firestore-safe compact JPEG
    }
    const compact = await createFirestoreSafeImageDataUrl(normalized.blob, {
      maxEdge: 1080,
      maxDataUrlChars: 170_000,
    });
    return {
      url: compact.dataUrl,
      fileName: normalized.fileName,
      mimeType: compact.mimeType,
    };
  };

  const handleModalAssetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const prepared = await prepareWardrobeImageForSave(file);
      setNewAssetDataUrl(prepared.url);
      setNewAssetName(prepared.fileName);
      setNewAssetMimeType(prepared.mimeType);
    } catch (err) {
      console.warn('[WardrobeChamber] Could not process uploaded garment photo:', err);
    }
  };

  const handleDossierAssetUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    role: GarmentImageRole = pendingUploadRole
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeDossierItem) return;
    try {
      const prepared = await prepareWardrobeImageForSave(file);
      const dataUrl = prepared.url;
      const slotLabel = PROVENANCE_SLOTS.find((s) => s.role === role)?.label || role;
      const newDossierImage: GarmentImageDossierItem = {
        id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role,
        url: dataUrl,
        label: `${slotLabel} · ${prepared.fileName}`,
      };

      setItems((prev) =>
        prev.map((item, idx) => {
          if (item.id !== activeDossierItem.id) return item;
          const currentImages = item.images || [
            {
              id: `${item.id}_main`,
              role: 'front' as GarmentImageRole,
              url: item.assetDataUrl || item.imageUrl,
              label: 'Front Specimen',
              isPrimary: true,
            },
          ];
          const existingRoleIdx = currentImages.findIndex((img) => img.role === role);
          const updatedImages =
            existingRoleIdx >= 0
              ? currentImages.map((img, i) => (i === existingRoleIdx ? newDossierImage : img))
              : [...currentImages, newDossierImage];

          const targetIdx = existingRoleIdx >= 0 ? existingRoleIdx : updatedImages.length - 1;
          setActiveDossierImageIndex(targetIdx);

          const isPrimarySlot = role === 'front' || role === 'main';
          return hydrateWardrobeItemLedger(
            {
              ...item,
              images: updatedImages,
              assetDataUrl: isPrimarySlot
                ? dataUrl.startsWith('data:')
                  ? undefined
                  : dataUrl
                : item.assetDataUrl,
              imageUrl: isPrimarySlot ? dataUrl : item.imageUrl,
              placeholderStatus: 'user_evidence',
              updatedAt: new Date().toISOString(),
            },
            idx
          );
        })
      );
    } catch (err) {
      console.warn('[WardrobeChamber] Could not process dossier photo:', err);
    }
  };

  const handleAddNewItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const index = items.length;
    const specimenCode = `WARDROBE / SPECIMEN ${String(index + 1).padStart(3, '0')}`;
    const starTag = ensureUniqueWardrobeStarTag(newStarTag.trim() || newTitle.trim(), items);
    const nowIso = new Date().toISOString();
    const garmentId = `wardrobe_${crypto.randomUUID()}`;

    const categoryFallback = getCategoryPlaceholder(newCategory);
    const resolvedImage = newAssetDataUrl || newImageUrl.trim() || categoryFallback;
    const isPlaceholder = !newAssetDataUrl && !newImageUrl.trim();

    const dossierImages: GarmentImageDossierItem[] = [
      {
        id: `img_${Date.now()}_front`,
        role: 'front',
        url: resolvedImage,
        label: `${newTitle.trim()} Front Specimen`,
        isPrimary: true,
      },
    ];

    const parsedWears = parseInt(newInitialWearCount, 10);
    const initialWearCount = isNaN(parsedWears) || parsedWears < 0 ? 0 : parsedWears;

    const baseItem: WardrobeItem = {
      id: garmentId,
      specimenCode,
      starTag,
      title: newTitle.trim(),
      category: newCategory,
      brandOrMaker: newBrand.trim() || 'Independent Atelier',
      status: newStatus,
      condition: (newStatus === 'considering' ? 'Pristine' : 'Good') as GarmentCondition,
      imageUrl: resolvedImage,
      assetDataUrl:
        newAssetDataUrl && !newAssetDataUrl.startsWith('data:') ? newAssetDataUrl : undefined,
      assetName: newAssetName || undefined,
      assetMimeType: newAssetMimeType || undefined,
      images: dossierImages,
      fiber: newFiber.trim() || undefined,
      weight: newWeight.trim() || undefined,
      care: newCare.trim() || undefined,
      season: newSeason.trim() || undefined,
      silhouette: newSilhouette.trim() || 'Architectural tailored silhouette',
      materials: newMaterials.trim() || newFiber.trim() || '100% natural fiber construction',
      color: newColor.trim() || 'Archival Neutral',
      purchasePrice: newPrice ? Number(newPrice) : undefined,
      wearCount: canReportLongTermWear(newStatus) ? initialWearCount : 0,
      provenance: newProvenance.trim() || undefined,
      makerProvenanceNotes: newMakerProvenanceNotes.trim() || undefined,
      sourceUrl:
        sanitizeExternalHttpUrl(newSourceUrl) || sanitizeExternalHttpUrl(newAffiliateUrl),
      affiliateUrl:
        sanitizeExternalHttpUrl(newAffiliateUrl) || sanitizeExternalHttpUrl(newSourceUrl),
      isDemoRecord: newIsDemo,
      placeholderStatus: isPlaceholder ? 'omni_default' : 'user_evidence',
      sourcingHistory:
        newStatus === 'considering'
          ? {
              consideredAt: nowIso,
              sourceChannel: newProvenance.trim() || 'Tracked via Thimble sourcing',
              receiptVerified: newReceiptVerified,
            }
          : undefined,
      observations: newInitialObsNote.trim()
        ? [
            {
              id: `obs_${Date.now()}`,
              garmentId,
              category: newInitialObsCat,
              note: newInitialObsNote.trim(),
              provenance: 'personal_observation',
              createdAt: nowIso,
            },
          ]
        : [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const hydrated = hydrateWardrobeItemLedger(baseItem, index);
    try { await itemPersistence.flush([hydrated, ...items]); }
    catch { return; }
    saveLocalSpecimen(uid, buildSpecimenRecordFromWardrobeItem(uid, hydrated));
    setItems(previous => [hydrated, ...previous]);
    setActiveDossierId(hydrated.id);
    setIsAddModalOpen(false);

    // Reset Modal
    setNewTitle('');
    setNewStarTag('');
    setNewBrand('');
    setNewPrice('');
    setNewInitialWearCount('0');
    setNewImageUrl('');
    setNewAssetDataUrl('');
    setNewAssetName('');
    setNewAssetMimeType('');
    setNewFiber('');
    setNewWeight('');
    setNewCare('');
    setNewSeason('');
    setNewSilhouette('');
    setNewColor('');
    setNewMaterials('');
    setNewProvenance('');
    setNewMakerProvenanceNotes('');
    setNewSourceUrl('');
    setNewAffiliateUrl('');
    setNewReceiptVerified(false);
    setNewIsDemo(false);
    setNewInitialObsNote('');
    setAddLinkInput('');
    setAddLinkFeedback(null);
    setAddLinkError(null);
    setAddLinkCollectionOffer(null);
  };

  const handleFetchAddGarmentLink = async () => {
    const parsed = parseExternalAffiliateLink(addLinkInput);
    if (!parsed) {
      setAddLinkError('Enter a valid public https:// garment, affiliate, or collection link.');
      return;
    }
    setIsFetchingAddLink(true);
    setAddLinkError(null);
    setAddLinkFeedback(null);
    setAddLinkCollectionOffer(null);

    try {
      const result = await importWardrobeFromUrl(parsed.fetchUrl, {
        mode: 'auto',
        maxItems: 18,
      });
      const first = result.items?.[0];
      if (!first) {
        setAddLinkError('No garment metadata found at this link. Try a direct product or collection URL.');
        return;
      }

      setNewTitle(first.title || '');
      setNewStarTag(formatStarTag(first.title || 'piece'));
      if (first.category) setNewCategory(first.category);
      if (first.brandOrMaker) setNewBrand(first.brandOrMaker);
      if (typeof first.purchasePrice === 'number' && Number.isFinite(first.purchasePrice)) {
        setNewPrice(String(first.purchasePrice));
      }
      if (first.fiber || first.materials) {
        setNewFiber(first.fiber || first.materials || '');
        setNewMaterials(first.materials || first.fiber || '');
      }
      if (first.color) setNewColor(first.color);
      if (first.silhouette) setNewSilhouette(first.silhouette);
      if (first.season) setNewSeason(first.season);
      if (first.description && !newMakerProvenanceNotes.trim()) {
        setNewMakerProvenanceNotes(first.description.slice(0, 160));
      }

      const resolvedSource = first.sourceUrl || parsed.canonicalSourceUrl;
      const resolvedAffiliate = first.affiliateUrl || parsed.affiliateUrl || resolvedSource;
      setNewSourceUrl(resolvedSource);
      setNewAffiliateUrl(resolvedAffiliate);

      if (first.assetDataUrl) {
        setNewAssetDataUrl(first.assetDataUrl);
        setNewAssetName(`${(first.title || 'garment').slice(0, 42)}.jpg`);
        setNewAssetMimeType(first.assetMimeType || 'image/jpeg');
        setNewImageUrl(first.imageUrl || '');
      } else if (first.imageUrl) {
        setNewAssetDataUrl('');
        setNewAssetName('');
        setNewImageUrl(first.imageUrl);
      }

      if (result.items.length > 1) {
        setAddLinkCollectionOffer({
          items: result.items.map((item) => ({
            ...item,
            affiliateUrl: item.affiliateUrl || parsed.affiliateUrl,
          })),
          collectionTitle: result.collectionTitle,
          sourceUrl: parsed.canonicalSourceUrl,
          affiliateUrl: parsed.affiliateUrl,
        });
        setAddLinkFeedback(
          `Loaded first piece from ${result.domain} (${result.items.length} garments detected in this collection).`
        );
      } else {
        setAddLinkFeedback(`Imported garment details from ${result.domain}. Review and save below.`);
      }
    } catch (err: any) {
      setAddLinkError(err?.message || 'Could not extract garment details from this link.');
    } finally {
      setIsFetchingAddLink(false);
    }
  };

  const handleCommitBatchImport = async (
    newItems: WardrobeItem[],
    optionalCapsule?: WardrobeCapsule
  ) => {
    if (newItems.length === 0) return;
    const accumulated: WardrobeItem[] = [...items];
    const normalizedItems: WardrobeItem[] = [];
    for (let i = 0; i < newItems.length; i++) {
      const raw = newItems[i];
      const uniqueTag = ensureUniqueWardrobeStarTag(
        raw.starTag || raw.title,
        accumulated,
        raw.id
      );
      const hydratedItem = hydrateWardrobeItemLedger(
        {
          ...raw,
          starTag: uniqueTag,
        },
        accumulated.length
      );
      accumulated.push(hydratedItem);
      normalizedItems.push(hydratedItem);
    }

    const nextItems = [...normalizedItems, ...items];
    await itemPersistence.flush(nextItems);
    for (const item of normalizedItems) {
      saveLocalSpecimen(uid, buildSpecimenRecordFromWardrobeItem(uid, item));
    }
    setItems((previous) => [...normalizedItems, ...previous]);

    if (optionalCapsule) {
      const nextCapsules = [optionalCapsule, ...capsules];
      await capsulePersistence.flush(nextCapsules);
      setCapsules((previous) => [optionalCapsule, ...previous]);
    }

    setActiveDossierId(normalizedItems[0].id);
    setActiveDossierImageIndex(0);
    setPrimaryFilter('all');
    setSelectedCategory('All');
    setSearchQuery('');
    setBatchImportNotice({
      count: normalizedItems.length,
      capsuleTitle: optionalCapsule?.title,
    });
  };

  // Filter displayable items according to primaryFilter, category, and search query
  const filteredItems = displayableItems.filter((item) => {
    const normalized = normalizeOwnershipStatus(item.status);

    let matchesPrimary = true;
    if (primaryFilter === 'edit') {
      matchesPrimary = normalized === 'owned' || normalized === 'borrowed' || normalized === 'loaned' || normalized === 'gifted';
    } else if (primaryFilter === 'thimble') {
      matchesPrimary = normalized === 'considering';
    } else if (primaryFilter === 'archive') {
      matchesPrimary = normalized === 'archived';
    } else if (primaryFilter === 'looks') {
      matchesPrimary = item.category === 'Tailoring' || (item.silhouette && item.silhouette.toLowerCase().includes('look')) || Boolean(item.lookIds?.length);
    } else if (primaryFilter === 'materials') {
      matchesPrimary = Boolean(item.fiber || item.materials);
    }

    const matchesCategory =
      selectedCategory === 'All' || item.category === selectedCategory;

    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = wardrobeMatchScores
      ? item.id in wardrobeMatchScores
      : !q ||
        item.title.toLowerCase().includes(q) ||
        item.brandOrMaker.toLowerCase().includes(q) ||
        item.materials.toLowerCase().includes(q) ||
        (item.fiber || '').toLowerCase().includes(q) ||
        (item.color || '').toLowerCase().includes(q) ||
        (item.silhouette || '').toLowerCase().includes(q) ||
        (item.starTag || '').toLowerCase().includes(q) ||
        (Array.isArray(item.season)
          ? item.season.join(' ').toLowerCase().includes(q)
          : (item.season || '').toLowerCase().includes(q)) ||
        (item.aestheticTags || []).some((tag) => tag.toLowerCase().includes(q));

    return matchesPrimary && matchesCategory && matchesSearch;
  }).sort((a, b) =>
    wardrobeMatchScores
      ? (wardrobeMatchScores[b.id] ?? 0) - (wardrobeMatchScores[a.id] ?? 0)
      : 0
  );

  const selectedItems = displayableItems.filter((item) => selectedItemIds.includes(item.id));

  const partitionCounts = useMemo(() => {
    let edit = 0;
    let thimble = 0;
    let looks = 0;
    let materials = 0;
    let archive = 0;
    for (const item of displayableItems) {
      const norm = normalizeOwnershipStatus(item.status);
      if (norm === 'owned' || norm === 'borrowed' || norm === 'loaned' || norm === 'gifted') edit += 1;
      if (norm === 'considering') thimble += 1;
      if (norm === 'archived') archive += 1;
      if (
        item.category === 'Tailoring' ||
        (item.silhouette && item.silhouette.toLowerCase().includes('look')) ||
        Boolean(item.lookIds?.length)
      ) {
        looks += 1;
      }
      if (Boolean(item.fiber || item.materials)) materials += 1;
    }
    return {
      all: displayableItems.length,
      edit,
      thimble,
      looks,
      materials,
      archive,
    };
  }, [displayableItems]);

  const handleDeleteGarments = (idsToDelete: string[]) => {
    if (idsToDelete.length === 0) return;
    const deleteSet = new Set(idsToDelete);
    const remaining = items.filter((item) => !deleteSet.has(item.id));
    for (const deletedId of idsToDelete) {
      deleteLocalSpecimen(uid, `spec_wardrobe_${deletedId}`);
    }
    setItems(remaining);
    setSelectedItemIds((prev) => prev.filter((id) => !deleteSet.has(id)));
    setLookItemIds((prev) => prev.filter((id) => !deleteSet.has(id)));
    if (activeDossierId && deleteSet.has(activeDossierId)) {
      setActiveDossierId(remaining[0]?.id || null);
      setActiveDossierImageIndex(0);
    }
    setConfirmDeleteId(null);
    setConfirmBulkDelete(false);
    setShowDossierMenu(false);
  };

  const handleToggleOmniDefault = (seedItem: WardrobeItem) => {
    const exists = items.some((item) => item.id === seedItem.id);
    if (exists) {
      handleDeleteGarments([seedItem.id]);
    } else {
      saveLocalSpecimen(uid, buildSpecimenRecordFromWardrobeItem(uid, seedItem));
      setItems((prev) => {
        if (prev.some((item) => item.id === seedItem.id)) return prev;
        return [...prev, seedItem];
      });
      if (!activeDossierId) {
        setActiveDossierId(seedItem.id);
        setActiveDossierImageIndex(0);
      }
    }
  };

  const handleRemoveAllOmniDefaults = () => {
    handleDeleteGarments([...MIMI_CURATORIAL_SEED_IDS]);
  };

  const handleRestoreAllOmniDefaults = () => {
    setItems((prev) => {
      const existingIds = new Set(prev.map((item) => item.id));
      const missing = omniDefaultCatalog.filter((seed) => !existingIds.has(seed.id));
      if (missing.length === 0) return prev;
      for (const seed of missing) {
        saveLocalSpecimen(uid, buildSpecimenRecordFromWardrobeItem(uid, seed));
      }
      return [...prev, ...missing];
    });
    if (!activeDossierId && omniDefaultCatalog[0]) {
      setActiveDossierId(omniDefaultCatalog[0].id);
      setActiveDossierImageIndex(0);
    }
  };

  const openProsceniumModal = (targetItems: WardrobeItem[], suggestedTitle?: string) => {
    if (targetItems.length === 0) return;
    const single = targetItems.length === 1 ? targetItems[0] : null;
    const defaultTitle =
      suggestedTitle?.trim() ||
      (single
        ? `${single.brandOrMaker} — ${single.title}`
        : `Wardrobe Study (${targetItems.length} Specimens)`);
    const allThimble = targetItems.every(
      (item) => normalizeOwnershipStatus(item.status) === 'considering'
    );
    const defaultNote = allThimble
      ? 'Curatorial sourcing study from Thimble — unacquired references staged for dialogue on The Proscenium.'
      : 'Selected Wardrobe specimens co-aligned with The Edit and staged for The Proscenium.';
    setProsceniumModalItems(targetItems);
    setProsceniumTitle(defaultTitle);
    setProsceniumNote(defaultNote);
  };

  const handleConfirmStageToProscenium = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prosceniumModalItems || prosceniumModalItems.length === 0 || isStagingProscenium) return;
    setIsStagingProscenium(true);
    try {
      const stagedIds = new Set(prosceniumModalItems.map((item) => item.id));
      const authorHandle =
        profile?.handle ||
        profile?.displayName ||
        'subject_01';

      const result = await stageWardrobeItemsToProscenium({
        items: prosceniumModalItems,
        uid,
        authorHandle,
        exhibitionTitle: prosceniumTitle.trim(),
        curatorialNote: prosceniumNote.trim(),
        allowAnnotations: true,
      });

      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((item) =>
          stagedIds.has(item.id)
            ? {
                ...item,
                visibility: 'public',
                publicationAuthorized: true,
                version: (item.version || 1) + 1,
                updatedAt: nowIso,
              }
            : item
        )
      );

      setProsceniumModalItems(null);
      setSelectedItemIds((prev) => prev.filter((id) => !stagedIds.has(id)));
      setProsceniumToast({
        message:
          result.mode === 'published_proscenium'
            ? `Staged “${result.zine.title}” to The Proscenium.`
            : `Staged “${result.zine.title}” to Proscenium Circulation.`,
        staged: true,
      });
    } catch (error) {
      setBridgeError(
        error instanceof Error ? error.message : 'Could not stage selection to The Proscenium.'
      );
    } finally {
      setIsStagingProscenium(false);
    }
  };

  const handleSendPiecesToStudio = (targetItems: WardrobeItem[]) => {
    const firstTag =
      targetItems[0]?.starTag || formatStarTag(targetItems[0]?.title || 'wardrobe');
    localStorage.setItem('mimi_pending_star_tag', firstTag);
    window.dispatchEvent(
      new CustomEvent('mimi:bridge-to-studio', {
        detail: { starTag: firstTag, items: targetItems },
      })
    );
    if (onSendToStudio) onSendToStudio(targetItems);
  };

  const handleSendPiecesToTheEdit = async (targetItems: WardrobeItem[]) => {
    try {
      await itemPersistence.flush();
      await bridgeWardrobeToEdit(uid, targetItems);
    } catch (error) { setBridgeError(error instanceof Error ? error.message : 'Could not save selected garments for The Edit.'); return; }
    setBridgeError('');
    window.dispatchEvent(
      new CustomEvent('mimi:bridge-to-edit', { detail: { items: targetItems } })
    );
    if (onSendToTheEdit) onSendToTheEdit(targetItems);
  };

  // Active dossier images list (only non-empty real/uploaded URLs; never invent photos for pending specimens)
  const activeImages: GarmentImageDossierItem[] = useMemo(() => {
    if (!activeDossierItem) return [];
    const validDossierImages = (activeDossierItem.images || []).filter(
      (img) => Boolean(img?.url && img.url.trim().length > 0)
    );
    if (validDossierImages.length > 0) return validDossierImages;
    const primaryFallback = (activeDossierItem.assetDataUrl || activeDossierItem.imageUrl || '').trim();
    if (!primaryFallback) return [];
    return [
      {
        id: `${activeDossierItem.id}_front`,
        role: 'front',
        url: primaryFallback,
        label: 'Front Specimen',
        isPrimary: true,
      },
    ];
  }, [activeDossierItem]);

  const activeSlotImage = activeImages[activeDossierImageIndex] || activeImages[0] || null;
  const currentDisplayImage = activeSlotImage?.url || '';
  const hasDossierImage = Boolean(
    currentDisplayImage &&
      activeDossierItem &&
      !brokenImageIds.has(`${activeDossierItem.id}:${currentDisplayImage}`) &&
      !brokenImageIds.has(activeDossierItem.id)
  );

  const activeCpw = activeDossierItem
    ? computeEconomicCostPerWear(
        activeDossierItem.purchasePrice,
        activeDossierItem.wearCount,
        activeDossierItem.status
      )
    : null;

  return (
    <ChamberInterior chamber="wardrobe" className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {(itemPersistence.canImport ||
        capsulePersistence.canImport ||
        storageFailureNotice ||
        lookPersistence.error ||
        !itemPersistence.ready ||
        !capsulePersistence.ready ||
        !lookPersistence.ready) && (
        <div
          aria-label="Wardrobe saving"
          className="flex flex-wrap items-center gap-3 text-xs font-mono text-nous-subtle"
        >
          {itemPersistence.canImport && (
            <button
              type="button"
              onClick={itemPersistence.importExisting}
              className="underline hover:text-nous-text cursor-pointer"
            >
              Import this browser’s existing garments into this account
            </button>
          )}
          {capsulePersistence.canImport && (
            <button
              type="button"
              onClick={capsulePersistence.importExisting}
              className="underline hover:text-nous-text cursor-pointer"
            >
              Import this browser’s saved looks into this account
            </button>
          )}
          {(storageFailureNotice || lookPersistence.error) && (
            <p role="alert" className="text-amber-700 dark:text-amber-300">
              {storageFailureNotice || lookPersistence.error}
            </p>
          )}
          {storageFailureNotice && (
            <button
              type="button"
              onClick={() =>
                Promise.all([itemPersistence.flush(), capsulePersistence.flush()]).catch(() => {})
              }
              className="underline text-nous-text cursor-pointer"
            >
              Retry saving
            </button>
          )}
          {(!itemPersistence.ready || !capsulePersistence.ready || !lookPersistence.ready) &&
            !storageFailureNotice &&
            !lookPersistence.error && (
            <p role="status">Restoring your Wardrobe…</p>
          )}
        </div>
      )}
      {/* Top Header Section — Co-aligned with The Edit */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-nous-border/70">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#109E6C] mb-1">
            <span>NO. 011 · CABINET · WARDROBE &amp; THIMBLE</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl text-nous-text font-normal tracking-tight">
            Wardrobe
          </h1>
          <p className="font-serif italic text-sm sm:text-base text-nous-subtle mt-0.5">
            Garments, materials, and capsules — co-aligned with The Edit and stageable to The Proscenium.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            aria-pressed={showLookComposer}
            onClick={() => setShowLookComposer(!showLookComposer)}
            className={`min-h-[44px] px-4 py-2 rounded-full border font-mono text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors ${
              showLookComposer
                ? 'bg-[#6E1E24] text-white border-[#6E1E24]'
                : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
            }`}
          >
            <ShoppingBag size={13} />
            <span>Look Composer ({capsules.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDefaultsDrawer(true)}
            className="min-h-[44px] px-4 py-2 rounded-full border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-mono text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Manage the 5 Curatorial Omni Default garments (individually removable or restorable)"
          >
            <Sparkles size={13} className="text-[#109E6C]" />
            <span>Omni Defaults ({activeOmniDefaultCount}/5)</span>
          </button>

          <button
            type="button"
            data-testid="wardrobe-batch-import-btn"
            onClick={() => setIsBatchImportOpen(true)}
            className="min-h-[44px] px-4 py-2 rounded-full border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] font-medium text-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Upload size={14} className="text-[#109E6C]" />
            <span>Batch Import</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="min-h-[44px] px-5 py-2 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-medium text-xs flex items-center gap-1.5 cursor-pointer transition-opacity whitespace-nowrap shrink-0"
          >
            <Plus size={15} />
            <span>Add Garment</span>
          </button>
        </div>
      </div>

      {batchImportNotice && (
        <div
          role="status"
          data-testid="wardrobe-batch-import-notice"
          className="px-4 py-3 rounded-2xl border border-[#109E6C]/35 bg-[#109E6C]/10 flex items-center justify-between gap-3 text-xs font-sans text-nous-text"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Check size={14} className="text-[#109E6C] shrink-0" />
            <span>
              Archived{' '}
              <strong className="font-semibold tabular-nums">{batchImportNotice.count}</strong>{' '}
              garment{batchImportNotice.count === 1 ? '' : 's'} into your personal Wardrobe
              {batchImportNotice.capsuleTitle
                ? ` and created capsule “${batchImportNotice.capsuleTitle}”.`
                : '.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setBatchImportNotice(null)}
            aria-label="Dismiss batch import confirmation"
            className="text-nous-subtle hover:text-nous-text cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Interactive Look Composer Drawer */}
      {(showLookComposer || primaryFilter === 'looks') && (
        <div className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#109E6C]">
                LOOK COMPOSER · OUTFIT ARCHITECTURE
              </div>
              <h2 className="font-serif italic text-xl sm:text-2xl text-nous-text">
                Compose Looks for The Edit, Studio &amp; The Proscenium
              </h2>
            </div>
            {showLookComposer && (
              <button
                type="button"
                onClick={() => setShowLookComposer(false)}
                className="p-1.5 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Compose New Look */}
            <form onSubmit={handleSaveComposedLook} className="lg:col-span-5 space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                01 · SELECT GARMENTS FOR LOOK ({lookItemIds.length} SELECTED)
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 rounded-2xl bg-nous-base border border-nous-border">
                {displayableItems.map((g) => {
                  const active = lookItemIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() =>
                        setLookItemIds((prev) =>
                          prev.includes(g.id) ? prev.filter((id) => id !== g.id) : [...prev, g.id]
                        )
                      }
                      className={`px-2.5 py-1 rounded-xl font-mono text-[10px] flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        active
                          ? 'bg-nous-text text-nous-base border-nous-text font-semibold'
                          : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
                      }`}
                    >
                      {active && <Check size={10} />}
                      <span className="truncate max-w-[140px]">{g.title}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={lookTitle}
                  onChange={(e) => setLookTitle(e.target.value)}
                  placeholder="Look Title (e.g. Gallery Opening Silhouette)"
                  className="px-3 py-2 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                />
                <input
                  type="text"
                  value={lookTheme}
                  onChange={(e) => setLookTheme(e.target.value)}
                  placeholder="Styling / Material Thesis..."
                  className="px-3 py-2 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={!lookTitle.trim() || lookItemIds.length === 0}
                  className="px-4 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Save Look
                </button>
                {lookItemIds.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        handleSendPiecesToTheEdit(
                          displayableItems.filter((i) => lookItemIds.includes(i.id))
                        )
                      }
                      className="px-3.5 py-2 rounded-xl border border-[#109E6C]/40 bg-[#109E6C]/10 text-[#109E6C] font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                    >
                      Send to The Edit →
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openProsceniumModal(
                          displayableItems.filter((i) => lookItemIds.includes(i.id)),
                          lookTitle.trim() || undefined
                        )
                      }
                      className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-text font-mono text-[10px] uppercase tracking-wider hover:border-nous-text cursor-pointer"
                    >
                      Push to Proscenium →
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleSendPiecesToStudio(
                          displayableItems.filter((i) => lookItemIds.includes(i.id))
                        )
                      }
                      className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                    >
                      Send to Studio →
                    </button>
                  </>
                )}
              </div>
            </form>

            {/* Right: Saved Looks / Capsules */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                02 · SAVED LOOKS &amp; CAPSULES ({capsules.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-60 overflow-y-auto pr-1">
                {capsules.map((cap) => {
                  const lookGarments = displayableItems.filter((i) => cap.itemIds.includes(i.id));
                  return (
                    <div
                      key={cap.id}
                      className="p-3.5 rounded-2xl bg-nous-base/60 border border-nous-border flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[9.5px] text-[#109E6C] font-semibold">
                            {cap.starTag}
                          </span>
                          <span className="font-mono text-[9px] text-nous-subtle">
                            {lookGarments.length} PIECES
                          </span>
                        </div>
                        <h4 className="font-serif italic text-base text-nous-text mt-0.5">
                          {cap.title}
                        </h4>
                        <p className="text-[11px] text-nous-subtle line-clamp-2 mt-0.5">
                          {cap.theme}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-nous-border/60">
                        <button
                          type="button"
                          onClick={() => handleSendPiecesToTheEdit(lookGarments)}
                          className="text-[10px] font-mono uppercase tracking-wider text-[#109E6C] hover:underline cursor-pointer"
                        >
                          → The Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openProsceniumModal(lookGarments, cap.title)}
                          className="text-[10px] font-mono uppercase tracking-wider text-nous-text hover:underline cursor-pointer"
                        >
                          → Proscenium
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSendPiecesToStudio(lookGarments)}
                          className="text-[10px] font-mono uppercase tracking-wider text-nous-subtle hover:text-nous-text hover:underline cursor-pointer"
                        >
                          → Studio
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Primary Filter Row — Co-aligned with The Edit */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-none text-xs">
          {(
            [
              { id: 'all', label: `All (${partitionCounts.all})` },
              { id: 'edit', label: `Owned · The Edit (${partitionCounts.edit})` },
              { id: 'thimble', label: `Thimble (${partitionCounts.thimble})` },
              { id: 'looks', label: `Looks (${partitionCounts.looks})` },
              { id: 'materials', label: `Materials (${partitionCounts.materials})` },
              { id: 'archive', label: `Archive (${partitionCounts.archive})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPrimaryFilter(tab.id)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                primaryFilter === tab.id
                  ? 'bg-nous-text text-nous-base shadow-xs'
                  : 'bg-nous-surface text-nous-subtle hover:text-nous-text border border-nous-border/80'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Secondary Category Dropdown / Search Filter */}
        <div className="flex items-center gap-2 text-xs">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value as any)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-nous-text text-xs focus:outline-none"
            aria-label="Filter by category"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-2.5 text-nous-subtle" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search garments..."
              className="min-h-[36px] pl-8 pr-3 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text placeholder-nous-subtle w-36 sm:w-48 focus:outline-none focus:ring-1 focus:ring-nous-text"
            />
          </div>

          <input
            ref={wardrobeMatchFileRef}
            data-testid="wardrobe-match-image-input"
            type="file"
            accept="image/*,.heic,.heif"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setWardrobeMatchLoading(true);
              setWardrobeMatchError(null);
              try {
                const normalized = await normalizeUploadedImageFile(file, {
                  maxEdge: 1024,
                  quality: 0.82,
                  maxBytes: 600_000,
                });
                const candidates = displayableItems.slice(0, 32).map((item) => ({
                  id: item.id,
                  label: item.title,
                  text: [item.title, item.brandOrMaker, item.category, item.materials, item.fiber, item.silhouette, item.starTag].filter(Boolean).join(' · '),
                  ...(typeof item.imageUrl === 'string' && item.imageUrl.startsWith('data:image/')
                    ? { imageBase64: item.imageUrl }
                    : {}),
                }));
                const res = await runSmartSemanticMatch({
                  query: { id: 'q', imageBase64: normalized.dataUrl, imageMimeType: normalized.mimeType, text: searchQuery.trim() || undefined },
                  candidates,
                });
                const map: Record<string, number> = {};
                res.matches.forEach((m) => {
                  map[m.id] = m.matchPercent;
                });
                setWardrobeMatchScores(map);
                setWardrobeMatchLabel(file.name);
              } catch (err: any) {
                setWardrobeMatchError(err?.message || 'Visual wardrobe matching failed.');
              } finally {
                setWardrobeMatchLoading(false);
              }
            }}
          />

          <button
            type="button"
            data-testid="wardrobe-smart-match-btn"
            disabled={wardrobeMatchLoading || displayableItems.length === 0}
            onClick={async () => {
              if (!searchQuery.trim()) {
                wardrobeMatchFileRef.current?.click();
                return;
              }
              setWardrobeMatchLoading(true);
              setWardrobeMatchError(null);
              try {
                const candidates = displayableItems.slice(0, 32).map((item) => ({
                  id: item.id,
                  label: item.title,
                  text: [item.title, item.brandOrMaker, item.category, item.materials, item.fiber, item.silhouette, item.starTag].filter(Boolean).join(' · '),
                  ...(typeof item.imageUrl === 'string' && item.imageUrl.startsWith('data:image/')
                    ? { imageBase64: item.imageUrl }
                    : {}),
                }));
                const res = await runSmartSemanticMatch({
                  query: { id: 'q', text: searchQuery.trim() },
                  candidates,
                });
                const map: Record<string, number> = {};
                res.matches.forEach((m) => {
                  map[m.id] = m.matchPercent;
                });
                setWardrobeMatchScores(map);
                setWardrobeMatchLabel(`“${searchQuery.trim()}”`);
              } catch (err: any) {
                setWardrobeMatchError(err?.message || 'Wardrobe Smart Match failed.');
              } finally {
                setWardrobeMatchLoading(false);
              }
            }}
            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#0D7A53]/50 bg-[#E6F7F0]/70 dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300 font-mono text-[10px] uppercase tracking-wider font-semibold hover:bg-[#0D7A53] hover:text-white transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
          >
            {wardrobeMatchLoading ? 'Matching...' : 'Smart Match'}
          </button>

          <button
            type="button"
            onClick={() => wardrobeMatchFileRef.current?.click()}
            disabled={wardrobeMatchLoading || displayableItems.length === 0}
            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-[10px] uppercase tracking-wider hover:border-[#0D7A53] transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
            title="Upload a photo to match garments by visual & material similarity"
          >
            Match Photo
          </button>

          {wardrobeMatchScores && (
            <button
              type="button"
              onClick={() => {
                setWardrobeMatchScores(null);
                setWardrobeMatchLabel(null);
              }}
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {wardrobeMatchError && (
        <div
          role="alert"
          className="px-3.5 py-2 rounded-xl border border-red-300/70 bg-red-50/80 dark:bg-red-950/30 text-xs font-sans text-red-700 dark:text-red-300"
        >
          {wardrobeMatchError}
        </div>
      )}

      {wardrobeMatchScores && (
        <div
          data-testid="wardrobe-smart-match-banner"
          className="px-3.5 py-2 rounded-xl border border-[#0D7A53]/35 bg-[#E6F7F0]/50 dark:bg-emerald-950/30 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-semibold">
            Smart Match active · Ranked by cosine similarity ({wardrobeMatchLabel})
          </span>
          <span className="font-mono text-[10px] text-nous-subtle">
            Top match: {Math.max(0, ...Object.values(wardrobeMatchScores))}%
          </span>
        </div>
      )}

      {/* Collection Status & Batch Selection Action Bar */}
      {filteredItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl border border-nous-border/80 bg-nous-surface/70 text-xs">
          <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
            <span className="tabular-nums">
              Showing all {filteredItems.length} of {displayableItems.length} specimen{displayableItems.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={() => {
                const allVisibleIds = filteredItems.map((i) => i.id);
                const allSelected =
                  allVisibleIds.length > 0 &&
                  allVisibleIds.every((id) => selectedItemIds.includes(id));
                setSelectedItemIds(allSelected ? [] : allVisibleIds);
                setConfirmBulkDelete(false);
              }}
              className="text-nous-text hover:text-[#109E6C] underline underline-offset-2 cursor-pointer"
            >
              {filteredItems.every((i) => selectedItemIds.includes(i.id)) && filteredItems.length > 0
                ? 'Clear selection'
                : 'Select all'}
            </button>
          </div>

          {selectedItems.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-nous-text font-semibold mr-1 tabular-nums">
                {selectedItems.length} selected
              </span>
              <QuickActionToolbar
                itemId={`wardrobe-selection-${selectedItems.map((i) => i.id).sort().join('_').slice(0, 48)}`}
                title={
                  selectedItems.length === 1
                    ? selectedItems[0].title || 'Selected Wardrobe Piece'
                    : `${selectedItems.length} Wardrobe Pieces`
                }
                shareUrl={
                  typeof window !== 'undefined' ? window.location.href : 'https://mimi.you/wardrobe'
                }
                bookmarked={selectedItems.every((i) => Boolean(i.bookmarked))}
                onToggleBookmark={() => {
                  const selectedSet = new Set(selectedItems.map((i) => i.id));
                  const nextState = !selectedItems.every((i) => Boolean(i.bookmarked));
                  setItems((prev) =>
                    prev.map((item) =>
                      selectedSet.has(item.id) ? { ...item, bookmarked: nextState } : item
                    )
                  );
                }}
                onCustomShare={async () => {
                  const summary = selectedItems
                    .slice(0, 8)
                    .map((item) => {
                      const label = item.title || 'Untitled piece';
                      return item.brandOrMaker ? `${label} — ${item.brandOrMaker}` : label;
                    })
                    .join('\n');
                  const extra =
                    selectedItems.length > 8 ? `\n+${selectedItems.length - 8} more` : '';
                  const shareText = `Mimi Wardrobe Selection (${selectedItems.length}):\n${summary}${extra}`;
                  const url =
                    typeof window !== 'undefined'
                      ? window.location.href
                      : 'https://mimi.you/wardrobe';

                  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                    try {
                      await navigator.share({
                        title: `Mimi Wardrobe Selection (${selectedItems.length})`,
                        text: shareText,
                        url,
                      });
                      return 'native';
                    } catch (err: any) {
                      if (err?.name === 'AbortError') return 'none';
                    }
                  }
                  try {
                    await navigator.clipboard.writeText(`${shareText}\n${url}`);
                  } catch {
                    // Clipboard restricted
                  }
                  return 'clipboard';
                }}
                bookmarkLabel="Bookmark"
                bookmarkedLabel="Bookmarked"
                showCopyLink={false}
                compact
                data-testid="wardrobe-selection-quick-actions"
              />
              <button
                type="button"
                onClick={() => handleSendPiecesToTheEdit(selectedItems)}
                className="min-h-[34px] px-3 py-1 rounded-xl border border-[#109E6C]/40 bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300 font-mono text-[10px] uppercase tracking-wider hover:bg-[#109E6C]/20 cursor-pointer"
              >
                Send to The Edit
              </button>
              <button
                type="button"
                onClick={() => openProsceniumModal(selectedItems)}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider hover:opacity-90 flex items-center gap-1 cursor-pointer"
              >
                <Globe size={11} />
                <span>Push to Proscenium</span>
              </button>
              <button
                type="button"
                onClick={() => handleSendPiecesToStudio(selectedItems)}
                className="min-h-[34px] px-3 py-1 rounded-xl border border-nous-border bg-nous-base text-nous-text font-mono text-[10px] uppercase tracking-wider hover:border-nous-text cursor-pointer"
              >
                Send to Studio
              </button>
              <button
                type="button"
                onClick={() => {
                  setLookItemIds(selectedItems.map((i) => i.id));
                  setShowLookComposer(true);
                }}
                className="min-h-[34px] px-3 py-1 rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider cursor-pointer"
              >
                Compose Look
              </button>
              {confirmBulkDelete ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleDeleteGarments(selectedItems.map((i) => i.id))}
                    className="min-h-[34px] px-3 py-1 rounded-xl bg-red-700 text-white font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                  >
                    Confirm Delete ({selectedItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBulkDelete(false)}
                    className="min-h-[34px] px-2.5 py-1 rounded-xl border border-nous-border text-nous-subtle font-mono text-[10px] uppercase cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmBulkDelete(true)}
                  className="min-h-[34px] px-3 py-1 rounded-xl border border-red-400/40 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 size={11} />
                  <span>Delete</span>
                </button>
              )}
            </div>
          ) : (
            <span className="font-mono text-[10px] text-nous-subtle">
              Select garments to batch-send to The Edit, push to Proscenium, or remove
            </span>
          )}
        </div>
      )}

      {storageFailureNotice && (
        <div
          role="alert"
          data-testid="wardrobe-storage-error-banner"
          className="px-4 py-3 rounded-2xl border border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/30 text-xs text-nous-text flex items-center justify-between gap-3"
        >
          <span>{storageFailureNotice}</span>
          <button
            type="button"
            onClick={() => Promise.all([itemPersistence.flush(), capsulePersistence.flush()]).catch(() => {})}
            className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
          >
            Retry saving
          </button>
        </div>
      )}

      {/* Garment Cards Grid — Shows ALL matching garments without truncation */}
      {filteredItems.length === 0 ? (
        <div className="p-10 rounded-3xl border border-dashed border-nous-border bg-nous-surface text-center flex flex-col items-center justify-center space-y-4">
          <div className="max-w-md space-y-1.5">
            <h3 className="font-serif italic text-xl text-nous-text">
              No garments in this partition
            </h3>
            <p className="text-xs text-nous-subtle leading-relaxed">
              Add your own garment, switch filters, or restore the 5 Curatorial Omni Default specimens anytime.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="min-h-[44px] px-5 py-2 rounded-full bg-nous-text text-nous-base hover:opacity-90 text-xs font-medium cursor-pointer"
            >
              + Add Garment
            </button>
            {activeOmniDefaultCount < 5 && (
              <button
                type="button"
                onClick={handleRestoreAllOmniDefaults}
                className="min-h-[44px] px-4 py-2 rounded-full border border-nous-border bg-nous-base text-nous-text hover:border-nous-text text-xs font-mono cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw size={12} />
                <span>Restore Omni Defaults (5)</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div id="wardrobe-collection-surface" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {filteredItems.map((item) => {
            const isSelected = activeDossierItem?.id === item.id;
            const isMultiSelected = selectedItemIds.includes(item.id);
            const isOmniDefault = omniDefaultIdSet.has(item.id);
            const normStatus = normalizeOwnershipStatus(item.status);
            const isPendingDelete = confirmDeleteId === item.id;

            const statusDescriptor =
              normStatus === 'considering'
                ? 'Thimble'
                : normStatus === 'archived'
                ? 'Archive'
                : canReportLongTermWear(item.status)
                ? `Owned · ${item.wearCount || 0} wears`
                : 'The Edit';

            const primarySrc = (
              item.assetDataUrl ||
              item.images?.find((img) => img.isPrimary)?.url ||
              item.imageUrl ||
              ''
            ).trim();
            const hasRenderablePhoto = Boolean(primarySrc) && !brokenImageIds.has(item.id);

            return (
              <div
                key={item.id}
                onClick={() => handleOpenDossier(item.id)}
                className={`group relative rounded-2xl border transition-all cursor-pointer overflow-hidden flex flex-col justify-between ${
                  isSelected
                    ? 'border-nous-text shadow-sm ring-1 ring-nous-text/30 bg-nous-surface paper-card'
                    : isMultiSelected
                    ? 'border-[#109E6C] bg-nous-surface paper-card shadow-xs'
                    : 'border-nous-border/80 bg-nous-surface paper-card shadow-2xs hover:border-nous-subtle'
                }`}
              >
                {/* Vertical 3:4 Garment Image Container */}
                <div className="aspect-[3/4] relative bg-nous-base overflow-hidden">
                  {hasRenderablePhoto ? (
                    <img
                      src={primarySrc}
                      alt={`${item.brandOrMaker} ${item.title}`}
                      onError={() => handleMarkImageBroken(item.id)}
                      className="w-full h-full object-cover object-top group-hover:scale-103 transition-transform duration-300"
                      loading="lazy"
                    />
                  ) : (
                    <div
                      data-testid="wardrobe-pending-photo-placeholder"
                      className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-b from-stone-100 to-stone-200/70 dark:from-zinc-900 dark:to-zinc-950 border-b border-nous-border/50"
                    >
                      <ImageIcon size={20} className="text-nous-subtle/60 mb-2" />
                      <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-text font-semibold">
                        {item.brandOrMaker}
                      </span>
                      <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-nous-subtle mt-1">
                        PHOTOGRAPH PENDING
                      </span>
                      <span className="font-mono text-[8px] uppercase tracking-wider text-nous-subtle/75 mt-2">
                        Archival Specimen
                      </span>
                    </div>
                  )}

                  {/* Top-Left Subtle Multi-Select Toggle */}
                  <button
                    type="button"
                    aria-label={isMultiSelected ? `Deselect ${item.title}` : `Select ${item.title}`}
                    aria-pressed={isMultiSelected}
                    onClick={(e) => handleToggleSelect(item.id, e)}
                    className={`absolute top-2 left-2 z-20 w-7 h-7 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
                      isMultiSelected
                        ? 'bg-nous-text text-nous-base border-nous-text opacity-100'
                        : 'bg-white/85 dark:bg-zinc-900/85 text-nous-text border-nous-border/80 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100'
                    }`}
                  >
                    {isMultiSelected ? <Check size={13} /> : <span className="w-2.5 h-2.5 rounded-xs border border-current" />}
                  </button>

                  {/* Universal Pocket (♡/♥) & Open Desk (♧/♣) Corner Overlay */}
                  <DestinationControls
                    canonicalObjectId={item.id}
                    sourceType="wardrobe_item"
                    sourceChamber="wardrobe"
                    title={item.title}
                    subtitle={[item.brandOrMaker, item.category, item.silhouette].filter(Boolean).join(' · ')}
                    summary={item.materials || item.stylingNotes || item.userCommentary || ''}
                    imageUrl={primarySrc}
                    tags={[
                      item.category,
                      item.color,
                      ...(Array.isArray(item.season) ? item.season : item.season ? [item.season] : []),
                      normStatus,
                    ].filter(Boolean) as string[]}
                    sourceVersion={item.version || 1}
                    visibility={item.visibility || 'private'}
                    publicationAuthorized={Boolean(item.publicationAuthorized)}
                    variant="overlay"
                    position="top-right"
                    size="sm"
                    uid={uid}
                  />
                </div>

                {/* Unboxed Editorial Card Caption & Quiet Delete Control */}
                <div className="p-3 space-y-1.5">
                  <div>
                    <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle truncate">
                      {item.brandOrMaker}
                    </p>
                    <h3 className="font-serif italic text-sm font-medium text-nous-text truncate">
                      {item.title}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-0.5">
                    <span className="font-mono text-[9.5px] text-nous-subtle truncate">
                      {[
                        statusDescriptor,
                        item.category,
                        isOmniDefault ? 'Omni Default' : null,
                        item.purchasePrice && item.wearCount > 0 && canReportLongTermWear(item.status)
                          ? `$${Math.round(item.purchasePrice / Math.max(item.wearCount, 1))}/wear`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>

                    {isPendingDelete ? (
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => handleDeleteGarments([item.id])}
                          className="font-mono text-[9px] uppercase text-red-700 dark:text-red-400 font-semibold hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="font-mono text-[9px] text-nous-subtle hover:text-nous-text cursor-pointer"
                          aria-label="Cancel delete"
                        >
                          ×
                        </button>
                      </div>
                    ) : (
                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          data-testid={`wardrobe-card-9x16-${item.id}`}
                          aria-label={`Share ${item.title} as 9:16 Story Card`}
                          title="Generate 9:16 Social Share Card"
                          onClick={(e) => {
                            e.stopPropagation();
                            openSocialShareCard9x16(buildWardrobeSocialShareSpec(item));
                          }}
                          className="p-1 text-nous-subtle/70 hover:text-[#0D7A53] dark:hover:text-emerald-400 transition-colors cursor-pointer shrink-0 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                        >
                          <Smartphone size={12} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.title}`}
                          title="Remove garment from Wardrobe"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(item.id);
                          }}
                          className="p-1 text-nous-subtle/60 hover:text-red-700 dark:hover:text-red-400 transition-colors cursor-pointer shrink-0 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Wardrobe -> Specimen Cabinet & Semantic Marker Actions */}
                  <div
                    className="flex items-center gap-1.5 pt-2 mt-1 border-t border-nous-border/60"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      data-testid={`wardrobe-shelve-cabinet-${item.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleShelveGarmentInCabinet(item);
                      }}
                      className={`flex-1 min-h-[28px] px-2 py-1 rounded-md border font-mono text-[9px] uppercase tracking-[0.12em] transition-colors cursor-pointer truncate ${
                        shelvedSpecimenIds.has(`spec_wardrobe_${item.id}`)
                          ? 'border-[#3D5A47]/40 bg-[#3D5A47]/10 text-[#2E4837] dark:text-emerald-300'
                          : 'border-nous-border bg-nous-base text-nous-text hover:border-nous-text'
                      }`}
                      title="Shelve full garment dossier (thumbnail, palette, material notes, conceptual brief) in Specimen Cabinet"
                    >
                      {shelvedSpecimenIds.has(`spec_wardrobe_${item.id}`)
                        ? 'Shelved ✓'
                        : 'Shelve in Cabinet'}
                    </button>
                    <button
                      type="button"
                      data-testid={`wardrobe-mint-marker-${item.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenMintForGarment(item);
                      }}
                      className="min-h-[28px] px-2 py-1 rounded-md border border-nous-border bg-nous-surface text-nous-subtle hover:border-nous-text hover:text-nous-text font-mono text-[9px] uppercase tracking-[0.12em] transition-colors cursor-pointer shrink-0"
                      title="Mint *star-tag Semantic Marker for this garment and suggested material attributes"
                    >
                      *Mint
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Expanded Garment Detail Section — Selected Object Folio */}
      {activeDossierItem && (
        <div className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-5 sm:p-7 space-y-5 shadow-xs">
          {/* Folio Header with Direct Cross-Chamber Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border/60 pb-3.5">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span className="font-serif italic text-base sm:text-lg text-nous-text">
                Selected Object Folio
              </span>
              <span className="font-mono text-[10px] text-nous-subtle uppercase tracking-wider">
                {[
                  activeDossierItem.specimenCode || 'WARDROBE / SPECIMEN',
                  omniDefaultIdSet.has(activeDossierItem.id)
                    ? 'Omni Default'
                    : activeDossierItem.isDemoRecord
                    ? 'Demo Record'
                    : null,
                  activeDossierItem.visibility === 'public' ? 'Staged on Proscenium' : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 relative">
              <DestinationControls
                canonicalObjectId={activeDossierItem.id}
                sourceType="wardrobe_item"
                sourceChamber="wardrobe"
                title={activeDossierItem.title}
                subtitle={[activeDossierItem.brandOrMaker, activeDossierItem.category].filter(Boolean).join(' · ')}
                summary={activeDossierItem.materials || activeDossierItem.stylingNotes || activeDossierItem.userCommentary || ''}
                imageUrl={activeDossierItem.assetDataUrl || activeDossierItem.imageUrl}
                tags={[activeDossierItem.category, activeDossierItem.color].filter(Boolean) as string[]}
                sourceVersion={activeDossierItem.version || 1}
                visibility={activeDossierItem.visibility || 'private'}
                publicationAuthorized={Boolean(activeDossierItem.publicationAuthorized)}
                variant="inline"
                showLabels
                size="sm"
                uid={uid}
              />

              <button
                type="button"
                onClick={() => handleSendPiecesToTheEdit([activeDossierItem])}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#109E6C]/40 bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C]/20 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ExternalLink size={12} />
                <span>Send to The Edit</span>
              </button>

              <button
                type="button"
                onClick={() => openProsceniumModal([activeDossierItem])}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-opacity"
              >
                <Globe size={12} />
                <span>Push to Proscenium</span>
              </button>

              <button
                type="button"
                data-testid="wardrobe-folio-9x16-btn"
                onClick={() => openSocialShareCard9x16(buildWardrobeSocialShareSpec(activeDossierItem))}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#109E6C]/40 bg-[#FAF8F5] dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Generate 9:16 Social Share Card for this Wardrobe specimen"
              >
                <Smartphone size={12} />
                <span>9:16 Card</span>
              </button>

              <button
                type="button"
                data-testid="wardrobe-folio-shelve-cabinet-btn"
                onClick={() => handleShelveGarmentInCabinet(activeDossierItem)}
                className={`min-h-[38px] px-3 py-1.5 rounded-md border font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors ${
                  shelvedSpecimenIds.has(`spec_wardrobe_${activeDossierItem.id}`)
                    ? 'border-[#3D5A47]/50 bg-[#3D5A47]/10 text-[#2E4837] dark:text-emerald-300'
                    : 'border-nous-border bg-nous-base text-nous-text hover:border-nous-text'
                }`}
              >
                <Layers size={12} />
                <span>
                  {shelvedSpecimenIds.has(`spec_wardrobe_${activeDossierItem.id}`)
                    ? 'Shelved in Specimen Cabinet'
                    : 'Shelve in Specimen Cabinet'}
                </span>
              </button>

              <button
                type="button"
                data-testid="wardrobe-folio-mint-marker-btn"
                onClick={() => handleOpenMintForGarment(activeDossierItem)}
                className="min-h-[38px] px-3 py-1.5 rounded-md border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Asterisk size={12} />
                <span>Mint Semantic Marker</span>
              </button>

              <button
                type="button"
                onClick={() => handleSendPiecesToStudio([activeDossierItem])}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base text-nous-text hover:border-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowRight size={12} />
                <span>Studio</span>
              </button>

              {confirmDeleteId === activeDossierItem.id ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDeleteGarments([activeDossierItem.id])}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-red-700 text-white font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activeDossierItem.id)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-nous-border text-nous-subtle hover:text-red-700 dark:hover:text-red-400 hover:border-red-400/50 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
                  title="Delete this garment from Wardrobe"
                >
                  <Trash2 size={12} />
                  <span>Delete</span>
                </button>
              )}

              <button
                type="button"
                aria-label="More garment options"
                aria-expanded={showDossierMenu}
                onClick={() => setShowDossierMenu(!showDossierMenu)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl hover:bg-nous-base text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
                title="More options"
              >
                <MoreHorizontal size={18} />
              </button>

              {showDossierMenu && (
                <div className="absolute right-0 top-10 z-30 w-52 rounded-2xl bg-nous-surface border border-nous-border p-2 shadow-xl space-y-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      handleCopyObservationForMimi(activeDossierItem);
                      setShowDossierMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-nous-base flex items-center gap-2 text-nous-text cursor-pointer"
                  >
                    <Copy size={13} />
                    <span>Copy for Mimi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const grid = document.getElementById('wardrobe-collection-surface');
                      if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      setShowDossierMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-nous-base flex items-center gap-2 text-nous-text cursor-pointer"
                  >
                    <Layers size={13} />
                    <span>Back to Collection</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Two-Column Detail Container: Left Photo & 6-Slot Richer Uploads + Right Specs */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Left Photo & Richer Uploads (6 Provenance Slots) */}
            <div className="md:col-span-5 space-y-3">
              <div className="aspect-[3/4] relative rounded-2xl overflow-hidden bg-nous-base border border-nous-border/80">
                {hasDossierImage ? (
                  <img
                    src={currentDisplayImage}
                    alt={`${activeDossierItem.brandOrMaker} ${activeDossierItem.title}`}
                    onError={() =>
                      handleMarkImageBroken(`${activeDossierItem.id}:${currentDisplayImage}`)
                    }
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div
                    data-testid="wardrobe-dossier-pending-photo"
                    className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-stone-100 to-stone-200/70 dark:from-zinc-900 dark:to-zinc-950"
                  >
                    <ImageIcon size={28} className="text-nous-subtle/60 mb-3" />
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-text font-semibold">
                      {activeDossierItem.brandOrMaker}
                    </span>
                    <p className="font-serif italic text-base text-nous-text mt-1">
                      {activeDossierItem.title}
                    </p>
                    <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle mt-2">
                      PHOTOGRAPH PENDING · ARCHIVAL SPECIMEN
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingUploadRole('front');
                        dossierFileInputRef.current?.click();
                      }}
                      className="mt-4 px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[10px] uppercase tracking-wider text-nous-text flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Upload size={12} />
                      <span>Upload Front Photo</span>
                    </button>
                  </div>
                )}

                {/* StarTag Overlay */}
                <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-xs font-mono text-[10px] text-white font-medium">
                  {activeDossierItem.starTag || formatStarTag(activeDossierItem.title)}
                </div>

                {/* Active Slot Role Badge */}
                <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-xs font-mono text-[9px] uppercase tracking-wider text-[#109E6C] font-semibold">
                  SLOT // {(activeSlotImage?.role || 'front').toUpperCase()}
                </div>
              </div>

              {activeSlotImage && (activeSlotImage.credit || activeSlotImage.rightsStatus || activeSlotImage.caption) && (
                <div className="px-3 py-2 rounded-xl bg-nous-base/60 border border-nous-border/70 text-[10px] font-mono text-nous-subtle space-y-0.5">
                  {activeSlotImage.caption && (
                    <p className="text-nous-text/90 font-sans text-[11px]">{activeSlotImage.caption}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 uppercase tracking-wider text-[9px]">
                    {activeSlotImage.credit && <span>Source: {activeSlotImage.credit}</span>}
                    {activeSlotImage.rightsStatus && (
                      <span>Rights: {activeSlotImage.rightsStatus.replace(/_/g, ' ')}</span>
                    )}
                  </div>
                </div>
              )}

              {/* Richer Uploads: 6 Dedicated Provenance Slots (Front / Back / Detail / Material / Label / On-Body) */}
              <div className="space-y-2 p-3 rounded-2xl bg-nous-base/50 border border-nous-border">
                <div className="flex items-center justify-between text-[10px] font-mono text-nous-subtle uppercase">
                  <span>RICHER UPLOADS · 6 PROVENANCE SLOTS</span>
                  <input
                    ref={dossierFileInputRef}
                    type="file"
                    accept="image/*,.heic,.heif"
                    onChange={(e) => handleDossierAssetUpload(e, pendingUploadRole)}
                    className="hidden"
                  />
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {PROVENANCE_SLOTS.map((slot) => {
                    const matchedIdx = activeImages.findIndex(
                      (img) => img.role === slot.role || (slot.role === 'front' && img.role === 'main')
                    );
                    const matchedImg = matchedIdx >= 0 ? activeImages[matchedIdx] : null;
                    const isSelectedSlot = matchedIdx >= 0 && activeDossierImageIndex === matchedIdx;

                    return (
                      <div key={slot.role} className="flex flex-col items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (matchedIdx >= 0) {
                              setActiveDossierImageIndex(matchedIdx);
                            } else {
                              setPendingUploadRole(slot.role);
                              dossierFileInputRef.current?.click();
                            }
                          }}
                          className={`relative w-full aspect-square rounded-xl overflow-hidden border transition-all cursor-pointer flex items-center justify-center bg-nous-surface ${
                            isSelectedSlot
                              ? 'border-nous-text ring-1 ring-nous-text'
                              : matchedImg
                              ? 'border-nous-border opacity-85 hover:opacity-100'
                              : 'border-dashed border-nous-border hover:border-[#109E6C]'
                          }`}
                          title={matchedImg ? `View ${slot.label} photo` : `Upload ${slot.label} photo`}
                        >
                          {matchedImg ? (
                            <img
                              src={matchedImg.url}
                              alt={slot.label}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Upload size={11} className="text-nous-subtle" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingUploadRole(slot.role);
                            dossierFileInputRef.current?.click();
                          }}
                          className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle hover:text-[#109E6C] cursor-pointer"
                        >
                          {slot.label}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Information Column */}
            <div className="md:col-span-7 space-y-4">
              {/* Title & Badges Row */}
              <div>
                <h2 className="font-serif italic text-2xl sm:text-3xl text-nous-text font-medium">
                  {activeDossierItem.title}
                </h2>

                <p className="mt-1.5 font-mono text-[10.5px] uppercase tracking-wider text-nous-subtle">
                  {[
                    activeDossierItem.brandOrMaker,
                    activeDossierItem.status === 'considering' ? 'Thimble' : 'The Edit',
                    activeDossierItem.category,
                    activeDossierItem.color,
                    activeDossierItem.weight,
                    activeDossierItem.season
                      ? Array.isArray(activeDossierItem.season)
                        ? activeDossierItem.season.join(' / ')
                        : activeDossierItem.season
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {activeDossierItem.aestheticTags && activeDossierItem.aestheticTags.length > 0 && (
                  <p
                    data-testid="wardrobe-dossier-tags"
                    className="mt-1 font-mono text-[10.5px] text-[#0D7A53] dark:text-emerald-400"
                  >
                    {activeDossierItem.aestheticTags.map((tag) => `#${tag}`).join(' · ')}
                  </p>
                )}
                {/* Distinct Ownership vs Origin & Custody Summary (Section 11) */}
                {(() => {
                  const dims = describeWardrobeObjectDimensions(activeDossierItem);
                  return (
                    <div
                      data-testid="wardrobe-object-dimensions"
                      className="mt-3 rounded-2xl border border-nous-border/80 bg-nous-base/60 p-3.5 space-y-2 text-xs"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[10px] uppercase tracking-wider">
                        <div>
                          <span className="text-nous-subtle block text-[9px]">Ownership</span>
                          <span className="text-nous-text font-semibold">{dims.ownershipLabel}</span>
                        </div>
                        <div>
                          <span className="text-nous-subtle block text-[9px]">Origin / Role</span>
                          <span className="text-nous-text font-semibold">{dims.originLabel}</span>
                        </div>
                        <div>
                          <span className="text-nous-subtle block text-[9px]">Wear &amp; Revision</span>
                          <span className="text-nous-text tabular-nums">
                            {dims.wearSummaryLabel} · {dims.canonicalVersionLabel}
                          </span>
                        </div>
                      </div>
                      <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                        {dims.permissionLabel}
                        {dims.demonstrationNotice ? ` · ${dims.demonstrationNotice}` : ''}
                      </p>
                    </div>
                  );
                })()}
              </div>

              {/* Dossier Tabs: Garment Intel | Wear & Value | Looks | Notes | Sources */}
              <div
                role="tablist"
                aria-label="Selected object folio sections"
                className="flex items-center gap-3 border-b border-nous-border/70 pt-1 text-xs overflow-x-auto scrollbar-none"
              >
                {(
                  [
                    { id: 'details', label: 'Garment Intel' },
                    { id: 'wear_log', label: 'Wear & Value' },
                    { id: 'looks', label: 'Looks' },
                    { id: 'notes', label: 'Notes' },
                    { id: 'sources', label: 'Sources' },
                    {
                      id: 'lineage',
                      label: `Lineage${activeObjectLineage.length > 0 ? ` (${activeObjectLineage.length})` : ''}`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeDossierTab === tab.id}
                    onClick={() => setActiveDossierTab(tab.id)}
                    className={`min-h-[40px] pb-2 px-1 font-sans transition-colors cursor-pointer border-b-2 -mb-px shrink-0 ${
                      activeDossierTab === tab.id
                        ? 'border-nous-text text-nous-text font-semibold'
                        : 'border-transparent text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab 1: Garment Intel (Fiber, weight, season, care, cost, affiliate, maker provenance notes) */}
              {activeDossierTab === 'details' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                      GARMENT INTEL // TECHNICAL PROVENANCE
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsEditingIntel(!isEditingIntel)}
                      className="px-3 py-1 rounded-xl border border-nous-border bg-nous-base text-nous-text font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                    >
                      {isEditingIntel ? 'Done Editing' : 'Edit Intel'}
                    </button>
                  </div>

                  {isEditingIntel ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-nous-base/60 border border-nous-border text-xs">
                      <div>
                        <label className="font-mono text-[9.5px] uppercase text-nous-subtle block mb-1">
                          Fiber Composition
                        </label>
                        <input
                          type="text"
                          value={activeDossierItem.fiber || activeDossierItem.materials || ''}
                          onChange={(e) =>
                            handleUpdateDossierField({ fiber: e.target.value, materials: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-nous-text"
                        />
                      </div>
                      <div>
                        <label className="font-mono text-[9.5px] uppercase text-nous-subtle block mb-1">
                          Fabric Weight (GSM / oz)
                        </label>
                        <input
                          type="text"
                          value={activeDossierItem.weight || ''}
                          onChange={(e) => handleUpdateDossierField({ weight: e.target.value })}
                          placeholder="e.g. 380 GSM / 14oz"
                          className="w-full px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-nous-text"
                        />
                      </div>
                      <div>
                        <label className="font-mono text-[9.5px] uppercase text-nous-subtle block mb-1">
                          Season
                        </label>
                        <input
                          type="text"
                          value={
                            Array.isArray(activeDossierItem.season)
                              ? activeDossierItem.season.join(', ')
                              : activeDossierItem.season || ''
                          }
                          onChange={(e) => handleUpdateDossierField({ season: e.target.value })}
                          placeholder="e.g. AW 26 / All Seasons"
                          className="w-full px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-nous-text"
                        />
                      </div>
                      <div>
                        <label className="font-mono text-[9.5px] uppercase text-nous-subtle block mb-1">
                          Care Protocol
                        </label>
                        <input
                          type="text"
                          value={activeDossierItem.care || ''}
                          onChange={(e) => handleUpdateDossierField({ care: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-nous-text"
                        />
                      </div>
                      <div>
                        <label className="font-mono text-[9.5px] uppercase text-nous-subtle block mb-1">
                          Acquisition Cost (USD)
                        </label>
                        <input
                          type="number"
                          value={activeDossierItem.purchasePrice ?? ''}
                          onChange={(e) =>
                            handleUpdateDossierField({
                              purchasePrice: e.target.value ? Number(e.target.value) : undefined,
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-nous-text"
                        />
                      </div>
                      <div>
                        <label className="font-mono text-[9.5px] uppercase text-nous-subtle block mb-1">
                          Affiliate / Reference Link
                        </label>
                        <input
                          type="url"
                          value={activeDossierItem.affiliateUrl || activeDossierItem.sourceUrl || ''}
                          onChange={(e) =>
                            handleUpdateDossierField({
                              affiliateUrl: e.target.value,
                              sourceUrl: e.target.value,
                            })
                          }
                          placeholder="https://..."
                          className="w-full px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-nous-text"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="font-mono text-[9.5px] uppercase text-nous-subtle block mb-1">
                          Maker Provenance Notes
                        </label>
                        <textarea
                          rows={2}
                          value={
                            activeDossierItem.makerProvenanceNotes ||
                            activeDossierItem.provenance ||
                            ''
                          }
                          onChange={(e) =>
                            handleUpdateDossierField({
                              makerProvenanceNotes: e.target.value,
                              provenance: e.target.value,
                            })
                          }
                          placeholder="Atelier origin, loom details, batch edition, or maker notes..."
                          className="w-full px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-nous-text"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="border border-nous-border/80 rounded-2xl overflow-hidden divide-y divide-nous-border/60 text-xs">
                      <div className="grid grid-cols-3 p-3 bg-nous-base/40">
                        <span className="font-mono text-nous-subtle uppercase text-[10.5px]">Fiber</span>
                        <span className="col-span-2 text-nous-text font-medium">
                          {activeDossierItem.fiber || activeDossierItem.materials || '100% natural fiber'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 p-3">
                        <span className="font-mono text-nous-subtle uppercase text-[10.5px]">Weight &amp; Season</span>
                        <span className="col-span-2 text-nous-text">
                          {activeDossierItem.weight || 'Mid-heavy archival gauge'} ·{' '}
                          {Array.isArray(activeDossierItem.season)
                            ? activeDossierItem.season.join(' / ')
                            : activeDossierItem.season || 'All Seasons'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 p-3 bg-nous-base/40">
                        <span className="font-mono text-nous-subtle uppercase text-[10.5px]">Fit / Silhouette</span>
                        <span className="col-span-2 text-nous-text">
                          {activeDossierItem.silhouette || 'Architectural tailored column'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 p-3">
                        <span className="font-mono text-nous-subtle uppercase text-[10.5px]">Care</span>
                        <span className="col-span-2 text-nous-text">
                          {activeDossierItem.care || 'Specialist dry clean only'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 p-3 bg-nous-base/40">
                        <span className="font-mono text-nous-subtle uppercase text-[10.5px]">Cost &amp; CPW</span>
                        <span className="col-span-2 text-nous-text font-medium">
                          {activeDossierItem.purchasePrice ? `$${activeDossierItem.purchasePrice}` : 'Unrecorded'}
                          {activeCpw !== null ? ` ($${activeCpw} / wear)` : ''}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 p-3">
                        <span className="font-mono text-nous-subtle uppercase text-[10.5px]">Affiliate / Link</span>
                        <span className="col-span-2 text-nous-text truncate">
                          {(() => {
                            const safeHref = sanitizeExternalHttpUrl(
                              activeDossierItem.affiliateUrl || activeDossierItem.sourceUrl
                            );
                            return safeHref ? (
                              <a
                                href={safeHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#109E6C] hover:underline font-mono text-[11px]"
                              >
                                {safeHref}
                              </a>
                            ) : (
                              'No external affiliate link bound'
                            );
                          })()}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 p-3 bg-nous-base/40">
                        <span className="font-mono text-nous-subtle uppercase text-[10.5px]">Maker Provenance</span>
                        <span className="col-span-2 text-nous-text">
                          {activeDossierItem.makerProvenanceNotes ||
                            activeDossierItem.provenance ||
                            'Archive / direct studio acquisition'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Material Passport · Studio Addressing & Permissions */}
                  <div
                    data-testid="wardrobe-material-passport-panel"
                    className="p-3.5 rounded-2xl bg-nous-base/50 border border-nous-border space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 font-semibold">
                        Material Passport · Studio Handle {buildWardrobeAlias(activeDossierItem)} · v{activeDossierItem.version || 1}
                      </span>
                      <div className="flex items-center gap-3 font-mono text-[10px]">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-nous-text">
                          <input
                            type="checkbox"
                            checked={Boolean(
                              activeDossierItem.publicationAuthorized ||
                                activeDossierItem.visibility === 'public'
                            )}
                            onChange={(e) =>
                              handleUpdateDossierField({
                                publicationAuthorized: e.target.checked,
                                visibility: e.target.checked ? 'public' : 'private',
                                version: (activeDossierItem.version || 1) + 1,
                              })
                            }
                          />
                          <span>Publication-authorized</span>
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="font-mono text-[9.5px] uppercase text-nous-subtle block mb-1">
                          Studio @Alias
                        </label>
                        <input
                          type="text"
                          value={activeDossierItem.aliases?.[0] || ''}
                          onChange={(e) =>
                            handleUpdateDossierField({
                              aliases: e.target.value.trim()
                                ? [normalizeAliasHandle(e.target.value)]
                                : [],
                            })
                          }
                          placeholder={buildWardrobeAlias(activeDossierItem)}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border font-mono text-[11px] text-nous-text"
                        />
                      </div>
                      <div>
                        <label className="font-mono text-[9.5px] uppercase text-nous-subtle block mb-1">
                          Personal Commentary (Studio-scoped)
                        </label>
                        <input
                          type="text"
                          value={activeDossierItem.userCommentary || ''}
                          onChange={(e) =>
                            handleUpdateDossierField({
                              userCommentary: e.target.value,
                            })
                          }
                          placeholder="Memories, sensory notes, or editorial associations…"
                          className="w-full px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text"
                        />
                      </div>
                    </div>

                    {(() => {
                      const pp = deriveMaterialPassport(activeDossierItem);
                      return (
                        <div className="font-mono text-[10px] text-nous-subtle pt-1 border-t border-nous-border/60">
                          {[
                            pp.materials.length > 0 ? `Materials: ${pp.materials.join(', ')}` : null,
                            pp.colors.length > 0 ? `Colors: ${pp.colors.join(', ')}` : null,
                            pp.silhouette ? `Silhouette: ${pp.silhouette}` : null,
                            pp.era ? `Era: ${pp.era}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Missing material attributes remain unknown until documented.'}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* Tab 2: Wear & Value (Wear count, cost per wear, condition, longevity insights) */}
              {activeDossierTab === 'wear_log' && (
                <div className="space-y-4">
                  {/* Wear & Value 4-Metric Summary Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-2xl bg-nous-base/50 border border-nous-border">
                      <span className="font-mono text-[9px] uppercase text-nous-subtle block">
                        WEAR COUNT
                      </span>
                      <span className="font-serif italic text-xl text-nous-text">
                        {activeDossierItem.wearCount || 0} wears
                      </span>
                    </div>

                    <div className="p-3 rounded-2xl bg-nous-base/50 border border-nous-border">
                      <span className="font-mono text-[9px] uppercase text-nous-subtle block">
                        COST PER WEAR
                      </span>
                      <span className="font-serif italic text-xl text-[#109E6C]">
                        {activeCpw !== null ? `$${activeCpw}` : '—'}
                      </span>
                    </div>

                    <div className="p-3 rounded-2xl bg-nous-base/50 border border-nous-border">
                      <span className="font-mono text-[9px] uppercase text-nous-subtle block">
                        CONDITION
                      </span>
                      <select
                        value={activeDossierItem.condition || 'Good'}
                        onChange={(e) =>
                          handleUpdateDossierField({ condition: e.target.value as GarmentCondition })
                        }
                        className="mt-0.5 bg-transparent font-serif italic text-sm text-nous-text focus:outline-none cursor-pointer"
                      >
                        <option value="Pristine">Pristine</option>
                        <option value="Excellent">Excellent</option>
                        <option value="Good">Good</option>
                        <option value="Patina / Worn-In">Patina / Worn-In</option>
                        <option value="Repaired">Repaired</option>
                      </select>
                    </div>

                    <div className="p-3 rounded-2xl bg-nous-base/50 border border-nous-border">
                      <span className="font-mono text-[9px] uppercase text-nous-subtle block">
                        LONGEVITY INSIGHT
                      </span>
                      <span className="font-serif italic text-sm text-nous-text block mt-0.5">
                        {(activeDossierItem.wearCount || 0) >= 30
                          ? 'Heirloom Anchor (30+ wears)'
                          : (activeDossierItem.wearCount || 0) >= 10
                          ? 'Active Rotation (Proven)'
                          : 'Early Rotation Phase'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-nous-subtle font-mono">
                      {activeDossierItem.yearsInUse
                        ? `${activeDossierItem.yearsInUse} yrs in archive · ${activeDossierItem.repairCount || 0} documented repairs`
                        : 'Longevity tracking active across wear events'}
                    </p>

                    {canReportLongTermWear(activeDossierItem.status) ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleQuickIncrementWear(activeDossierItem.id)}
                          className="px-3.5 py-1.5 rounded-full border border-nous-border bg-nous-base text-nous-text hover:border-nous-text text-xs font-mono cursor-pointer"
                        >
                          +1 Quick Wear
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsLogWearModalOpen(true)}
                          className="px-4 py-1.5 rounded-full bg-nous-text text-nous-base hover:opacity-90 text-xs font-medium cursor-pointer"
                        >
                          + Log Detailed Wear
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-amber-700 font-mono">
                        Locked while in Thimble
                      </span>
                    )}
                  </div>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {activeDossierItem.wearEvents && activeDossierItem.wearEvents.length > 0 ? (
                      activeDossierItem.wearEvents.map((w) => (
                        <div key={w.id} className="p-3 rounded-xl bg-nous-base/50 border border-nous-border/70 text-xs space-y-1">
                          <div className="flex items-center justify-between font-mono text-[10.5px] text-nous-subtle">
                            <span>{w.date}</span>
                            {w.durationHours && <span>{w.durationHours} hrs</span>}
                          </div>
                          <p className="font-medium text-nous-text">{w.occasion}</p>
                          {w.notes && <p className="text-nous-subtle text-[11px]">{w.notes}</p>}
                        </div>
                      ))
                    ) : (
                      <div className="p-6 text-center border border-dashed border-nous-border rounded-xl text-nous-subtle text-xs">
                        No wear events recorded yet.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 3: Looks */}
              {activeDossierTab === 'looks' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-mono uppercase text-nous-subtle">
                      CAPSULES &amp; STYLING COMPOSITIONS
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowLookComposer(true);
                          if (!lookItemIds.includes(activeDossierItem.id)) {
                            setLookItemIds((prev) => [...prev, activeDossierItem.id]);
                          }
                        }}
                        className="px-3.5 py-1 rounded-full bg-[#6E1E24] text-white text-xs font-mono cursor-pointer"
                      >
                        + Compose Look with Piece
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendPiecesToStudio([activeDossierItem])}
                        className="px-3.5 py-1 rounded-full border border-nous-border text-xs font-mono hover:bg-nous-base cursor-pointer"
                      >
                        Bridge to Studio (*tag) →
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {capsules
                      .filter((c) => c.itemIds.includes(activeDossierItem.id))
                      .map((cap) => (
                        <div key={cap.id} className="p-3 rounded-xl bg-nous-base/60 border border-nous-border space-y-1">
                          <span className="font-mono text-[9.5px] text-[#109E6C] font-semibold">{cap.starTag}</span>
                          <h4 className="font-serif italic text-sm text-nous-text">{cap.title}</h4>
                          <p className="text-[11px] text-nous-subtle line-clamp-2">{cap.theme}</p>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Tab 4: Notes (Observation Journal) */}
              {activeDossierTab === 'notes' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {OBSERVATION_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setObsCategory(cat)}
                          className={`px-3 py-1 rounded-full text-xs transition-colors cursor-pointer border ${
                            obsCategory === cat
                              ? 'bg-nous-text text-nous-base border-transparent font-medium'
                              : 'bg-nous-surface border-nous-border text-nous-subtle hover:text-nous-text'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <form onSubmit={handleAddObservation} className="space-y-2">
                      <textarea
                        rows={2}
                        value={obsNote}
                        onChange={(e) => setObsNote(e.target.value)}
                        placeholder={`Add ${obsCategory.toLowerCase()} observation...`}
                        className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none focus:ring-1 focus:ring-nous-text"
                      />
                      <div className="flex justify-between items-center">
                        <input
                          type="text"
                          value={obsOccasion}
                          onChange={(e) => setObsOccasion(e.target.value)}
                          placeholder="Context / occasion (optional)"
                          className="px-2.5 py-1 rounded-lg bg-nous-base border border-nous-border text-xs text-nous-text w-48"
                        />
                        <button
                          type="submit"
                          disabled={!obsNote.trim()}
                          className="px-4 py-1.5 rounded-full bg-nous-text text-nous-base hover:opacity-90 text-xs font-medium disabled:opacity-40 cursor-pointer"
                        >
                          Save Note
                        </button>
                      </div>
                    </form>
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {(activeDossierItem.observations || []).map((o) => (
                      <div key={o.id} className="p-3 rounded-xl bg-nous-base/40 border border-nous-border/70 text-xs space-y-1">
                        <div className="flex items-center justify-between font-mono text-[9.5px] text-nous-subtle">
                          <span className="text-[#109E6C] font-semibold">[{o.category}]</span>
                          <span>{new Date(o.createdAt).toLocaleDateString()}</span>
                        </div>
                        <p className="text-nous-text">{o.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 5: Sources */}
              {activeDossierTab === 'sources' && (
                <div className="space-y-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-nous-base/50 border border-nous-border space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-nous-subtle uppercase text-[10.5px]">Sourcing &amp; Receipt</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                        activeDossierItem.sourcingHistory?.receiptVerified
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {activeDossierItem.sourcingHistory?.receiptVerified ? 'Receipt Verified' : 'Unverified Receipt'}
                      </span>
                    </div>

                    <p className="text-nous-text">
                      Channel: {activeDossierItem.sourcingHistory?.sourceChannel || activeDossierItem.provenance || 'Direct Atelier Acquisition'}
                    </p>

                    {activeDossierItem.status === 'considering' && (
                      <div className="pt-2 border-t border-nous-border/60 flex items-center justify-between">
                        <span className="text-nous-subtle text-[11px]">Currently in Thimble queue</span>
                        <button
                          type="button"
                          onClick={() => handleTransitionToAcquired(activeDossierItem.id, true)}
                          className="px-4 py-1.5 rounded-full bg-nous-text text-nous-base hover:opacity-90 text-xs font-medium cursor-pointer"
                        >
                          Mark Acquired &amp; Verify →
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 6: Object Lineage (Reverse Links from Zines) */}
              {activeDossierTab === 'lineage' && (
                <div
                  data-testid="wardrobe-object-lineage-panel"
                  className="space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                      Object Lineage · Editions Referencing {buildWardrobeAlias(activeDossierItem)}
                    </span>
                    <span className="font-mono text-[10px] tabular-nums text-[#0D7A53] dark:text-emerald-400">
                      {activeObjectLineage.length} appearance{activeObjectLineage.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {activeObjectLineage.length === 0 ? (
                    <div className="p-5 rounded-2xl border border-dashed border-nous-border bg-nous-base/40 text-center space-y-2">
                      <p className="font-serif italic text-sm text-nous-subtle">
                        This specimen has not been referenced in a saved Zine yet. Address it in Studio as{' '}
                        <span className="font-mono text-xs text-[#0D7A53] dark:text-emerald-400">
                          {buildWardrobeAlias(activeDossierItem)}
                        </span>{' '}
                        or send it directly from Wardrobe.
                      </p>
                      {onSendToStudio && (
                        <button
                          type="button"
                          onClick={() => onSendToStudio([activeDossierItem])}
                          className="px-3.5 py-1.5 rounded-lg bg-[#0D7A53] text-white font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                        >
                          Reference in Studio →
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-nous-border/70 border border-nous-border rounded-2xl bg-nous-base/40">
                      {activeObjectLineage.map((app) => (
                        <div key={`${app.zineId}_${app.catalogueCode}`} className="p-3.5 space-y-1">
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                            <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold tabular-nums">
                              {app.catalogueCode} · {getIntentMeta(app.intent).label} ({app.fidelity})
                            </span>
                            <span className="text-nous-subtle tabular-nums">
                              {new Date(app.timestamp).toLocaleDateString()}
                            </span>
                          </div>
                          <div className="font-serif italic text-base text-nous-text">
                            {app.zineTitle}
                          </div>
                          <div className="font-mono text-[10px] text-nous-subtle">
                            {app.instrumentsInfluenced
                              .map((inst) => INSTRUMENT_LABELS[inst])
                              .join(' · ')}
                            {app.derivedFromEditTitle ? ` · via Edit "${app.derivedFromEditTitle}"` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Interactive 4-Pillar Capabilities Strip (Richer Uploads, Garment Intel, Look Composer, Wear & Value) */}
      <div className="space-y-3 pt-2">
        <h3 className="font-serif italic text-base sm:text-lg text-nous-text">
          Wardrobe Provenance &amp; Styling Modules
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => {
              setPendingUploadRole('front');
              dossierFileInputRef.current?.click();
            }}
            className="text-left p-3.5 rounded-2xl bg-nous-surface border border-nous-border hover:border-[#109E6C] transition-colors space-y-1 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[#109E6C]">
              <div className="flex items-center gap-2">
                <Upload size={14} />
                <span className="font-serif italic text-sm font-medium text-nous-text">Richer Uploads</span>
              </div>
              <span className="font-mono text-[9px] uppercase">6 Slots →</span>
            </div>
            <p className="text-[11px] text-nous-subtle leading-relaxed">
              Front / back / detail / material / label / on-body slots for complete photographic provenance.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveDossierTab('details');
              setIsEditingIntel(true);
            }}
            className="text-left p-3.5 rounded-2xl bg-nous-surface border border-nous-border hover:border-[#109E6C] transition-colors space-y-1 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[#109E6C]">
              <div className="flex items-center gap-2">
                <Layers size={14} />
                <span className="font-serif italic text-sm font-medium text-nous-text">Garment Intel</span>
              </div>
              <span className="font-mono text-[9px] uppercase">Edit Intel →</span>
            </div>
            <p className="text-[11px] text-nous-subtle leading-relaxed">
              Fiber, weight, season, care, cost, affiliate, and maker provenance notes.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setShowLookComposer(true)}
            className="text-left p-3.5 rounded-2xl bg-nous-surface border border-nous-border hover:border-[#109E6C] transition-colors space-y-1 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[#109E6C]">
              <div className="flex items-center gap-2">
                <ShoppingBag size={14} />
                <span className="font-serif italic text-sm font-medium text-nous-text">Look Composer</span>
              </div>
              <span className="font-mono text-[9px] uppercase">Compose →</span>
            </div>
            <p className="text-[11px] text-nous-subtle leading-relaxed">
              Build outfits, save looks, and send structured specimens into zines or Tailor.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveDossierTab('wear_log')}
            className="text-left p-3.5 rounded-2xl bg-nous-surface border border-nous-border hover:border-[#109E6C] transition-colors space-y-1 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[#109E6C]">
              <div className="flex items-center gap-2">
                <Sparkles size={14} />
                <span className="font-serif italic text-sm font-medium text-nous-text">Wear &amp; Value</span>
              </div>
              <span className="font-mono text-[9px] uppercase">Inspect →</span>
            </div>
            <p className="text-[11px] text-nous-subtle leading-relaxed">
              Wear count, cost per wear, condition, and longevity insights over time.
            </p>
          </button>
        </div>
      </div>

      {/* Curatorial Omni Defaults (5) Manager Modal */}
      {showDefaultsDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            data-testid="wardrobe-omni-defaults-modal"
            className="w-full max-w-4xl max-h-[90vh] bg-nous-surface border border-nous-border rounded-3xl p-6 overflow-y-auto space-y-5 shadow-2xl"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-nous-border pb-4">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#109E6C] font-semibold">
                  OMNI DEFAULTS · CURATORIAL COLLECTION ({activeOmniDefaultCount}/5 ACTIVE)
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text mt-0.5">
                  Mimi Curatorial Omni Defaults
                </h3>
                <p className="text-xs text-nous-subtle mt-1 max-w-xl">
                  These five Thimble sourcing specimens seed a fresh Wardrobe. Every default is individually deletable and stays removed unless you choose to restore it.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {activeOmniDefaultCount > 0 && (
                  <button
                    type="button"
                    onClick={handleRemoveAllOmniDefaults}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-red-400/50 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={12} />
                    <span>Remove All Defaults</span>
                  </button>
                )}
                {activeOmniDefaultCount < 5 && (
                  <button
                    type="button"
                    onClick={handleRestoreAllOmniDefaults}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    <span>Restore All 5</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowDefaultsDrawer(false)}
                  aria-label="Close Omni Defaults"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center text-nous-subtle hover:text-nous-text rounded-xl cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {omniDefaultCatalog.map((seed) => {
                const isInWardrobe = items.some((i) => i.id === seed.id);
                const seedPhoto = (seed.imageUrl || seed.images?.[0]?.url || '').trim();
                return (
                  <div
                    key={seed.id}
                    className="rounded-2xl border border-nous-border bg-nous-base/40 overflow-hidden flex flex-col justify-between"
                  >
                    <div className="aspect-[3/4] bg-nous-base relative overflow-hidden">
                      {seedPhoto ? (
                        <img
                          src={seedPhoto}
                          alt={`${seed.brandOrMaker} ${seed.title}`}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-b from-stone-100 to-stone-200/70 dark:from-zinc-900 dark:to-zinc-950">
                          <ImageIcon size={20} className="text-nous-subtle/60 mb-2" />
                          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-text font-semibold">
                            {seed.brandOrMaker}
                          </span>
                          <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-nous-subtle mt-1">
                            PHOTOGRAPH PENDING
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="p-3.5 space-y-2.5">
                      <div>
                        <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                          {seed.brandOrMaker} · {seed.category} · Thimble
                        </p>
                        <h4 className="font-serif italic text-base text-nous-text mt-0.5">
                          {seed.title}
                        </h4>
                        <p className="font-mono text-[10px] text-nous-subtle mt-0.5">
                          {seed.starTag} · {seed.color}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleOmniDefault(seed)}
                        className={`w-full min-h-[38px] px-3 py-1.5 rounded-xl font-mono text-[10px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          isInWardrobe
                            ? 'border border-red-400/50 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40'
                            : 'bg-nous-text text-nous-base hover:opacity-90'
                        }`}
                      >
                        {isInWardrobe ? (
                          <>
                            <Trash2 size={12} />
                            <span>Remove from Wardrobe</span>
                          </>
                        ) : (
                          <>
                            <Plus size={12} />
                            <span>Add to Wardrobe</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Stage to Proscenium Confirmation Modal */}
      {prosceniumModalItems && prosceniumModalItems.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            data-testid="wardrobe-proscenium-modal"
            className="w-full max-w-lg bg-nous-surface border border-nous-border rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#109E6C] font-semibold">
                  WARDROBE TO PROSCENIUM · PUBLIC CIRCULATION
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text mt-0.5">
                  Stage Selection to The Proscenium
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setProsceniumModalItems(null)}
                aria-label="Close Proscenium staging modal"
                className="p-1.5 text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmStageToProscenium} className="space-y-4 text-xs">
              <div className="space-y-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                  {prosceniumModalItems.length} SPECIMEN{prosceniumModalItems.length === 1 ? '' : 'S'} TO STAGE
                </span>
                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-2.5 rounded-2xl bg-nous-base border border-nous-border">
                  {prosceniumModalItems.map((item) => {
                    const norm = normalizeOwnershipStatus(item.status);
                    return (
                      <div
                        key={item.id}
                        className="px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border/80 font-mono text-[10px] text-nous-text"
                      >
                        <span className="font-semibold">{item.brandOrMaker}</span> — {item.title}{' '}
                        <span className="text-nous-subtle">
                          ({norm === 'considering' ? 'Thimble' : 'Owned'})
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block mb-1">
                  Exhibition Title
                </label>
                <input
                  type="text"
                  required
                  value={prosceniumTitle}
                  onChange={(e) => setProsceniumTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                />
              </div>

              <div>
                <label className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block mb-1">
                  Curatorial Note &amp; Ownership Disclosure
                </label>
                <textarea
                  rows={3}
                  value={prosceniumNote}
                  onChange={(e) => setProsceniumNote(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                />
              </div>

              <p className="font-mono text-[10px] text-nous-subtle leading-relaxed">
                Staging authorizes these specimens for Proscenium circulation and preserves honest Thimble vs. Owned status disclosures on each plate.
              </p>

              <div className="pt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProsceniumModalItems(null)}
                  className="min-h-[40px] px-4 py-1.5 rounded-full border border-nous-border text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isStagingProscenium || !prosceniumTitle.trim()}
                  className="min-h-[40px] px-5 py-1.5 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-medium flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Globe size={13} />
                  <span>{isStagingProscenium ? 'Staging…' : 'Stage to Proscenium'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quiet Proscenium Staged Toast */}
      {prosceniumToast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 max-w-sm rounded-2xl border border-nous-border bg-nous-surface shadow-xl px-4 py-3 flex items-center gap-3 text-xs"
        >
          <span className="text-nous-text flex-1">{prosceniumToast.message}</span>
          {onOpenProscenium && (
            <button
              type="button"
              onClick={() => {
                setProsceniumToast(null);
                onOpenProscenium('circulation');
              }}
              className="font-mono text-[10px] uppercase tracking-wider text-[#109E6C] hover:underline whitespace-nowrap cursor-pointer"
            >
              View on Proscenium →
            </button>
          )}
          <button
            type="button"
            onClick={() => setProsceniumToast(null)}
            aria-label="Dismiss notification"
            className="text-nous-subtle hover:text-nous-text cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Log Wear Modal */}
      {isLogWearModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-nous-surface border border-nous-border rounded-3xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <h3 className="font-serif italic text-xl text-nous-text">+ Log Garment Wear</h3>
              <button
                type="button"
                onClick={() => setIsLogWearModalOpen(false)}
                className="p-1.5 text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleLogWearSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-mono text-nous-subtle block mb-1">Occasion / Setting</label>
                <input
                  type="text"
                  required
                  value={logWearOccasion}
                  onChange={(e) => setLogWearOccasion(e.target.value)}
                  placeholder="e.g. Studio editorial layout, Gallery opening"
                  className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                />
              </div>

              <div>
                <label className="font-mono text-nous-subtle block mb-1">Duration (Hours)</label>
                <input
                  type="number"
                  value={logWearDuration}
                  onChange={(e) => setLogWearDuration(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                />
              </div>

              <div>
                <label className="font-mono text-nous-subtle block mb-1">Notes / Observations</label>
                <textarea
                  rows={2}
                  value={logWearNotes}
                  onChange={(e) => setLogWearNotes(e.target.value)}
                  placeholder="Comfort, drape, weather resistance..."
                  className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsLogWearModalOpen(false)}
                  className="px-4 py-1.5 rounded-full border border-nous-border text-nous-subtle cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-1.5 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-medium cursor-pointer"
                >
                  Save Wear Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Garment Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-nous-surface border border-nous-border rounded-3xl shadow-2xl p-6 text-nous-text overflow-y-auto max-h-[92vh]">
            <div className="flex items-center justify-between pb-3 border-b border-nous-border mb-4">
              <div>
                <span className="text-xs font-mono uppercase tracking-wider text-[#109E6C] font-semibold">
                  NEW ARCHIVAL SPECIMEN
                </span>
                <h3 className="font-serif italic text-2xl">Add Garment</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 text-nous-subtle hover:text-nous-text rounded-md cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddNewItem} className="space-y-4 text-xs">
              {/* Quick Import from Product, Affiliate, or Collection Link */}
              <div className="p-3.5 rounded-2xl bg-nous-base/65 border border-nous-border space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-[0.12em] text-nous-subtle">
                    Import from Link or Collection
                  </span>
                  <span className="font-mono text-[10px] text-nous-subtle">
                    Product · Affiliate · Lookbook
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="url"
                    data-testid="wardrobe-add-link-input"
                    value={addLinkInput}
                    disabled={isFetchingAddLink}
                    onChange={(e) => {
                      setAddLinkInput(e.target.value);
                      if (addLinkError) setAddLinkError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleFetchAddGarmentLink();
                      }
                    }}
                    placeholder="Paste product, affiliate, or collection URL (https://…)"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                  <button
                    type="button"
                    data-testid="wardrobe-add-link-fetch-btn"
                    disabled={!addLinkInput.trim() || isFetchingAddLink}
                    onClick={() => void handleFetchAddGarmentLink()}
                    className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] font-sans text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40 transition-colors"
                  >
                    {isFetchingAddLink ? (
                      <Loader2 size={12} className="animate-spin text-[#109E6C]" />
                    ) : (
                      <Globe size={12} />
                    )}
                    <span>{isFetchingAddLink ? 'Fetching…' : 'Fetch Link'}</span>
                  </button>
                </div>
                {addLinkFeedback && (
                  <p role="status" className="text-[11px] text-[#0D7A53] dark:text-emerald-400">
                    {addLinkFeedback}
                  </p>
                )}
                {addLinkError && (
                  <p role="alert" className="text-[11px] text-rose-700 dark:text-rose-300">
                    {addLinkError}
                  </p>
                )}
                {addLinkCollectionOffer && addLinkCollectionOffer.items.length > 1 && (
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-nous-border/70">
                    <span className="text-[11px] text-nous-text">
                      {addLinkCollectionOffer.items.length} garments found in this collection.
                    </span>
                    <button
                      type="button"
                      data-testid="wardrobe-add-transfer-collection-btn"
                      onClick={() => {
                        setPendingBatchSeed(addLinkCollectionOffer);
                        setAddLinkCollectionOffer(null);
                        setIsAddModalOpen(false);
                        setIsBatchImportOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Layers size={12} />
                      <span>Import All {addLinkCollectionOffer.items.length} in Batch Import</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Title & StarTag */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    PIECE TITLE *
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Ruffle Archive Blouse"
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-sm text-nous-text focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-mono uppercase text-[#109E6C] font-semibold block mb-1">
                    *NAME-TAG
                  </label>
                  <input
                    type="text"
                    value={newStarTag}
                    onChange={(e) => setNewStarTag(e.target.value)}
                    placeholder={formatStarTag(newTitle.trim() || 'piece')}
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-[#109E6C]/40 font-mono text-xs text-[#109E6C] focus:outline-none"
                  />
                </div>
              </div>

              {/* Category & Status */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    CATEGORY
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as WardrobeCategory)}
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    OWNERSHIP STATUS
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as WardrobeOwnershipStatus)}
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  >
                    <option value="owned">Owned (Edit)</option>
                    <option value="considering">Considering (Thimble)</option>
                    <option value="borrowed">Borrowed</option>
                    <option value="loaned">Loaned</option>
                    <option value="gifted">Gifted</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              {/* Brand & Price & Initial Wears */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    BRAND / MAKER
                  </label>
                  <input
                    type="text"
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    placeholder="e.g. Atelier Scarpa"
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    PRICE (USD)
                  </label>
                  <input
                    type="number"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="e.g. 380"
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    INITIAL WEARS
                  </label>
                  <input
                    type="number"
                    value={newInitialWearCount}
                    onChange={(e) => setNewInitialWearCount(e.target.value)}
                    placeholder="0"
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  />
                </div>
              </div>

              {/* Fiber, Weight & Silhouette */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    FIBER / COMPOSITION
                  </label>
                  <input
                    type="text"
                    value={newFiber}
                    onChange={(e) => setNewFiber(e.target.value)}
                    placeholder="e.g. 100% silk habotai"
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    WEIGHT (GSM / OZ)
                  </label>
                  <input
                    type="text"
                    value={newWeight}
                    onChange={(e) => setNewWeight(e.target.value)}
                    placeholder="e.g. 380 GSM / 14oz"
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    SILHOUETTE / FIT
                  </label>
                  <input
                    type="text"
                    value={newSilhouette}
                    onChange={(e) => setNewSilhouette(e.target.value)}
                    placeholder="e.g. Sculptural column"
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  />
                </div>
              </div>

              {/* Color, Care, Season */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    COLOR
                  </label>
                  <input
                    type="text"
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                    placeholder="e.g. Alabaster"
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    CARE
                  </label>
                  <input
                    type="text"
                    value={newCare}
                    onChange={(e) => setNewCare(e.target.value)}
                    placeholder="e.g. Dry clean"
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    SEASON
                  </label>
                  <input
                    type="text"
                    value={newSeason}
                    onChange={(e) => setNewSeason(e.target.value)}
                    placeholder="e.g. SS 26"
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  />
                </div>
              </div>

              {/* Affiliate Link & Maker Provenance Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    AFFILIATE / SOURCE URL
                  </label>
                  <input
                    type="url"
                    value={newAffiliateUrl}
                    onChange={(e) => setNewAffiliateUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-mono uppercase text-nous-subtle block mb-1">
                    MAKER PROVENANCE NOTES
                  </label>
                  <input
                    type="text"
                    value={newMakerProvenanceNotes}
                    onChange={(e) => setNewMakerProvenanceNotes(e.target.value)}
                    placeholder="e.g. Okayama shuttle loom batch #14"
                    className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text focus:outline-none"
                  />
                </div>
              </div>

              {/* Photo Upload Area */}
              <div className="p-3.5 rounded-2xl bg-nous-base/60 border border-nous-border space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono uppercase text-nous-subtle">
                    GARMENT PHOTOGRAPH (FRONT SLOT)
                  </span>
                  <input
                    ref={addPieceFileInputRef}
                    type="file"
                    accept="image/*,.heic,.heif"
                    onChange={handleModalAssetUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => addPieceFileInputRef.current?.click()}
                    className="px-3 py-1 rounded-full bg-nous-text text-nous-base hover:opacity-90 text-[10px] font-mono uppercase flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload size={11} />
                    <span>{newAssetName ? 'Replace Photo' : 'Upload Photo'}</span>
                  </button>
                </div>

                {newAssetDataUrl || sanitizeExternalHttpUrl(newImageUrl) ? (
                  <div className="flex items-center gap-3 p-2 rounded-xl bg-nous-surface border border-nous-border">
                    <img
                      src={newAssetDataUrl || sanitizeExternalHttpUrl(newImageUrl)}
                      alt="Preview"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-nous-text truncate">
                        {newAssetName || 'Imported from external link'}
                      </p>
                      <p className="text-[10px] text-[#109E6C] font-mono">
                        Bound as primary front specimen
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNewAssetDataUrl('');
                        setNewAssetName('');
                        setNewImageUrl('');
                      }}
                      className="text-[11px] text-nous-subtle hover:text-nous-text cursor-pointer px-2"
                    >
                      Clear
                    </button>
                  </div>
                ) : (
                  <div className="text-[11px] text-nous-subtle italic">
                    Additional slots (Back, Detail, Material, Label, On-Body) can be uploaded in the Garment Dossier after creation.
                  </div>
                )}
              </div>

              {/* Checkboxes: Receipt Verified & Demo Flag */}
              <div className="flex items-center justify-between gap-4 p-3 rounded-xl bg-nous-base/40 border border-nous-border">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newReceiptVerified}
                    onChange={(e) => setNewReceiptVerified(e.target.checked)}
                    className="rounded text-black focus:ring-0"
                  />
                  <span className="text-nous-text">Receipt verified &amp; documented</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsDemo}
                    onChange={(e) => setNewIsDemo(e.target.checked)}
                    className="rounded text-black focus:ring-0"
                  />
                  <span className="text-amber-800 dark:text-amber-300">Mark as demo specimen</span>
                </label>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-full border border-nous-border text-nous-subtle cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-medium cursor-pointer shadow-xs"
                >
                  Save Garment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <WardrobeBatchImportModal
        isOpen={isBatchImportOpen}
        onClose={() => setIsBatchImportOpen(false)}
        existingItemCount={items.length}
        ownerUid={uid}
        initialSeed={pendingBatchSeed}
        onConsumeInitialSeed={() => setPendingBatchSeed(null)}
        onCommitBatch={handleCommitBatchImport}
      />

      {cabinetFeedback && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[90] max-w-sm rounded-md border border-[#1C1917] bg-[#FBF9F5] px-4 py-2.5 font-mono text-[11px] text-[#1C1917] shadow-lg"
        >
          {cabinetFeedback}
        </div>
      )}

      <SemanticMarkerMintModal
        isOpen={Boolean(mintModalSpecimen)}
        ownerId={uid}
        specimen={mintModalSpecimen}
        onClose={() => setMintModalSpecimen(null)}
        onMintComplete={({ specimen, mintedMarkers, insertInStudio }) => {
          saveLocalSpecimen(uid, specimen);
          setShelvedSpecimenIds((prev) => new Set([...prev, specimen.id]));
          for (const marker of mintedMarkers) {
            saveLocalAnchor(uid, marker);
          }
          const tagsStr = mintedMarkers.map((m) => m.starTag).filter(Boolean).join(', ');
          setCabinetFeedback(
            `Minted ${mintedMarkers.length} Semantic Marker${mintedMarkers.length === 1 ? '' : 's'} (${tagsStr}) into Chamber 07.`
          );
          window.setTimeout(() => setCabinetFeedback(null), 4500);

          if (insertInStudio && mintedMarkers[0]?.starTag) {
            try {
              localStorage.setItem('mimi_pending_star_tag', mintedMarkers[0].starTag);
              window.dispatchEvent(
                new CustomEvent('mimi:insert-star-tag', {
                  detail: { starTag: mintedMarkers[0].starTag, openInspector: true },
                })
              );
              window.dispatchEvent(
                new CustomEvent('mimi:navigate-chamber', { detail: { chamber: 'studio' } })
              );
            } catch {}
          }
        }}
      />
    </ChamberInterior>
  );
};


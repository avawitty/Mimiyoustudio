import { ChamberInterior } from './ChamberInterior';
import { bridgeWardrobeToEdit } from '../services/collectionPersistence';
import { useUser } from '../contexts/UserContext';
import { useRecordCollection } from '../hooks/useRecordCollection';
import { useRecordDraft } from '../hooks/useRecordDraft';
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
} from 'lucide-react';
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
  synthesizeAuditableClaimStatement,
  transitionSourcingToAcquired,
  appendGarmentObservation,
  logGarmentWearEvent,
  formatObservationForMimi,
  buildDefaultWardrobeItems,
  buildDefaultWardrobeCapsules,
} from '../utils/wardrobeIntelligence';
import { formatStarTag, computeCryptographicLedger } from '../utils/starTagLedger';
import { describeWardrobeObjectDimensions } from '../utils/interiorContinuity';
import {
  OMNI_WARDROBE_DEFAULTS,
  getCategoryPlaceholder,
  isWardrobeDefaultUrl,
} from '../utils/wardrobeDefaults';
import { getLocalZines } from '../services/localArchive';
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
}

export const WardrobeChamber: React.FC<WardrobeChamberProps> = ({
  onSendToTheEdit,
  onSendToStudio,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const itemPersistence = useRecordCollection<WardrobeItem>(uid, 'wardrobe', buildDefaultWardrobeItems);
  const capsulePersistence = useRecordCollection<WardrobeCapsule>(uid, 'capsules', buildDefaultWardrobeCapsules);
  const { items, setItems } = itemPersistence;
  const { items: capsules, setItems: setCapsules } = capsulePersistence;

  // Filter & Navigation State
  const [primaryFilter, setPrimaryFilter] = useState<PrimaryFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState<'All' | WardrobeCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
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
  const [isLogWearModalOpen, setIsLogWearModalOpen] = useState(false);
  const [logWearOccasion, setLogWearOccasion] = useState('');
  const [logWearDuration, setLogWearDuration] = useState('4');
  const [logWearNotes, setLogWearNotes] = useState('');

  // Garment Dossier Observation Ledger Input State
  const [obsCategory, setObsCategory] = useState<ObservationCategory>('Material');
  const [obsNote, setObsNote] = useState<string>('');
  const [obsOccasion, setObsOccasion] = useState<string>('');
  const [copiedObsId, setCopiedObsId] = useState<string | null>(null);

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
  const [newAffiliateUrl, setNewAffiliateUrl] = useState('');
  const [newReceiptVerified, setNewReceiptVerified] = useState(false);
  const [newIsDemo, setNewIsDemo] = useState(false);
  const [newInitialObsCat, setNewInitialObsCat] = useState<ObservationCategory>('Material');
  const [newInitialObsNote, setNewInitialObsNote] = useState('');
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

  // Remove items whose images cannot be displayed
  const displayableItems = items.filter((item) => {
    const primarySrc = (item.assetDataUrl || item.imageUrl || '').trim();
    if (!primarySrc) return false;
    if (brokenImageIds.has(item.id)) return false;
    return true;
  });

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

  const handleModalAssetUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setNewAssetDataUrl(dataUrl);
      setNewAssetName(file.name);
      setNewAssetMimeType(file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDossierAssetUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    role: GarmentImageRole = pendingUploadRole
  ) => {
    const file = e.target.files?.[0];
    if (!file || !activeDossierItem) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const slotLabel = PROVENANCE_SLOTS.find((s) => s.role === role)?.label || role;
      const newDossierImage: GarmentImageDossierItem = {
        id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role,
        url: dataUrl,
        label: `${slotLabel} · ${file.name}`,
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

          return hydrateWardrobeItemLedger(
            {
              ...item,
              images: updatedImages,
              assetDataUrl: role === 'front' || role === 'main' ? dataUrl : item.assetDataUrl,
              imageUrl: role === 'front' || role === 'main' ? dataUrl : item.imageUrl,
              placeholderStatus: 'user_evidence',
              updatedAt: new Date().toISOString(),
            },
            idx
          );
        })
      );
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddNewItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const index = items.length;
    const specimenCode = `WARDROBE / SPECIMEN ${String(index + 1).padStart(3, '0')}`;
    const starTag = formatStarTag(newStarTag.trim() || newTitle.trim());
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
      assetDataUrl: newAssetDataUrl || undefined,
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
      affiliateUrl: newAffiliateUrl.trim() || undefined,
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
    setNewAffiliateUrl('');
    setNewReceiptVerified(false);
    setNewIsDemo(false);
    setNewInitialObsNote('');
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

    const matchesSearch =
      !searchQuery ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.brandOrMaker.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.materials.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.fiber || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.silhouette || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.starTag || '').toLowerCase().includes(searchQuery.toLowerCase());

    return matchesPrimary && matchesCategory && matchesSearch;
  });

  const selectedItems = displayableItems.filter((item) => selectedItemIds.includes(item.id));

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

  // Active dossier images list
  const activeImages: GarmentImageDossierItem[] = activeDossierItem?.images && activeDossierItem.images.length > 0
    ? activeDossierItem.images
    : activeDossierItem
    ? [
        {
          id: `${activeDossierItem.id}_front`,
          role: 'front',
          url: activeDossierItem.assetDataUrl || activeDossierItem.imageUrl,
          label: 'Front Specimen',
          isPrimary: true,
        },
      ]
    : [];

  const currentDisplayImage =
    activeImages[activeDossierImageIndex]?.url ||
    activeDossierItem?.assetDataUrl ||
    activeDossierItem?.imageUrl ||
    OMNI_WARDROBE_DEFAULTS.garment_placeholder.svgDataUri;

  const activeCpw = activeDossierItem
    ? computeEconomicCostPerWear(
        activeDossierItem.purchasePrice,
        activeDossierItem.wearCount,
        activeDossierItem.status
      )
    : null;

  return (
    <ChamberInterior chamber="wardrobe" className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div aria-label="Wardrobe saving">
        {itemPersistence.canImport && <button type="button" onClick={itemPersistence.importExisting}>Import this browser’s existing garments into this account</button>}
        {capsulePersistence.canImport && <button type="button" onClick={capsulePersistence.importExisting}>Import this browser’s saved looks into this account</button>}
        {(storageFailureNotice || lookPersistence.error) && <p role="alert">{storageFailureNotice || lookPersistence.error}</p>}
        {storageFailureNotice && <button type="button" onClick={() => Promise.all([itemPersistence.flush(), capsulePersistence.flush()]).catch(() => {})}>Retry saving</button>}
        {(!itemPersistence.ready || !capsulePersistence.ready || !lookPersistence.ready) && <p role="status">Restoring your Wardrobe…</p>}
      </div>
      <fieldset className="contents" disabled={!itemPersistence.ready || !capsulePersistence.ready || !lookPersistence.ready}>
      {/* Top Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 pb-2 border-b border-nous-border/70">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#109E6C] mb-1">
            <span>CHAMBER 11 · CABINET · THE WARDROBE</span>
            <span aria-hidden="true">·</span>
            <span>MATERIAL ACCESSION &amp; OBSERVATION</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl text-nous-text font-normal tracking-tight">
            Wardrobe.
          </h1>
          <p className="font-serif italic text-sm sm:text-base text-nous-subtle mt-0.5">
            A living cabinet of garments, materials, provenance, and capsules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            aria-pressed={showLookComposer}
            onClick={() => setShowLookComposer(!showLookComposer)}
            className={`min-h-[44px] px-4 py-2 rounded-full border font-mono text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors ${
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
            className="min-h-[44px] px-4 py-2 rounded-full border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-mono text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
            title="View the 9 Omni Loop Visual Defaults library"
          >
            <Sparkles size={13} className="text-[#109E6C]" />
            <span>Omni Defaults (9)</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="min-h-[44px] px-5 py-2 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-medium text-xs flex items-center gap-2 cursor-pointer shadow-xs transition-opacity"
          >
            <Plus size={15} />
            <span>Add Garment</span>
          </button>
        </div>
      </div>

      {/* "Found a Mall in Your Closet" — Significant Artifacts & Corporate Archive Prompt Banner */}
      <div className="rounded-3xl border-2 border-dashed border-[#109E6C]/40 bg-gradient-to-r from-[#E6F7F0]/60 via-nous-surface to-[#FAF8F5] p-6 sm:p-7 relative overflow-hidden shadow-xs space-y-4">
        <div className="absolute top-0 right-0 transform translate-x-4 -translate-y-4 w-32 h-32 bg-[#109E6C]/10 rounded-full blur-2xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] font-bold">
              ✦ CLOSET ARCHIVE // FOUND A MALL IN YOUR CLOSET
            </div>
            <h2 className="font-serif italic text-2xl text-nous-text font-bold">
              Artifacts of Personal Significance &amp; Corporate Relics
            </h2>
            <p className="font-sans text-xs text-nous-subtle max-w-2xl leading-relaxed">
              Unearth forgotten retail artifacts, vintage receipts, uniforms, and items carrying the emotional weight of an entire department store. Share items of deep personal significance or curate your corporate archive.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsAddModalOpen(true);
                setTimeout(() => {
                  const titleInput = document.getElementById('new-garment-title-input') as HTMLInputElement;
                  if (titleInput) {
                    titleInput.value = 'Found a Mall in My Closet: Significant Relic';
                  }
                }, 100);
              }}
              className="px-5 py-3 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-bold uppercase tracking-[0.2em] flex items-center gap-2 cursor-pointer shadow-sm transition-colors"
            >
              <Sparkles size={13} />
              <span>Catalog Significant Artifact</span>
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 pt-2">
          {[
            { prompt: 'What object from your past holds the weight of an entire department store or memory?', tag: 'Personal Memory' },
            { prompt: 'Catalog a corporate artifact, uniform, or historical relic of significance.', tag: 'Corporate Relic' },
            { prompt: 'Unearth a forgotten retail tag, receipt, or apparel piece with an untold story.', tag: 'Retail Archaeology' },
          ].map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setIsAddModalOpen(true);
                setTimeout(() => {
                  const titleInput = document.getElementById('new-garment-title-input') as HTMLInputElement;
                  const descInput = document.getElementById('new-garment-desc-textarea') as HTMLTextAreaElement;
                  if (titleInput) titleInput.value = item.prompt;
                  if (descInput) descInput.value = `Cataloged via Closet Mall Archive — Theme: ${item.tag}`;
                }, 100);
              }}
              className="p-3.5 rounded-2xl bg-white/70 dark:bg-zinc-900/70 border border-nous-border hover:border-[#109E6C] text-left cursor-pointer transition-all shadow-2xs group"
            >
              <span className="font-mono text-[9px] uppercase text-[#0D7A53] font-bold block mb-1">
                {item.tag}
              </span>
              <p className="font-serif italic text-xs text-nous-text group-hover:text-[#0D7A53] transition-colors line-clamp-2">
                &ldquo;{item.prompt}&rdquo;
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Look Composer Drawer */}
      {(showLookComposer || primaryFilter === 'looks') && (
        <div className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#109E6C]">
                LOOK COMPOSER // OUTFIT ARCHITECTURE
              </div>
              <h2 className="font-serif italic text-xl sm:text-2xl text-nous-text">
                Build Outfits, Save Looks &amp; Dispatch Structured Specimens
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
                  Save Look to Archive
                </button>
                {lookItemIds.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        handleSendPiecesToStudio(
                          displayableItems.filter((i) => lookItemIds.includes(i.id))
                        )
                      }
                      className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-text font-mono text-[10px] uppercase tracking-wider hover:border-nous-text cursor-pointer"
                    >
                      Send to Zine Studio →
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleSendPiecesToTheEdit(
                          displayableItems.filter((i) => lookItemIds.includes(i.id))
                        )
                      }
                      className="px-3.5 py-2 rounded-xl border border-[#109E6C]/40 bg-[#109E6C]/10 text-[#109E6C] font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                    >
                      Send to Tailor →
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

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-nous-border/60">
                        <button
                          type="button"
                          onClick={() => handleSendPiecesToStudio(lookGarments)}
                          className="text-[10px] font-mono uppercase tracking-wider text-nous-text hover:underline cursor-pointer"
                        >
                          → Zine Studio
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSendPiecesToTheEdit(lookGarments)}
                          className="text-[10px] font-mono uppercase tracking-wider text-[#109E6C] hover:underline cursor-pointer"
                        >
                          → Tailor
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

      {/* Primary Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-none text-xs">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'edit', label: 'Owned (Edit)' },
              { id: 'thimble', label: 'To Acquire (Thimble)' },
              { id: 'looks', label: 'Looks' },
              { id: 'materials', label: 'Materials' },
              { id: 'archive', label: 'Archive' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPrimaryFilter(tab.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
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
            className="px-3 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-nous-text text-xs focus:outline-none"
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
              placeholder="Search archive..."
              className="pl-8 pr-3 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text placeholder-nous-subtle w-36 sm:w-48 focus:outline-none focus:ring-1 focus:ring-nous-text"
            />
          </div>
        </div>
      </div>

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

      {/* Garment Cards Row / Grid */}
      {filteredItems.length === 0 ? (
        <div className="p-10 rounded-3xl border border-dashed border-nous-border bg-nous-surface text-center flex flex-col items-center justify-center space-y-4">
          <img
            src={OMNI_WARDROBE_DEFAULTS.mimi_signature.svgDataUri}
            alt="Mimi Archival Governess"
            className="w-24 h-32 object-contain opacity-90 rounded-xl"
          />
          <div className="max-w-md space-y-1">
            <h3 className="font-serif italic text-lg text-nous-text">
              No garments found in this partition
            </h3>
            <p className="text-xs text-nous-subtle">
              Mimi the Archival Governess notes that this partition has no catalogued specimens yet. Add a new piece or toggle the filter.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="px-5 py-2 rounded-full bg-nous-text text-nous-base hover:opacity-90 text-xs font-medium cursor-pointer"
          >
            + Add First Garment
          </button>
        </div>
      ) : (
        <div id="wardrobe-collection-surface" className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {filteredItems.slice(0, 8).map((item) => {
            const isSelected = activeDossierItem?.id === item.id;
            const normStatus = normalizeOwnershipStatus(item.status);
            const isBookmarked = bookmarkedIds.has(item.id);

            let badgeText = 'EDIT';
            let badgeBg = 'bg-nous-base text-nous-text border border-nous-border';
            if (normStatus === 'considering') {
              badgeText = 'THIMBLE';
              badgeBg = 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200';
            } else if (normStatus === 'archived') {
              badgeText = 'ARCHIVE';
              badgeBg = 'bg-stone-200 text-stone-800 dark:bg-stone-800 dark:text-stone-300';
            } else if (item.category === 'Tailoring' || (item.silhouette && item.silhouette.toLowerCase().includes('look'))) {
              badgeText = item.wearCount ? `EDIT · ${item.wearCount} WEARS` : 'LOOK';
            } else if (canReportLongTermWear(item.status)) {
              badgeText = `EDIT · ${item.wearCount || 0} WEARS`;
            }

            return (
              <div
                key={item.id}
                onClick={() => handleOpenDossier(item.id)}
                className={`group relative rounded-2xl border transition-all cursor-pointer overflow-hidden flex flex-col justify-between ${
                  isSelected
                    ? 'border-nous-text shadow-sm ring-1 ring-nous-text/30 bg-nous-surface paper-card'
                    : 'border-nous-border/80 bg-nous-surface paper-card shadow-2xs hover:border-nous-subtle'
                }`}
              >
                {/* Image Container */}
                <div className="aspect-4/3 relative bg-nous-base overflow-hidden">
                  <img
                    src={item.assetDataUrl || item.imageUrl}
                    alt={item.title}
                    onError={() => handleMarkImageBroken(item.id)}
                    className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
                    loading="lazy"
                  />

                  {/* Bookmark Icon in Upper Right Corner */}
                  <button
                    type="button"
                    onClick={(e) => handleToggleBookmark(item.id, e)}
                    title={isBookmarked ? 'Bookmarked' : 'Bookmark piece'}
                    className={`absolute top-2.5 right-2.5 w-7 h-7 rounded-xl flex items-center justify-center backdrop-blur-xs transition-colors cursor-pointer ${
                      isBookmarked
                        ? 'bg-black text-white'
                        : 'bg-black/35 text-white/80 hover:bg-black/60 hover:text-white'
                    }`}
                  >
                    <Bookmark size={13} className={isBookmarked ? 'fill-white' : ''} />
                  </button>

                  {/* Demo Record Badge */}
                  {item.isDemoRecord && (
                    <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-stone-900/85 backdrop-blur-xs text-[9px] font-mono text-amber-200 uppercase tracking-wider font-semibold border border-amber-300/30">
                      DEMO SPECIMEN
                    </div>
                  )}
                </div>

                {/* Card Title & Badges */}
                <div className="p-3 space-y-1.5">
                  <h3 className="font-serif italic text-sm font-medium text-nous-text truncate">
                    {item.title}
                  </h3>
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-md font-mono text-[9px] uppercase tracking-wider font-bold ${badgeBg}`}>
                      {badgeText}
                    </span>
                    {item.purchasePrice && item.wearCount > 0 && (
                      <span className="font-mono text-[9px] text-[#109E6C]">
                        ${Math.round(item.purchasePrice / Math.max(item.wearCount, 1))}/wear
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Expanded Garment Detail Section */}
      {activeDossierItem && (
        <div className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-5 sm:p-7 space-y-5 shadow-xs">
          {/* Section Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border/60 pb-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-serif italic text-base sm:text-lg text-nous-text">
                Selected Object Folio
              </span>
              <span className="font-mono text-[10px] text-nous-subtle uppercase">
                {activeDossierItem.specimenCode || 'WARDROBE / SPECIMEN'}
              </span>
              {activeDossierItem.isDemoRecord && (
                <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 border border-amber-400/50 font-mono text-[9px] text-amber-800 dark:text-amber-200">
                  DEMO RECORD · NON-EVIDENCE
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 relative">
              <button
                type="button"
                onClick={() => {
                  const grid = document.getElementById('wardrobe-collection-surface');
                  if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider cursor-pointer"
              >
                Back to Collection
              </button>
              <button
                type="button"
                aria-label="Garment actions menu"
                aria-expanded={showDossierMenu}
                onClick={() => setShowDossierMenu(!showDossierMenu)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-nous-base text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
                title="Garment options"
              >
                <MoreHorizontal size={18} />
              </button>

              {showDossierMenu && (
                <div className="absolute right-0 top-8 z-30 w-52 rounded-2xl bg-nous-surface border border-nous-border p-2 shadow-xl space-y-1 text-xs">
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
                      handleSendPiecesToStudio([activeDossierItem]);
                      setShowDossierMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-nous-base flex items-center gap-2 text-nous-text cursor-pointer"
                  >
                    <ArrowRight size={13} />
                    <span>Send to Studio (*tag)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleSendPiecesToTheEdit([activeDossierItem]);
                      setShowDossierMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-nous-base flex items-center gap-2 text-nous-text cursor-pointer"
                  >
                    <ExternalLink size={13} />
                    <span>Send to Tailor / The Edit</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Two-Column Detail Container: Left Photo & 6-Slot Richer Uploads + Right Specs */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Left Photo & Richer Uploads (6 Provenance Slots) */}
            <div className="md:col-span-5 space-y-3">
              <div className="aspect-4/3 sm:aspect-square relative rounded-2xl overflow-hidden bg-nous-base border border-nous-border/80">
                <img
                  src={currentDisplayImage}
                  alt={activeDossierItem.title}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src =
                      OMNI_WARDROBE_DEFAULTS.garment_placeholder.svgDataUri;
                  }}
                  className="w-full h-full object-cover"
                />

                {/* StarTag Overlay */}
                <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-xs font-mono text-[10px] text-white font-medium">
                  {activeDossierItem.starTag || formatStarTag(activeDossierItem.title)}
                </div>

                {/* Active Slot Role Badge */}
                <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-xs font-mono text-[9px] uppercase tracking-wider text-[#109E6C] font-semibold">
                  SLOT // {(activeImages[activeDossierImageIndex]?.role || 'front').toUpperCase()}
                </div>
              </div>

              {/* Richer Uploads: 6 Dedicated Provenance Slots (Front / Back / Detail / Material / Label / On-Body) */}
              <div className="space-y-2 p-3 rounded-2xl bg-nous-base/50 border border-nous-border">
                <div className="flex items-center justify-between text-[10px] font-mono text-nous-subtle uppercase">
                  <span>RICHER UPLOADS · 6 PROVENANCE SLOTS</span>
                  <input
                    ref={dossierFileInputRef}
                    type="file"
                    accept="image/*"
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

                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-nous-base border border-nous-border text-nous-text font-mono text-[10px] font-bold uppercase tracking-wider">
                    {activeDossierItem.status === 'considering' ? 'THIMBLE' : 'EDIT'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full border border-nous-border bg-nous-surface text-nous-subtle font-mono text-[10px]">
                    {activeDossierItem.category}
                  </span>
                  {activeDossierItem.fiber && (
                    <span className="px-2.5 py-0.5 rounded-full border border-nous-border bg-nous-surface text-nous-subtle font-mono text-[10px]">
                      {activeDossierItem.fiber.split(' ')[0]}
                    </span>
                  )}
                  {activeDossierItem.weight && (
                    <span className="px-2.5 py-0.5 rounded-full border border-nous-border bg-nous-surface text-nous-subtle font-mono text-[10px]">
                      {activeDossierItem.weight}
                    </span>
                  )}
                  {activeDossierItem.season && (
                    <span className="px-2.5 py-0.5 rounded-full border border-nous-border bg-nous-surface text-nous-subtle font-mono text-[10px]">
                      {Array.isArray(activeDossierItem.season)
                        ? activeDossierItem.season.join(' / ')
                        : activeDossierItem.season}
                    </span>
                  )}
                  {activeDossierItem.brandOrMaker && (
                    <span className="px-2.5 py-0.5 rounded-full border border-nous-border bg-nous-surface text-nous-subtle font-mono text-[10px]">
                      {activeDossierItem.brandOrMaker}
                    </span>
                  )}
                </div>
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
                          {activeDossierItem.affiliateUrl || activeDossierItem.sourceUrl ? (
                            <a
                              href={activeDossierItem.affiliateUrl || activeDossierItem.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#109E6C] hover:underline font-mono text-[11px]"
                            >
                              {activeDossierItem.affiliateUrl || activeDossierItem.sourceUrl}
                            </a>
                          ) : (
                            'No external affiliate link bound'
                          )}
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

      {/* Omni Loop 9 Defaults Library Modal / Drawer */}
      {showDefaultsDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-4xl max-h-[90vh] bg-nous-surface border border-nous-border rounded-3xl p-6 overflow-y-auto space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#109E6C] font-semibold">
                  OMNI LOOP PRESET SYSTEM
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Default Image Library (Omni Loop)
                </h3>
                <p className="text-xs text-nous-subtle mt-0.5">
                  A cohesive set of 9 placeholders and empty states for Wardrobe, aligned with Mimi's editorial aesthetic.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDefaultsDrawer(false)}
                className="p-1.5 text-nous-subtle hover:text-nous-text rounded-md cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {Object.values(OMNI_WARDROBE_DEFAULTS).map((def) => (
                <div key={def.key} className="p-3 rounded-2xl border border-nous-border bg-nous-base/40 space-y-2">
                  <div className="aspect-4/3 rounded-xl overflow-hidden bg-black/10 border border-nous-border/60">
                    <img src={def.svgDataUri} alt={def.title} className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#109E6C] font-semibold">
                      <span>{def.code}</span>
                      <span className="text-nous-subtle">({def.categoryTag})</span>
                    </div>
                    <h4 className="font-serif italic text-sm text-nous-text">{def.title}</h4>
                    <p className="text-[10.5px] text-nous-subtle line-clamp-2 mt-0.5">{def.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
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
                    accept="image/*"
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

                {newAssetDataUrl ? (
                  <div className="flex items-center gap-3 p-2 rounded-xl bg-nous-surface border border-nous-border">
                    <img src={newAssetDataUrl} alt="Preview" className="w-12 h-12 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-nous-text truncate">{newAssetName}</p>
                      <p className="text-[10px] text-[#109E6C] font-mono">Bound as primary front specimen</p>
                    </div>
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
      </fieldset>
    </ChamberInterior>
  );
};


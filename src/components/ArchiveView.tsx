import { ChamberInterior } from './ChamberInterior';
import React, { useState, useEffect, useRef } from 'react';
import { Shelf } from './Shelf';
import { Pocket } from './Pocket';
import { MintTinPanel } from './MintTinPanel';
import {
  ZineMetadata,
  Anchor,
  AnchorType,
  ApprovalState,
  SpecimenRecord,
  DollRecord,
  PocketItem,
} from '../types';
import { BioFragmentMergeModal } from './BioFragmentMergeModal';
import { resolveCdnMediaUrl } from '../services/mediaCdn';
import {
  getLocalAnchors,
  saveLocalAnchor,
  updateLocalAnchor,
  updateLocalAnchorState,
  deleteLocalAnchor,
  getLocalSpecimens,
  saveLocalSpecimen,
  updateLocalSpecimen,
  deleteLocalSpecimen,
  getLocalDolls,
  restoreMimiExampleDoll,
  DOLL_CABINET_UPDATED_EVENT,
} from '../services/localArchive';
import {
  deleteCompleteDoll,
  fetchCompleteDolls,
  saveCompleteDoll,
} from '../services/workspaceRecords';
import {
  MIMI_EXAMPLE_DOLL_ID,
  MIMI_EXAMPLE_DOLL_SAFETY_RULES,
  isMimiExampleDoll,
} from '../utils/dollSafety';
import {
  persistDollPortraitAsset,
  readAndNormalizeDollImageFile,
} from '../services/characterPipeline';
import { createEditorialSvgDataUri } from '../utils/zineLogic';
import {
  computeCryptographicLedger,
  formatStarTag,
} from '../utils/starTagLedger';
import {
  describeLikenessUsageSummary,
  extractDollLikenessUsagePolicy,
} from '../utils/likenessUsage';
import {
  loadPassportWorkflowPreferences,
  savePassportWorkflowPreferences,
  type PassportWorkflowPreferences,
} from '../utils/passportPreferences';
import { useUser } from '../contexts/UserContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  Anchor as AnchorIcon,
  Check,
  X,
  Compass,
  Plus,
  Trash2,
  Box,
  Folder,
  BookOpen,
  User,
  Shield,
  Upload,
  Copy,
  Sparkles,
  Lock,
  Image as ImageIcon,
  Edit3,
  ArrowUpRight,
} from 'lucide-react';

interface ArchiveViewProps {
  onComposeInStudio?: () => void;
  onDevelopInDarkroom?: (item?: PocketItem) => void;
  onCalibrateInTailor?: (item?: PocketItem) => void;
  onSelectZine: (zine: ZineMetadata) => void;
  onLaunchScry?: (seed: string) => void;
}

const ANCHOR_TYPES: AnchorType[] = [
  'theme',
  'person',
  'cultural_reference',
  'place',
  'material',
  'mood',
  'visual_motif',
  'private_tag',
];

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  onSelectZine,
  onLaunchScry,
  onComposeInStudio,
  onDevelopInDarkroom,
  onCalibrateInTailor,
}) => {
  const { user, profile } = useUser();
  const { currentPalette } = useTheme();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const [activeTab, setActiveTab] = useState<
    'pocket' | 'issues' | 'anchors' | 'specimens' | 'dolls' | 'mint_tin'
  >(() => {
    if (typeof window !== 'undefined') {
      try {
        const pending = sessionStorage.getItem('mimi_pending_archive_tab');
        if (
          pending === 'pocket' ||
          pending === 'issues' ||
          pending === 'anchors' ||
          pending === 'specimens' ||
          pending === 'dolls' ||
          pending === 'mint_tin'
        ) {
          sessionStorage.removeItem('mimi_pending_archive_tab');
          return pending;
        }
      } catch {
        // Ignore storage errors
      }
    }
    return 'pocket';
  });
  const [passportPrefs, setPassportPrefs] = useState<PassportWorkflowPreferences>(() =>
    loadPassportWorkflowPreferences()
  );
  const handleUpdatePassportPref = (patch: Partial<PassportWorkflowPreferences>) => {
    const next = savePassportWorkflowPreferences(patch);
    setPassportPrefs(next);
  };

  const [copiedStarTag, setCopiedStarTag] = useState<string | null>(null);

  // Section 7: Semantic Markers / Anchors State
  const [anchors, setAnchors] = useState<Anchor[]>([]);
  const [newAnchorTitle, setNewAnchorTitle] = useState('');
  const [newAnchorStarTag, setNewAnchorStarTag] = useState('');
  const [newAnchorDesc, setNewAnchorDesc] = useState('');
  const [newAnchorType, setNewAnchorType] = useState<AnchorType>('cultural_reference');
  const [newAnchorAssetDataUrl, setNewAnchorAssetDataUrl] = useState<string>('');
  const [newAnchorAssetName, setNewAnchorAssetName] = useState<string>('');
  const [newAnchorAssetMime, setNewAnchorAssetMime] = useState<string>('');
  const newAnchorFileInputRef = useRef<HTMLInputElement>(null);

  // Inline *tag editing on existing Anchor cards
  const [editingAnchorTagId, setEditingAnchorTagId] = useState<string | null>(null);
  const [editingAnchorTagValue, setEditingAnchorTagValue] = useState<string>('');

  // Section 11: Specimen Cabinet State
  const [specimens, setSpecimens] = useState<SpecimenRecord[]>([]);
  const [selectedSpecimen, setSelectedSpecimen] = useState<SpecimenRecord | null>(
    null
  );
  const [newSpecName, setNewSpecName] = useState('');
  const [newSpecStarTag, setNewSpecStarTag] = useState('');
  const [newSpecCategory, setNewSpecCategory] = useState<
    SpecimenRecord['category']
  >('Typography');
  const [newSpecDesc, setNewSpecDesc] = useState('');
  const [newSpecAssetDataUrl, setNewSpecAssetDataUrl] = useState<string>('');
  const [newSpecAssetName, setNewSpecAssetName] = useState<string>('');
  const [newSpecAssetMime, setNewSpecAssetMime] = useState<string>('');
  const newSpecFileInputRef = useRef<HTMLInputElement>(null);
  const inspectorAssetInputRef = useRef<HTMLInputElement>(null);

  // Inline *tag editing on selected Specimen
  const [editingSpecTagId, setEditingSpecTagId] = useState<string | null>(null);
  const [editingSpecTagValue, setEditingSpecTagValue] = useState<string>('');

  // Doll Cabinet State (Spec 003.1 Character Registry)
  const [dolls, setDolls] = useState<DollRecord[]>([]);
  const [selectedDoll, setSelectedDoll] = useState<DollRecord | null>(null);
  const [newDollName, setNewDollName] = useState('');
  const [newDollStarTag, setNewDollStarTag] = useState('');
  const [newDollTraits, setNewDollTraits] = useState('');
  const [newDollDossier, setNewDollDossier] = useState('');
  const [newDollPortraitUrl, setNewDollPortraitUrl] = useState('');
  const [isSavingDoll, setIsSavingDoll] = useState(false);
  const [isUpdatingSelectedDollPhoto, setIsUpdatingSelectedDollPhoto] = useState(false);
  const [isBioMergeOpen, setIsBioMergeOpen] = useState(false);
  const [dollSaveNotice, setDollSaveNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [confirmDeleteDollId, setConfirmDeleteDollId] = useState<string | null>(null);
  const [isDeletingDoll, setIsDeletingDoll] = useState(false);
  const [authorizedFriendsDraft, setAuthorizedFriendsDraft] = useState('');
  const newDollFileInputRef = useRef<HTMLInputElement>(null);
  const replaceDollFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setAnchors(getLocalAnchors(uid));
    const loadedSpecs = getLocalSpecimens(uid);
    setSpecimens(loadedSpecs);

    const applyDolls = (list: DollRecord[], preferredId?: string) => {
      if (!active) return;
      setDolls(list);
      setSelectedDoll((prev) => {
        const targetId = preferredId || prev?.id;
        if (targetId && list.some((d) => d.id === targetId)) {
          return list.find((d) => d.id === targetId) || prev;
        }
        return list[0] || null;
      });
    };

    applyDolls(getLocalDolls(uid));
    void fetchCompleteDolls(uid)
      .then((complete) => {
        applyDolls(complete);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [uid]);

  useEffect(() => {
    let active = true;
    let reloadTimer: number | null = null;
    const handleDollsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ uid?: string; dollId?: string }>).detail;
      if (detail?.uid && detail.uid !== uid) return;
      const applyReloaded = (reloaded: DollRecord[]) => {
        if (!active) return;
        setDolls(reloaded);
        if (detail?.dollId) {
          const matched = reloaded.find((d) => d.id === detail.dollId);
          if (matched) {
            setSelectedDoll(matched);
            return;
          }
        }
        setSelectedDoll((prev) => {
          if (prev && reloaded.some((d) => d.id === prev.id)) {
            return reloaded.find((d) => d.id === prev.id) || prev;
          }
          return reloaded[0] || null;
        });
      };

      applyReloaded(getLocalDolls(uid));
      if (reloadTimer !== null) window.clearTimeout(reloadTimer);
      reloadTimer = window.setTimeout(() => {
        reloadTimer = null;
        if (!active) return;
        void fetchCompleteDolls(uid)
          .then(applyReloaded)
          .catch(() => {});
      }, 250);
    };

    window.addEventListener(DOLL_CABINET_UPDATED_EVENT, handleDollsUpdated);
    return () => {
      active = false;
      if (reloadTimer !== null) window.clearTimeout(reloadTimer);
      window.removeEventListener(DOLL_CABINET_UPDATED_EVENT, handleDollsUpdated);
    };
  }, [uid]);

  useEffect(() => {
    if (!selectedDoll) {
      setAuthorizedFriendsDraft('');
      return;
    }
    const policy = extractDollLikenessUsagePolicy(selectedDoll);
    setAuthorizedFriendsDraft(
      (policy.authorizedFriendHandles || []).map((h) => `@${h}`).join(', ')
    );
  }, [selectedDoll?.id, selectedDoll?.updatedAt]);

  const handleCopyStarTag = (tag: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const formatted = formatStarTag(tag);
    try {
      navigator.clipboard.writeText(formatted);
    } catch {}
    setCopiedStarTag(formatted);
    setTimeout(() => setCopiedStarTag(null), 2000);
  };

  const handleSendStarTagToStudio = (tag: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const formatted = formatStarTag(tag);
    try {
      window.localStorage.setItem('mimi_pending_star_tag', formatted);
    } catch {}
    window.dispatchEvent(
      new CustomEvent('mimi:bridge-to-studio', { detail: { starTag: formatted } })
    );
  };

  const readFileAsDataUrl = (
    file: File,
    onLoaded: (dataUrl: string, name: string, mimeType: string) => void
  ) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const res = ev.target?.result as string;
      if (res) {
        onLoaded(res, file.name, file.type || 'image/png');
      }
    };
    reader.readAsDataURL(file);
  };

  const derivedNewAnchorTag = formatStarTag(
    newAnchorStarTag || newAnchorTitle || 'semantic-marker'
  );
  const previewNewAnchorLedger = computeCryptographicLedger({
    id: 'preview_anchor',
    starTag: derivedNewAnchorTag,
    title: newAnchorTitle || 'Pending Semantic Marker',
    category: newAnchorType,
    description: newAnchorDesc,
    assetPayload: newAnchorAssetDataUrl,
    isApproved: true,
  });

  const handleCreateAnchor = () => {
    if (!newAnchorTitle.trim()) return;
    const now = Date.now();
    const starTag = formatStarTag(
      newAnchorStarTag.trim() || newAnchorTitle.trim(),
      `anchor_${now}`
    );
    const defaultSvg = createEditorialSvgDataUri(
      newAnchorTitle.trim().slice(0, 22),
      `${starTag.toUpperCase()} // ${newAnchorType.replace('_', ' ').toUpperCase()}`,
      '#F7F4EE',
      '#1C1917',
      '#109E6C'
    );
    const created: Anchor = {
      id: `anchor_${now}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      anchorType: newAnchorType,
      label: newAnchorTitle.trim(),
      starTag,
      description:
        newAnchorDesc.trim() || 'User-defined semantic marker for scene & zine curation.',
      imageUrl: newAnchorAssetDataUrl || defaultSvg,
      assetDataUrl: newAnchorAssetDataUrl || undefined,
      assetName: newAnchorAssetName || undefined,
      assetMimeType: newAnchorAssetMime || undefined,
      linkedZineIds: [],
      linkedAssetIds: [],
      usageCount: 1,
    };
    const updated = saveLocalAnchor(uid, created);
    setAnchors(updated);
    setNewAnchorTitle('');
    setNewAnchorStarTag('');
    setNewAnchorDesc('');
    setNewAnchorAssetDataUrl('');
    setNewAnchorAssetName('');
    setNewAnchorAssetMime('');
  };

  const handleAnchorAssetUpload = (anchorId: string, file: File) => {
    readFileAsDataUrl(file, (dataUrl, name, mimeType) => {
      const updated = updateLocalAnchor(uid, anchorId, {
        assetDataUrl: dataUrl,
        imageUrl: dataUrl,
        assetName: name,
        assetMimeType: mimeType,
      });
      setAnchors(updated);
    });
  };

  const handleSaveAnchorStarTag = (anchorId: string) => {
    if (!editingAnchorTagValue.trim()) {
      setEditingAnchorTagId(null);
      return;
    }
    const formatted = formatStarTag(editingAnchorTagValue.trim(), anchorId);
    const updated = updateLocalAnchor(uid, anchorId, { starTag: formatted });
    setAnchors(updated);
    setEditingAnchorTagId(null);
  };

  const handleAnchorApproval = (anchorId: string, state: ApprovalState) => {
    const updated = updateLocalAnchorState(uid, anchorId, state);
    setAnchors(updated);
  };

  const handleDeleteAnchor = (anchorId: string) => {
    const updated = deleteLocalAnchor(uid, anchorId);
    setAnchors(updated);
  };

  const derivedNewSpecTag = formatStarTag(
    newSpecStarTag || newSpecName || 'specimen-item'
  );
  const previewNewSpecLedger = computeCryptographicLedger({
    id: 'preview_spec',
    starTag: derivedNewSpecTag,
    title: newSpecName || 'Pending Specimen Schema',
    category: newSpecCategory,
    description: newSpecDesc,
    assetPayload: newSpecAssetDataUrl,
    isApproved: true,
  });

  const handleSaveNewSpecimen = () => {
    if (!newSpecName.trim()) return;
    const now = Date.now();
    const starTag = formatStarTag(
      newSpecStarTag.trim() || newSpecName.trim(),
      `spec_${now}`
    );
    const fallbackSvg = createEditorialSvgDataUri(
      newSpecName.trim().slice(0, 22),
      `${starTag.toUpperCase()} · ${newSpecCategory.toUpperCase()}`,
      '#FBF9F5',
      '#141413',
      '#109E6C'
    );
    const created: SpecimenRecord = {
      id: `spec_${now}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      code: `SPEC.0${specimens.length} // ${newSpecCategory.toUpperCase()}`,
      title: newSpecName.trim(),
      starTag,
      category: newSpecCategory,
      description:
        newSpecDesc.trim() ||
        'Custom sandboxed editorial specimen with cryptographic ledger provenance.',
      previewSvgUrl: newSpecAssetDataUrl || fallbackSvg,
      imageUrl: newSpecAssetDataUrl || fallbackSvg,
      assetDataUrl: newSpecAssetDataUrl || undefined,
      assetName: newSpecAssetName || undefined,
      mimeType: newSpecAssetMime || undefined,
      structuredSpec: {
        starTagIdentifier: starTag,
        gridColumns: '12-Column Swiss Monograph Grid',
        typeScale: 'Cormorant Garamond 48pt / Plus Jakarta Sans 10pt',
        paperStock: 'Warm Ivory #FBF9F5',
        accentToken: 'Imperial Green #109E6C',
        executionBoundary: newSpecAssetDataUrl
          ? `Bound Visual Asset (${newSpecAssetName || 'Uploaded Image'})`
          : 'Structured Preview Only (Sandboxed)',
      },
    };
    const updated = saveLocalSpecimen(uid, created);
    setSpecimens(updated);
    setSelectedSpecimen(updated[0] || created);
    setNewSpecName('');
    setNewSpecStarTag('');
    setNewSpecDesc('');
    setNewSpecAssetDataUrl('');
    setNewSpecAssetName('');
    setNewSpecAssetMime('');
  };

  const handleSpecimenAssetUpload = (specimenId: string, file: File) => {
    readFileAsDataUrl(file, (dataUrl, name, mimeType) => {
      const target = specimens.find((s) => s.id === specimenId);
      const updated = updateLocalSpecimen(uid, specimenId, {
        assetDataUrl: dataUrl,
        imageUrl: dataUrl,
        previewSvgUrl: dataUrl,
        assetName: name,
        mimeType,
        structuredSpec: {
          ...(target?.structuredSpec || {}),
          executionBoundary: `Bound Visual Asset (${name})`,
        },
      });
      setSpecimens(updated);
      const refreshed = updated.find((s) => s.id === specimenId) || null;
      if (refreshed) setSelectedSpecimen(refreshed);
    });
  };

  const handleSaveSpecimenStarTag = (specimenId: string) => {
    if (!editingSpecTagValue.trim()) {
      setEditingSpecTagId(null);
      return;
    }
    const formatted = formatStarTag(editingSpecTagValue.trim(), specimenId);
    const updated = updateLocalSpecimen(uid, specimenId, { starTag: formatted });
    setSpecimens(updated);
    const refreshed = updated.find((s) => s.id === specimenId) || null;
    if (refreshed) setSelectedSpecimen(refreshed);
    setEditingSpecTagId(null);
  };

  const handleDeleteSpecimenItem = (specimenId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const updated = deleteLocalSpecimen(uid, specimenId);
    setSpecimens(updated);
    if (selectedSpecimen?.id === specimenId) {
      setSelectedSpecimen(updated[0] || null);
    }
  };

  const handleNewDollPortraitFile = async (file: File) => {
    setDollSaveNotice(null);
    try {
      const normalized = await readAndNormalizeDollImageFile(file);
      setNewDollPortraitUrl(normalized.dataUrl);
      setDollSaveNotice({
        tone: 'ok',
        text: `Portrait "${normalized.fileName}" loaded and ready to save to your Doll Cabinet.`,
      });
    } catch (err: any) {
      setDollSaveNotice({
        tone: 'error',
        text: err?.message || 'Could not load that image. Try a JPG, PNG, WebP, or HEIC photo up to 50 MB.',
      });
    }
  };

  const handleReplaceSelectedDollPortrait = async (file: File) => {
    if (!selectedDoll) return;
    setIsUpdatingSelectedDollPhoto(true);
    setDollSaveNotice(null);
    try {
      const normalized = await readAndNormalizeDollImageFile(file);
      const persisted = await persistDollPortraitAsset(
        normalized.dataUrl,
        uid,
        `${selectedDoll.id}_${Date.now()}`
      );
      const now = Date.now();
      const updated: DollRecord = {
        ...selectedDoll,
        updatedAt: now,
        canonicalPortraitUrl: persisted.url,
        additionalReferences: persisted.url ? [persisted.url] : selectedDoll.additionalReferences,
        characterMeta: selectedDoll.characterMeta
          ? {
              ...selectedDoll.characterMeta,
              codeImageUrl: persisted.url,
              profileImageUrl: persisted.url,
              baseImageUrl: selectedDoll.characterMeta.baseImageUrl || persisted.url,
            }
          : undefined,
      };
      const refreshed = await saveCompleteDoll(uid, updated);
      setDolls(refreshed);
      setSelectedDoll(refreshed.find((d) => d.id === updated.id) || updated);
      setDollSaveNotice({
        tone: 'ok',
        text: `Saved new portrait "${normalized.fileName}" to "${updated.name}" in your Doll Cabinet.`,
      });
    } catch (err: any) {
      setDollSaveNotice({
        tone: 'error',
        text: err?.message || 'Could not save portrait to the Doll Cabinet. Please try again.',
      });
    } finally {
      setIsUpdatingSelectedDollPhoto(false);
    }
  };

  const handleSaveNewDoll = async () => {
    if (!newDollName.trim() || isSavingDoll) return;
    setIsSavingDoll(true);
    setDollSaveNotice(null);
    try {
      const now = Date.now();
      const dollId = `doll_${now}`;
      const traits = newDollTraits
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const starTag = formatStarTag(
        newDollStarTag.trim() || newDollName.trim(),
        dollId
      );

      const persistedPortrait = newDollPortraitUrl
        ? (await persistDollPortraitAsset(newDollPortraitUrl, uid, dollId)).url
        : undefined;

      const created: DollRecord = {
        id: dollId,
        ownerId: uid,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
        source: 'user_stated',
        approvalState: 'approved',
        visibility: 'private',
        name: newDollName.trim(),
        starTag,
        aliases: [newDollName.trim(), starTag],
        canonicalPortraitUrl: persistedPortrait,
        additionalReferences: persistedPortrait ? [persistedPortrait] : [],
        appearanceTraits:
          traits.length > 0
            ? traits
            : ['Confirmed likeness reference', 'Consistent face & silhouette'],
        narrativeDossier:
          newDollDossier.trim() ||
          'Confirmed character likeness saved to the Doll Cabinet for zines and image generations.',
        personalityAndVoiceNotes: 'Confirmed character reference.',
        passport: {
          specimenId: `spec_doll_${now}`,
          canonicalTitle: `${newDollName.trim()} — Likeness Reference`,
          description: 'Confirmed shareable likeness reference for zines and image generations.',
          assetType: 'doll',
          rightsStatus: 'original_user_creation',
          creatorAttribution: 'Doll Cabinet · User Confirmed',
          usagePermissions: {
            allowAnalysis: true,
            allowImageGeneration: true,
            allowPublication: true,
            allowLikenessUse: true,
            allowProfileAvatar: false,
            friendAccessMode: 'private_only',
          },
          createdAt: now,
          approvedAttributes: [
            'Confirmed likeness portrait',
            'Visual traits',
            'Zine & image reference permissions',
          ],
        },
        ledger: computeCryptographicLedger({
          id: dollId,
          starTag,
          title: newDollName.trim(),
          category: 'Confirmed Doll Likeness',
          description: newDollDossier.trim(),
          assetPayload: persistedPortrait || '',
          timestampMs: now,
          isApproved: true,
        }),
        identityConsistencyStrength: 92,
        negativeConstraints: ['No caricature distortion', 'Preserve likeness fidelity'],
      };

      const updated = await saveCompleteDoll(uid, created);
      setDolls(updated);
      setSelectedDoll(updated.find((d) => d.id === created.id) || created);
      setNewDollName('');
      setNewDollStarTag('');
      setNewDollTraits('');
      setNewDollDossier('');
      setNewDollPortraitUrl('');
      setDollSaveNotice({
        tone: 'ok',
        text: `Saved "${created.name}" (${starTag}) to your Doll Cabinet.`,
      });
    } catch (err: any) {
      setDollSaveNotice({
        tone: 'error',
        text: err?.message || 'Could not save to Doll Cabinet. Please try again.',
      });
    } finally {
      setIsSavingDoll(false);
    }
  };

  const handleDeleteDoll = async (doll: DollRecord) => {
    setIsDeletingDoll(true);
    try {
      const remaining = await deleteCompleteDoll(uid, doll.id);
      setDolls(remaining);
      setSelectedDoll((prev) =>
        prev?.id === doll.id ? remaining[0] || null : prev
      );
      setConfirmDeleteDollId(null);
      setDollSaveNotice({
        tone: 'ok',
        text: isMimiExampleDoll(doll)
          ? 'Removed the optional Mimi_001 example doll from your cabinet.'
          : `Deleted "${doll.name}" from your Doll Cabinet.`,
      });
    } catch (err: any) {
      setDollSaveNotice({
        tone: 'error',
        text: err?.message || 'Could not delete this doll right now.',
      });
    } finally {
      setIsDeletingDoll(false);
    }
  };

  const handleRestoreExampleDoll = () => {
    const updated = restoreMimiExampleDoll(uid);
    setDolls(updated);
    const restored = updated.find((d) => d.id === MIMI_EXAMPLE_DOLL_ID) || null;
    if (restored) setSelectedDoll(restored);
    setDollSaveNotice({
      tone: 'ok',
      text: 'Added the optional Mimi_001 example zine doll with depiction safety controls enabled.',
    });
  };

  const atelierSubTabs = [
    { id: 'pocket', label: 'The Pocket', shortLabel: 'Pocket', icon: Folder },
    { id: 'issues', label: 'Stands', shortLabel: 'Stands', icon: BookOpen },
    { id: 'dolls', label: 'Doll Cabinet', shortLabel: 'Dolls', icon: User },
    { id: 'mint_tin', label: 'Mint Tin', shortLabel: 'Mints', icon: Sparkles },
    { id: 'anchors', label: 'Semantic Markers', shortLabel: 'Markers', icon: AnchorIcon },
    { id: 'specimens', label: 'Specimen Cabinet', shortLabel: 'Specimens', icon: Box },
  ] as const;

  return (
    <ChamberInterior chamber="archive" className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 lg:px-12 py-6 sm:py-8 lg:py-10 space-y-6 sm:space-y-8 lg:space-y-10">
      {/* Unified Cabinet Sub-Chamber Navigation */}
      <nav
        aria-label="Stands and Pocket collections"
        data-testid="atelier-top-icon-bar"
        className="flex items-center justify-between gap-3 border-b border-nous-border pb-3.5"
      >
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 min-w-0">
          {atelierSubTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                aria-label={tab.label}
                className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-sans font-medium flex items-center gap-2 transition-all shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] ${
                  active
                    ? 'text-white shadow-xs'
                    : 'border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-text/40 shadow-2xs'
                }`}
                style={active ? { backgroundColor: currentPalette.accent } : {}}
              >
                <Icon size={14} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="hidden lg:inline font-mono text-[11px] text-nous-subtle shrink-0">
          Cabinet · Local archive
        </span>
      </nav>

      {copiedStarTag && (
        <div
          role="status"
          className="px-4 py-3 rounded-2xl bg-[#E6F7F0] dark:bg-emerald-950/40 border border-[#109E6C] text-[#0D7A53] dark:text-emerald-300 font-sans text-xs flex flex-wrap items-center justify-between gap-3"
        >
          <span>
            Copied identifier <strong className="font-mono">{copiedStarTag}</strong> — paste{' '}
            <strong className="font-mono">{copiedStarTag}</strong> in Studio or Darkroom to bind its asset and ledger.
          </span>
          <button
            type="button"
            onClick={() => handleSendStarTagToStudio(copiedStarTag)}
            className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#109E6C] text-white font-sans text-xs font-semibold hover:bg-[#0D7A53] transition-colors cursor-pointer"
          >
            Open in Studio →
          </button>
        </div>
      )}

      {/* TAB 1: THE POCKET */}
      {activeTab === 'pocket' && (
        <Pocket
          onComposeInStudio={onComposeInStudio}
          onDevelopInDarkroom={onDevelopInDarkroom}
          onCalibrateInTailor={onCalibrateInTailor}
          onSelectZine={onSelectZine}
          activeTab={activeTab}
          onChangeTab={setActiveTab}
        />
      )}

      {/* TAB 2: STANDS (AUTHORED ISSUES) */}
      {activeTab === 'issues' && (
        <Shelf
          variant="personal"
          onSelectZine={onSelectZine}
        />
      )}

      {/* TAB MINT TIN: MY MINT TIN */}
      {activeTab === 'mint_tin' && (
        <MintTinPanel
          dolls={dolls}
          specimens={specimens}
          onUseInStudio={(editionId, componentRevision) => {
            if (typeof window !== 'undefined') {
              window.history.pushState(
                {},
                '',
                `/?chamber=studio&mintEdition=${encodeURIComponent(editionId)}&componentRev=${encodeURIComponent(componentRevision)}`
              );
              window.dispatchEvent(new PopStateEvent('popstate'));
            }
            onComposeInStudio?.();
          }}
        />
      )}

      {/* TAB DOLLS: DOLL CABINET & CONFIRMED LIKENESS REGISTRY */}
      {activeTab === 'dolls' && (
        <div className="space-y-8 animate-in fade-in duration-150">
          <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-nous-border pb-5">
            <div className="space-y-1.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-[#109E6C] font-semibold">
                DOLL CABINET · CONFIRMED SHAREABLE LIKENESSES
              </span>
              <h2 className="font-serif italic text-4xl text-nous-text">
                Doll Cabinet
              </h2>
              <p className="font-sans text-sm text-nous-subtle max-w-2xl leading-relaxed">
                Store confirmed doll likeness images to reference in zines and image generations using their <code className="font-mono text-xs text-[#0D7A53] dark:text-[#109E6C]">*name-tag</code>, and optionally share them so approved friends can include your likeness in theirs. Saved likenesses stay separate from your account profile picture.
              </p>
            </div>
            <button
              type="button"
              data-testid="open-doll-suite-likeness-btn"
              onClick={() => setIsBioMergeOpen(true)}
              className="px-5 py-2.5 rounded-full text-white font-sans text-xs font-semibold flex items-center gap-2 shadow-sm shrink-0 cursor-pointer hover:opacity-95 transition-opacity"
              style={{ backgroundColor: currentPalette.accent }}
            >
              <Sparkles size={13} />
              <span>Open Doll Suite</span>
            </button>
          </header>

          {/* Passport Preferences (moved out of Studio into Doll Passport) */}
          <section
            data-testid="doll-passport-preferences"
            aria-label="Doll Passport preferences"
            className="rounded-2xl border border-nous-border bg-white dark:bg-[#121110] p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle font-semibold">
                Passport Preferences
              </span>
              <span className="font-sans text-xs text-nous-subtle">
                Studio plate composition references are never added to Doll Passport automatically.
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-xl border border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900/60 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-sans text-xs font-medium text-nous-text">
                    Auto-Passport portraits
                  </p>
                  <p className="font-sans text-[11px] text-nous-subtle leading-snug mt-0.5">
                    Save portraits uploaded through Doll conditioning directly to this Passport (private by default).
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  data-testid="passport-pref-auto-portraits"
                  aria-checked={passportPrefs.autoAddPortraitsToPassport}
                  onClick={() =>
                    handleUpdatePassportPref({
                      autoAddPortraitsToPassport: !passportPrefs.autoAddPortraitsToPassport,
                    })
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    passportPrefs.autoAddPortraitsToPassport
                      ? 'bg-[#109E6C] border-[#109E6C]'
                      : 'bg-stone-200 dark:bg-stone-800 border-nous-border'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                      passportPrefs.autoAddPortraitsToPassport ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="p-3 rounded-xl border border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900/60 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-sans text-xs font-medium text-nous-text">
                    Auto-Doll @Mentions
                  </p>
                  <p className="font-sans text-[11px] text-nous-subtle leading-snug mt-0.5">
                    Create draft Passport entries for uncatalogued @Name mentions when composing an edition.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  data-testid="passport-pref-auto-mentions"
                  aria-checked={passportPrefs.autoCreateDollsFromMentions}
                  onClick={() =>
                    handleUpdatePassportPref({
                      autoCreateDollsFromMentions: !passportPrefs.autoCreateDollsFromMentions,
                    })
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    passportPrefs.autoCreateDollsFromMentions
                      ? 'bg-[#109E6C] border-[#109E6C]'
                      : 'bg-stone-200 dark:bg-stone-800 border-nous-border'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                      passportPrefs.autoCreateDollsFromMentions ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {dollSaveNotice && (
            <div
              role="status"
              className={`rounded-2xl border px-4 py-3 text-xs font-sans flex items-center justify-between gap-3 ${
                dollSaveNotice.tone === 'error'
                  ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                  : 'border-[#109E6C]/40 bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#5eead4]'
              }`}
            >
              <span>{dollSaveNotice.text}</span>
              <button
                type="button"
                onClick={() => setDollSaveNotice(null)}
                aria-label="Dismiss notice"
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Doll List & Creation Form */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-3">
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.22em] text-nous-subtle font-bold">
                  APPROVED CHARACTER DOLLS ({dolls.length})
                </span>
                {dolls.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-nous-border text-xs text-nous-subtle font-sans space-y-2">
                    <p>No dolls in your cabinet yet. Create your own character doll below.</p>
                  </div>
                ) : (
                  dolls.map((doll) => {
                    const active = selectedDoll?.id === doll.id;
                    const isExample = isMimiExampleDoll(doll);
                    const dollTag = formatStarTag(doll.starTag || doll.name, doll.id);
                    return (
                      <button
                        key={doll.id}
                        type="button"
                        onClick={() => {
                          setSelectedDoll(doll);
                          setConfirmDeleteDollId(null);
                        }}
                        className={`w-full p-4 rounded-2xl border text-left transition-all flex items-start gap-3 shadow-2xs ${
                          active
                            ? 'border-[#109E6C] bg-[#E6F7F0]/60 dark:bg-emerald-950/60'
                            : 'border-nous-border bg-nous-surface hover:border-nous-text'
                        }`}
                      >
                        {doll.canonicalPortraitUrl ? (
                          <img
                            src={resolveCdnMediaUrl(doll.canonicalPortraitUrl, { width: 160, quality: 78 })}
                            alt={doll.name}
                            loading="lazy"
                            decoding="async"
                            className="w-14 h-14 rounded-xl object-cover border border-nous-border shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-nous-panel border border-nous-border flex items-center justify-center shrink-0">
                            <User size={20} className="text-[#109E6C]" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-serif italic text-xl text-nous-text font-semibold truncate">
                              {doll.name}
                            </h3>
                            <span className="font-mono text-[9px] font-bold px-2 py-0.5 rounded bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/30 shrink-0">
                              {isExample ? 'OPT-IN EXAMPLE' : dollTag}
                            </span>
                          </div>
                          <p className="font-sans text-xs text-nous-subtle line-clamp-2">
                            {doll.narrativeDossier}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}

                {!dolls.some((d) => isMimiExampleDoll(d)) && (
                  <button
                    type="button"
                    data-testid="cabinet-restore-mimi-example-btn"
                    onClick={handleRestoreExampleDoll}
                    className="w-full py-2 px-3 border border-dashed border-nous-border hover:border-[#0D7A53] text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer"
                  >
                    + Opt in to Mimi_001 example zine doll
                  </button>
                )}
              </div>

              {/* Create New Character Doll Card */}
              <div className="mimi-card p-5 space-y-3">
                <span className="block font-mono text-[9.5px] uppercase tracking-[0.22em] text-nous-subtle font-bold">
                  REGISTER NEW CHARACTER DOLL
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={newDollName}
                    onChange={(e) => setNewDollName(e.target.value)}
                    placeholder="Character name (e.g. The Mourning Doll)..."
                    className="w-full rounded-xl bg-nous-base border border-nous-border px-3.5 py-2 font-serif italic text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                  <input
                    type="text"
                    value={newDollStarTag}
                    onChange={(e) => setNewDollStarTag(e.target.value)}
                    placeholder={
                      newDollName
                        ? formatStarTag(newDollName)
                        : '*name-tag (e.g. *mourning-doll)'
                    }
                    className="w-full rounded-xl bg-nous-base border border-nous-border px-3.5 py-2 font-mono text-xs text-[#0D7A53] focus:outline-none focus:border-[#109E6C]"
                  />
                </div>
                <input
                  type="text"
                  value={newDollTraits}
                  onChange={(e) => setNewDollTraits(e.target.value)}
                  placeholder="Appearance traits (comma separated)..."
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3.5 py-2 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
                <textarea
                  value={newDollDossier}
                  onChange={(e) => setNewDollDossier(e.target.value)}
                  rows={2}
                  placeholder="Narrative dossier & persona description..."
                  className="w-full rounded-xl bg-nous-base border border-nous-border p-3 font-serif italic text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                />

                {/* Portrait Image Upload Area */}
                <div className="p-3 rounded-xl border border-dashed border-nous-border bg-[#F4F0E8]/70 dark:bg-zinc-900/50 flex items-center justify-between gap-3">
                  <input
                    ref={newDollFileInputRef}
                    type="file"
                    accept="image/*,.heic,.heif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        void handleNewDollPortraitFile(file);
                      }
                      e.target.value = '';
                    }}
                  />
                  {newDollPortraitUrl ? (
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={newDollPortraitUrl}
                        alt="Doll Portrait Preview"
                        className="w-10 h-10 rounded-lg object-cover border border-[#109E6C]"
                      />
                      <span className="font-mono text-[10px] text-[#0D7A53] truncate">
                        Portrait Asset Attached
                      </span>
                    </div>
                  ) : (
                    <span className="font-mono text-[10px] text-nous-subtle">
                      Upload portrait image (JPG, PNG, WebP, HEIC · up to 50 MB)
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => newDollFileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-nous-border font-mono text-[9.5px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Upload size={11} className="text-[#109E6C]" />
                    <span>{newDollPortraitUrl ? 'Replace' : 'Upload Image'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSaveNewDoll()}
                  disabled={!newDollName.trim() || isSavingDoll}
                  className="w-full py-2.5 rounded-full bg-nous-text text-nous-base font-sans text-[10px] font-bold uppercase tracking-[0.2em] hover:opacity-90 disabled:opacity-40 transition-opacity shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus size={12} />
                  <span>{isSavingDoll ? 'Saving to Doll Cabinet...' : 'Issue Character Passport'}</span>
                </button>
              </div>
            </div>

            {/* Right Column: Selected Confirmed Likeness Inspector */}
            <div className="lg:col-span-7">
              {selectedDoll ? (
                <div className="mimi-card p-6 sm:p-8 space-y-6 shadow-sm">
                  {/* Inspector Header */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-nous-border pb-5">
                    <div className="flex items-center gap-4 min-w-0">
                      {selectedDoll.canonicalPortraitUrl ? (
                        <img
                          src={resolveCdnMediaUrl(selectedDoll.canonicalPortraitUrl, { width: 192, quality: 80 })}
                          alt={selectedDoll.name}
                          loading="lazy"
                          decoding="async"
                          className="w-16 h-16 rounded-2xl object-cover border border-nous-border shadow-xs shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-2xl bg-nous-panel border border-nous-border flex items-center justify-center shrink-0">
                          <User size={24} className="text-[#109E6C]" />
                        </div>
                      )}

                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C] font-semibold">
                            {isMimiExampleDoll(selectedDoll) ? 'Optional Example Zine Doll' : 'Confirmed Likeness'}
                          </span>
                          <span className="text-nous-subtle">·</span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyStarTag(
                                formatStarTag(selectedDoll.starTag || selectedDoll.name)
                              )
                            }
                            className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#0D7A53] dark:text-[#109E6C] hover:underline cursor-pointer"
                            title="Copy shareable *tag"
                          >
                            <span>{formatStarTag(selectedDoll.starTag || selectedDoll.name)}</span>
                            {copiedStarTag ===
                            formatStarTag(selectedDoll.starTag || selectedDoll.name) ? (
                              <Check size={11} />
                            ) : (
                              <Copy size={11} />
                            )}
                          </button>
                        </div>
                        <h3 className="font-serif italic text-3xl text-nous-text truncate">
                          {selectedDoll.name}
                        </h3>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <input
                        ref={replaceDollFileInputRef}
                        type="file"
                        accept="image/*,.heic,.heif"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void handleReplaceSelectedDollPortrait(file);
                          }
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        data-testid="cabinet-replace-doll-photo-btn"
                        disabled={isUpdatingSelectedDollPhoto}
                        onClick={() => replaceDollFileInputRef.current?.click()}
                        className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Upload size={12} className="text-[#109E6C]" />
                        <span>
                          {isUpdatingSelectedDollPhoto
                            ? 'Saving Photo...'
                            : selectedDoll.canonicalPortraitUrl
                            ? 'Replace Photo'
                            : 'Upload Photo'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsBioMergeOpen(true)}
                        className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-text font-sans text-xs font-medium hover:border-nous-text transition-colors cursor-pointer"
                      >
                        Edit in Doll Suite
                      </button>
                      <button
                        type="button"
                        data-testid="cabinet-propose-mint-btn"
                        onClick={() => {
                          if (typeof window === 'undefined') return;
                          window.dispatchEvent(
                            new CustomEvent('mimi:open-propose-mint', {
                              detail: {
                                sourceKind: 'doll_passport',
                                sourceRecordId: selectedDoll.id,
                                defaultTitle: `${selectedDoll.name} — Approved Oval Frame`,
                                defaultEditionLabel: `${selectedDoll.name} Frame 001`,
                                defaultComponentLabel: 'Oval Frame',
                                defaultComponentId: 'oval-frame',
                                privatePortraitRef:
                                  selectedDoll.canonicalPortraitUrl ||
                                  `private://doll-passport/${selectedDoll.id}`,
                                privatePortraitLabel: `${selectedDoll.name} Doll Passport Portrait (Private)`,
                              },
                            })
                          );
                        }}
                        className="px-3.5 py-2 rounded-xl border border-[#0D7A53]/50 bg-nous-base text-[#0D7A53] dark:text-[#109E6C] font-sans text-xs font-medium hover:bg-[#0D7A53]/8 transition-colors cursor-pointer"
                      >
                        Propose a Mint
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleSendStarTagToStudio(
                            formatStarTag(selectedDoll.starTag || selectedDoll.name)
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        <span>Use in Studio</span>
                        <ArrowUpRight size={13} />
                      </button>

                      {confirmDeleteDollId === selectedDoll.id ? (
                        <div className="inline-flex items-center gap-1.5 border border-rose-500/40 bg-rose-500/5 px-2.5 py-1.5">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-rose-700 dark:text-rose-300">
                            Delete?
                          </span>
                          <button
                            type="button"
                            data-testid="cabinet-confirm-delete-doll-btn"
                            disabled={isDeletingDoll}
                            onClick={() => void handleDeleteDoll(selectedDoll)}
                            className="px-2 py-0.5 bg-rose-600 text-white font-mono text-[10px] uppercase tracking-wider hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                          >
                            {isDeletingDoll ? 'Deleting…' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDollId(null)}
                            className="px-2 py-0.5 border border-nous-border text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid="cabinet-delete-doll-btn"
                          onClick={() => setConfirmDeleteDollId(selectedDoll.id)}
                          className="px-3 py-2 rounded-xl border border-nous-border hover:border-rose-500/60 text-nous-subtle hover:text-rose-600 dark:hover:text-rose-400 font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          title={
                            isMimiExampleDoll(selectedDoll)
                              ? 'Delete optional Mimi_001 example doll'
                              : `Delete ${selectedDoll.name}`
                          }
                        >
                          <Trash2 size={12} />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isMimiExampleDoll(selectedDoll) && (
                    <div
                      data-testid="mimi-example-doll-safety-notice"
                      className="border border-nous-border bg-nous-base/60 p-4 space-y-2"
                    >
                      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-[#109E6C]">
                        <Shield size={12} />
                        <span>Opt-In Example &amp; Depiction Safety Controls</span>
                      </div>
                      <ul className="space-y-1 font-sans text-xs text-nous-subtle leading-relaxed list-disc pl-4">
                        {MIMI_EXAMPLE_DOLL_SAFETY_RULES.map((rule) => (
                          <li key={rule}>{rule}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Confirmed Portrait Reference */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle font-semibold">
                        Confirmed Likeness Reference
                      </span>
                      <span className="font-sans text-xs text-nous-subtle">
                        Used when <code className="font-mono text-[11px] text-[#0D7A53] dark:text-[#109E6C]">{formatStarTag(selectedDoll.starTag || selectedDoll.name)}</code> is tagged in zines or image gens
                      </span>
                    </div>

                    {selectedDoll.baseDollUrl &&
                    selectedDoll.canonicalPortraitUrl &&
                    selectedDoll.baseDollUrl !== selectedDoll.canonicalPortraitUrl ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-3 rounded-2xl bg-nous-panel border border-nous-border space-y-2">
                          <div className="flex items-center justify-between text-[10px] font-mono text-nous-subtle uppercase tracking-wider">
                            <span>Confirmed Likeness</span>
                            <span className="text-[#0D7A53] dark:text-[#109E6C] font-semibold">Primary</span>
                          </div>
                          <div className="aspect-[3/4] rounded-xl overflow-hidden border border-nous-border bg-nous-base">
                            <img
                              src={resolveCdnMediaUrl(selectedDoll.canonicalPortraitUrl, { width: 640, quality: 82 })}
                              alt={`${selectedDoll.name} confirmed likeness`}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        </div>

                        <div className="p-3 rounded-2xl bg-nous-panel border border-nous-border space-y-2">
                          <div className="flex items-center justify-between text-[10px] font-mono text-nous-subtle uppercase tracking-wider">
                            <span>Source Photo</span>
                            <span>Alternate</span>
                          </div>
                          <div className="aspect-[3/4] rounded-xl overflow-hidden border border-nous-border bg-nous-base">
                            <img
                              src={resolveCdnMediaUrl(selectedDoll.baseDollUrl, { width: 640, quality: 82 })}
                              alt={`${selectedDoll.name} source photo`}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
                        <div className="sm:col-span-5 aspect-[3/4] rounded-2xl overflow-hidden border border-nous-border bg-nous-panel">
                          {selectedDoll.canonicalPortraitUrl || selectedDoll.baseDollUrl ? (
                            <img
                              src={resolveCdnMediaUrl(selectedDoll.canonicalPortraitUrl || selectedDoll.baseDollUrl, { width: 640, quality: 82 })}
                              alt={`${selectedDoll.name} confirmed likeness`}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-nous-subtle gap-2 p-4 text-center">
                              <User size={28} />
                              <span className="font-sans text-xs">No portrait uploaded yet</span>
                            </div>
                          )}
                        </div>
                        <div className="sm:col-span-7 space-y-4">
                          {selectedDoll.narrativeDossier && (
                            <div className="space-y-1.5">
                              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle font-semibold block">
                                Reference Notes
                              </span>
                              <p className="font-serif italic text-base text-nous-text leading-relaxed">
                                {selectedDoll.narrativeDossier}
                              </p>
                            </div>
                          )}

                          {selectedDoll.appearanceTraits.length > 0 && (
                            <div className="space-y-1.5">
                              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle font-semibold block">
                                Visual Traits to Preserve
                              </span>
                              <p className="font-sans text-sm text-nous-text leading-relaxed">
                                {selectedDoll.appearanceTraits.join(' · ')}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Visual Traits (shown when dual-card layout is active) */}
                  {selectedDoll.baseDollUrl &&
                    selectedDoll.canonicalPortraitUrl &&
                    selectedDoll.baseDollUrl !== selectedDoll.canonicalPortraitUrl &&
                    selectedDoll.appearanceTraits.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle font-semibold block">
                          Visual Traits to Preserve
                        </span>
                        <p className="font-sans text-sm text-nous-text leading-relaxed">
                          {selectedDoll.appearanceTraits.join(' · ')}
                        </p>
                      </div>
                    )}

                  {/* Sharing & Friend Access Controls */}
                  {(() => {
                    const activePolicy = extractDollLikenessUsagePolicy(selectedDoll);

                    const persistPolicyUpdate = async (
                      mode: 'private_only' | 'approved_friends',
                      handlesInput: string
                    ) => {
                      const parsedHandles = handlesInput
                        .split(/[,\s]+/)
                        .map((h) => h.trim().replace(/^@+/, '').toLowerCase())
                        .filter(Boolean);

                      const updatedPolicy = {
                        ...activePolicy,
                        allowProfileAvatar: false as const,
                        friendAccessMode: mode,
                        authorizedFriendHandles:
                          mode === 'approved_friends' ? parsedHandles : [],
                      };

                      const updated: DollRecord = {
                        ...selectedDoll,
                        updatedAt: Date.now(),
                        visibility: mode === 'approved_friends' ? 'clique' : 'private',
                        characterMeta: selectedDoll.characterMeta
                          ? {
                              ...selectedDoll.characterMeta,
                              likenessUsage: updatedPolicy,
                            }
                          : undefined,
                        passport: {
                          ...selectedDoll.passport,
                          usagePermissions: {
                            ...selectedDoll.passport?.usagePermissions,
                            allowLikenessUse: activePolicy.allowSelfGeneration,
                            allowProfileAvatar: false,
                            friendAccessMode: mode,
                            authorizedFriendHandles:
                              mode === 'approved_friends' ? parsedHandles : [],
                          },
                        },
                      };
                      try {
                        const refreshed = await saveCompleteDoll(uid, updated);
                        setDolls(refreshed);
                        setSelectedDoll(refreshed.find((d) => d.id === updated.id) || updated);
                        setDollSaveNotice({
                          tone: 'ok',
                          text:
                            mode === 'approved_friends'
                              ? 'Updated sharing: approved friends can now reference this likeness in zines & image gens.'
                              : 'Updated sharing: likeness is now private to your own zines & image gens.',
                        });
                      } catch (err: any) {
                        setDollSaveNotice({
                          tone: 'error',
                          text: err?.message || 'Could not update Doll Cabinet sharing permissions.',
                        });
                      }
                    };

                    return (
                      <div className="p-5 rounded-2xl bg-nous-panel border border-nous-border space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C] font-semibold">
                            Zine &amp; Friend Sharing Permissions
                          </span>
                          <span className="font-sans text-xs text-nous-subtle">
                            {describeLikenessUsageSummary(activePolicy)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            data-testid="cabinet-friend-likeness-toggle"
                            onClick={() =>
                              persistPolicyUpdate(
                                activePolicy.friendAccessMode === 'approved_friends'
                                  ? 'private_only'
                                  : 'approved_friends',
                                authorizedFriendsDraft
                              )
                            }
                            className={`px-4 py-2 rounded-xl border font-sans text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                              activePolicy.friendAccessMode === 'approved_friends'
                                ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#5eead4]'
                                : 'border-nous-border bg-nous-surface text-nous-text hover:border-nous-text'
                            }`}
                          >
                            <Lock size={13} />
                            <span>
                              {activePolicy.friendAccessMode === 'approved_friends'
                                ? 'Shared with Approved Friends'
                                : 'Private Only — Click to Share with Friends'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleCopyStarTag(
                                formatStarTag(selectedDoll.starTag || selectedDoll.name)
                              )
                            }
                            className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Copy size={12} />
                            <span>
                              {copiedStarTag ===
                              formatStarTag(selectedDoll.starTag || selectedDoll.name)
                                ? 'Copied *Tag'
                                : `Copy ${formatStarTag(selectedDoll.starTag || selectedDoll.name)}`}
                            </span>
                          </button>
                        </div>

                        {activePolicy.friendAccessMode === 'approved_friends' && (
                          <div className="space-y-2 pt-2 border-t border-nous-border/70">
                            <label className="block font-sans text-xs font-medium text-nous-text">
                              Specific friend handles (optional — leave blank for all approved friends)
                            </label>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={authorizedFriendsDraft}
                                onChange={(e) => setAuthorizedFriendsDraft(e.target.value)}
                                placeholder="@claire, @julian"
                                className="flex-1 rounded-xl bg-nous-base border border-nous-border px-3.5 py-2 font-mono text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  persistPolicyUpdate(
                                    'approved_friends',
                                    authorizedFriendsDraft
                                  )
                                }
                                className="px-4 py-2 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-semibold hover:opacity-90 cursor-pointer shrink-0"
                              >
                                Save Handles
                              </button>
                            </div>
                          </div>
                        )}

                        <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                          Confirmed doll likenesses are used solely as character references for zines and image generations—they never replace your account profile picture.
                        </p>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="p-8 sm:p-10 rounded-3xl bg-nous-panel/50 border border-dashed border-nous-border text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-nous-surface border border-nous-border flex items-center justify-center mx-auto text-nous-subtle">
                    <User size={20} />
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle font-bold block">
                    NO CHARACTER PASSPORT SELECTED
                  </span>
                  <p className="font-serif italic text-sm text-nous-subtle max-w-sm mx-auto">
                    Select a character or muse from the cabinet on the left to inspect their passport and narrative dossier, or register a new identity.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SEMANTIC MARKERS & ANCHORS (Matching Screenshot 1: IMG_5100_8baee77a.jpeg) */}
      {activeTab === 'anchors' && (
        <div className="space-y-8 animate-in fade-in duration-150">
          <header className="space-y-2 border-b border-nous-border pb-5">
            <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53]">
              CHAMBER 07 · SEMANTIC MARKERS (*STAR-TAGS) &amp; CRYPTOGRAPHIC LEDGER
            </span>
            <h2 className="font-serif italic text-4xl text-nous-text">
              Semantic Markers
            </h2>
            <p className="font-serif italic text-lg text-nous-subtle max-w-3xl">
              Reusable shorthand callout tokens (<code className="font-mono text-sm text-[#0D7A53]">*honed-travertine</code>, <code className="font-mono text-sm text-[#0D7A53]">*edit-kendo-tote-04</code>) minted from whole Wardrobe/Edit items or specific material attributes. Distinct from full <strong>Specimen Cabinet</strong> dossiers and your <strong>Doll Cabinet</strong> avatar archive.
            </p>
          </header>

          {/* Create Manual Semantic Anchor Box with *name-tag, Image/Asset Upload & Cryptographic Ledger */}
          <div className="mimi-card p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="block font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle">
                CREATE MANUAL SEMANTIC ANCHOR
              </span>
              <span className="font-mono text-[10px] text-[#0D7A53] font-semibold">
                IDENTIFIER PREVIEW: {derivedNewAnchorTag} · {previewNewAnchorLedger.ledgerId}
              </span>
            </div>

            <div className="grid sm:grid-cols-12 gap-4">
              <div className="sm:col-span-5">
                <label htmlFor="new-anchor-label-input" className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle mb-1">
                  ANCHOR LABEL
                </label>
                <input
                  id="new-anchor-label-input"
                  type="text"
                  value={newAnchorTitle}
                  onChange={(e) => setNewAnchorTitle(e.target.value)}
                  placeholder="Anchor label (e.g. Frosted Translucency)..."
                  className="w-full rounded-xl bg-[#F4F0E8] border border-nous-border px-4 py-2.5 font-serif text-lg text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              <div className="sm:col-span-4">
                <label htmlFor="new-anchor-startag-input" className="block font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] mb-1">
                  *NAME-TAG IDENTIFIER (FOR SCENE STUDIO)
                </label>
                <input
                  id="new-anchor-startag-input"
                  type="text"
                  value={newAnchorStarTag}
                  onChange={(e) => setNewAnchorStarTag(e.target.value)}
                  placeholder={
                    newAnchorTitle
                      ? formatStarTag(newAnchorTitle)
                      : '*frosted-translucency'
                  }
                  className="w-full rounded-xl bg-[#F4F0E8] border border-nous-border px-4 py-2.5 font-mono text-xs text-[#0D7A53] font-semibold focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="new-anchor-type-select" className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle mb-1">
                  MARKER CATEGORY
                </label>
                <select
                  id="new-anchor-type-select"
                  aria-label="Anchor Type"
                  value={newAnchorType}
                  onChange={(e) => setNewAnchorType(e.target.value as AnchorType)}
                  className="w-full rounded-xl bg-[#F4F0E8] border border-nous-border px-3.5 py-2.5 font-mono text-xs uppercase text-nous-text focus:outline-none"
                >
                  {ANCHOR_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t.replace('_', ' ').toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Image & Asset Upload Area inside Create Manual Semantic Anchor */}
            <div className="p-4 rounded-2xl bg-[#F4F0E8]/80 border border-dashed border-nous-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <input
                ref={newAnchorFileInputRef}
                type="file"
                accept="image/*,.svg"
                aria-label="Upload Semantic Anchor Image or Asset"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    readFileAsDataUrl(file, (dataUrl, name, mime) => {
                      setNewAnchorAssetDataUrl(dataUrl);
                      setNewAnchorAssetName(name);
                      setNewAnchorAssetMime(mime);
                    });
                  }
                }}
              />

              <div className="flex items-center gap-3.5 min-w-0">
                {newAnchorAssetDataUrl ? (
                  <img
                    src={newAnchorAssetDataUrl}
                    alt={newAnchorAssetName || 'Uploaded Asset'}
                    className="w-14 h-14 rounded-xl object-cover border border-[#109E6C] shrink-0 bg-white"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-white border border-nous-border flex items-center justify-center shrink-0">
                    <ImageIcon size={20} className="text-[#109E6C]" />
                  </div>
                )}

                <div className="space-y-0.5 min-w-0">
                  <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-text font-semibold">
                    {newAnchorAssetDataUrl
                      ? `BOUND ASSET: ${newAnchorAssetName}`
                      : 'IMAGE & ASSET UPLOAD AREA (OPTIONAL)'}
                  </span>
                  <p className="font-serif italic text-xs text-nous-subtle">
                    Upload a reference texture, material swatch, or visual plate. When you type{' '}
                    <span className="font-mono text-[#0D7A53] not-italic">{derivedNewAnchorTag}</span>{' '}
                    in Scene Studio, this asset is bound to image generation.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {newAnchorAssetDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewAnchorAssetDataUrl('');
                      setNewAnchorAssetName('');
                      setNewAnchorAssetMime('');
                    }}
                    className="px-3 py-2 rounded-full border border-nous-border bg-white text-nous-subtle hover:text-red-600 font-mono text-[9px] uppercase tracking-wider"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => newAnchorFileInputRef.current?.click()}
                  className="px-4 py-2 rounded-full bg-white border border-nous-border hover:border-[#109E6C] text-nous-text font-mono text-[9.5px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                >
                  <Upload size={12} className="text-[#109E6C]" />
                  <span>{newAnchorAssetDataUrl ? 'Replace Asset' : 'Upload Image / Asset'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="text"
                value={newAnchorDesc}
                onChange={(e) => setNewAnchorDesc(e.target.value)}
                placeholder="Editorial rationale or compositional rule..."
                className="flex-1 rounded-xl bg-[#F4F0E8] border border-nous-border px-4 py-2.5 font-serif italic text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
              <button
                type="button"
                onClick={handleCreateAnchor}
                disabled={!newAnchorTitle.trim()}
                className="px-6 py-3 rounded-full bg-[#141413] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 disabled:opacity-40 shrink-0"
              >
                <Plus size={13} />
                <span>Add Anchor</span>
              </button>
            </div>

            {/* Cryptographic Ledger Stamp Preview */}
            <div className="pt-2 border-t border-nous-border/70 flex flex-wrap items-center justify-between gap-2 text-[9.5px] font-mono text-nous-subtle">
              <div className="flex items-center gap-2">
                <Lock size={11} className="text-[#109E6C]" />
                <span>CRYPTOGRAPHIC LEDGER PREVIEW:</span>
                <span className="text-nous-text font-semibold">{previewNewAnchorLedger.ledgerId}</span>
                <span>·</span>
                <span>SHA-256 {previewNewAnchorLedger.shortHash}</span>
              </div>
              <span className="text-[#0D7A53]">
                ASSET SIG: {previewNewAnchorLedger.assetHash} · {previewNewAnchorLedger.status}
              </span>
            </div>
          </div>

          {/* Semantic Markers / Anchors Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {anchors.map((a) => {
              const isApproved = a.approvalState === 'approved';
              const starTag = formatStarTag(a.starTag || a.label, a.id);
              const ledger =
                a.ledger ||
                computeCryptographicLedger({
                  id: a.id,
                  starTag,
                  title: a.label,
                  category: a.anchorType,
                  description: a.description,
                  assetPayload: a.assetDataUrl || a.imageUrl,
                  timestampMs: a.updatedAt || a.createdAt,
                  isApproved,
                });
              const hasCustomAsset = Boolean(a.assetDataUrl);

              return (
                <div
                  key={a.id}
                  className={`mimi-card p-6 flex flex-col justify-between space-y-4 transition-all ${
                    isApproved ? 'border-[#109E6C]/50' : ''
                  }`}
                >
                  <div className="space-y-3.5">
                    {/* Top Row: Category + Provenance */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F4F0E8] font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                        {a.anchorType.replace('_', ' ')}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-mono text-[9px] uppercase tracking-widest ${
                          isApproved
                            ? 'bg-[#E6F7F0] text-[#0D7A53]'
                            : a.approvalState === 'rejected'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {a.source === 'user_stated'
                          ? 'USER STATED'
                          : a.approvalState === 'approved'
                          ? 'AI · APPROVED'
                          : a.approvalState === 'rejected'
                          ? 'REJECTED'
                          : 'AI · PROPOSED'}
                      </span>
                    </div>

                    {/* *Name-Tag Identifier Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F4F0E8] border border-nous-border">
                      {editingAnchorTagId === a.id ? (
                        <div className="flex items-center gap-1.5 w-full">
                          <input
                            type="text"
                            value={editingAnchorTagValue}
                            onChange={(e) => setEditingAnchorTagValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveAnchorStarTag(a.id);
                              if (e.key === 'Escape') setEditingAnchorTagId(null);
                            }}
                            autoFocus
                            aria-label={`Edit *name-tag for ${a.label}`}
                            className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-[#109E6C] font-mono text-xs text-[#0D7A53] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveAnchorStarTag(a.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#109E6C] text-white font-mono text-[9px] uppercase font-bold"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-[#E6F7F0] border border-[#109E6C]/35 font-mono text-[11px] font-bold text-[#0D7A53]">
                              {starTag}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAnchorTagId(a.id);
                                setEditingAnchorTagValue(starTag);
                              }}
                              title="Edit *name-tag identifier"
                              aria-label={`Edit *name-tag for ${a.label}`}
                              className="p-1 text-nous-subtle hover:text-nous-text"
                            >
                              <Edit3 size={11} />
                            </button>
                          </div>

                          <div className="flex items-center gap-1 shrink-0 ml-auto">
                            <button
                              type="button"
                              onClick={(e) => handleCopyStarTag(starTag, e)}
                              title={`Copy ${starTag} for Scene Studio`}
                              className="px-2 py-1 rounded-lg bg-white border border-nous-border hover:border-[#109E6C] font-mono text-[8.5px] uppercase tracking-wider text-nous-text flex items-center gap-1"
                            >
                              <Copy size={10} className="text-[#109E6C]" />
                              <span>Copy</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleSendStarTagToStudio(starTag, e)}
                              title={`Send ${starTag} to Scene Studio`}
                              className="px-2 py-1 rounded-lg bg-[#141413] text-white font-mono text-[8.5px] uppercase tracking-wider flex items-center gap-0.5"
                            >
                              <span>Studio</span>
                              <ArrowUpRight size={10} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Title & Description */}
                    <div>
                      <h3 className="font-serif italic text-2xl text-nous-text">
                        {a.label}
                      </h3>
                      <p className="font-serif italic text-sm text-nous-subtle leading-relaxed mt-1">
                        {a.description}
                      </p>
                    </div>

                    {/* Image & Asset Upload Box inside each Semantic Marker Card */}
                    <div className="rounded-xl overflow-hidden border border-nous-border bg-[#FBF9F5] relative group">
                      {(a.assetDataUrl || a.imageUrl) && (
                        <div className="h-32 w-full overflow-hidden bg-[#F4F0E8] relative">
                          <img
                            src={resolveCdnMediaUrl(a.assetDataUrl || a.imageUrl, { width: 480, quality: 78 })}
                            alt={a.label}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                          {hasCustomAsset && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#109E6C] text-white font-mono text-[8px] uppercase tracking-wider">
                              UPLOADED ASSET
                            </span>
                          )}
                        </div>
                      )}
                      <div className="p-2.5 bg-[#F4F0E8] border-t border-nous-border flex items-center justify-between gap-2">
                        <span className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle truncate">
                          {a.assetName ? `ASSET: ${a.assetName}` : 'REFERENCE IMAGE / ASSET'}
                        </span>
                        <label className="cursor-pointer px-2.5 py-1 rounded-lg bg-white border border-nous-border hover:border-[#109E6C] font-mono text-[8.5px] font-semibold uppercase tracking-wider text-nous-text flex items-center gap-1 shrink-0 transition-colors">
                          <Upload size={10} className="text-[#109E6C]" />
                          <span>{hasCustomAsset ? 'Replace Asset' : 'Upload Asset'}</span>
                          <input
                            type="file"
                            accept="image/*,.svg"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleAnchorAssetUpload(a.id, file);
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    {/* Cryptographic Ledger Box inside each Semantic Marker Card */}
                    <div className="p-3 rounded-xl bg-[#FAF8F5] border border-nous-border space-y-1 font-mono text-[8.5px]">
                      <div className="flex items-center justify-between text-[#0D7A53] font-bold">
                        <span className="flex items-center gap-1">
                          <Lock size={9} />
                          <span>CRYPTOGRAPHIC LEDGER · {ledger.ledgerId}</span>
                        </span>
                        <span>{ledger.status}</span>
                      </div>
                      <div className="flex items-center justify-between text-nous-subtle">
                        <span>SHA-256: {ledger.shortHash}</span>
                        <span>SIG: {ledger.assetHash}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-nous-border flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAnchorApproval(a.id, 'approved')}
                        className={`px-3 py-1.5 rounded-full font-sans text-[9px] font-semibold uppercase tracking-wider flex items-center gap-1 transition-all ${
                          isApproved
                            ? 'bg-[#109E6C] text-white'
                            : 'bg-[#F4F0E8] text-nous-text hover:bg-[#109E6C] hover:text-white'
                        }`}
                      >
                        <Check size={11} />
                        <span>Approve</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAnchorApproval(a.id, 'rejected')}
                        className="px-2.5 py-1.5 rounded-full bg-[#F4F0E8] text-nous-subtle hover:text-red-600 font-sans text-[9px] font-semibold uppercase tracking-wider flex items-center gap-1"
                      >
                        <X size={11} />
                        <span>Reject</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {onLaunchScry && (
                        <button
                          type="button"
                          onClick={() => onLaunchScry(a.label)}
                          title="Launch Scry discovery from this Anchor"
                          className="p-1.5 rounded-full border border-nous-border text-[#0D7A53] hover:bg-[#E6F7F0]"
                        >
                          <Compass size={13} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteAnchor(a.id)}
                        aria-label={`Delete anchor ${a.label}`}
                        className="p-1.5 text-nous-subtle hover:text-red-600"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: SPECIMEN CABINET & SPECIMEN BOXES (Matching Screenshot 2: IMG_5101_a346c55a.jpeg) */}
      {activeTab === 'specimens' && (
        <div className="space-y-8 animate-in fade-in duration-150">
          <header className="space-y-2 border-b border-nous-border pb-5">
            <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53]">
              CHAMBER 07 · SPECIMEN CABINET (FULL SOURCE DOSSIERS FROM WARDROBE &amp; THE EDIT)
            </span>
            <h2 className="font-serif italic text-4xl text-nous-text">
              Specimen Cabinet
            </h2>
            <p className="font-serif italic text-lg text-nous-subtle max-w-3xl">
              Full material dossiers shelved from <strong>The Wardrobe</strong>, <strong>The Edit</strong>, and archival uploads—preserving thumbnails, hex palettes, material notes, and conceptual briefs. Distinct from shorthand <strong>Semantic Markers</strong> (<code className="font-mono text-sm text-[#0D7A53]">*star-tags</code>) and the <strong>Doll Cabinet</strong> character registry.
            </p>
          </header>

          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Specimen Boxes List & New Structured Specimen Schema */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-3">
                {specimens.map((sp) => {
                  const active = selectedSpecimen?.id === sp.id;
                  const starTag = formatStarTag(sp.starTag || sp.title, sp.id);
                  const ledger =
                    sp.ledger ||
                    computeCryptographicLedger({
                      id: sp.id,
                      starTag,
                      title: sp.title,
                      category: sp.category,
                      description: sp.description,
                      assetPayload: sp.assetDataUrl || sp.imageUrl || sp.previewSvgUrl,
                      timestampMs: sp.updatedAt || sp.createdAt,
                      isApproved: true,
                    });

                  return (
                    <div
                      key={sp.id}
                      onClick={() => setSelectedSpecimen(sp)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedSpecimen(sp);
                        }
                      }}
                      className={`w-full p-4 rounded-2xl border text-left transition-all space-y-2 cursor-pointer ${
                        active
                          ? 'border-[#109E6C] bg-[#E6F7F0]/50 dark:bg-emerald-950/40 shadow-xs'
                          : 'border-nous-border/80 bg-white dark:bg-[#121110] hover:border-nous-text shadow-2xs'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                        <span>{sp.code || 'SPECIMEN'}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-[#E6F7F0] text-[#0D7A53] font-bold lowercase tracking-normal">
                            {starTag}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => handleCopyStarTag(starTag, e)}
                            title={`Copy ${starTag}`}
                            className="p-1 rounded bg-white border border-nous-border hover:border-[#109E6C] text-nous-text"
                          >
                            <Copy size={10} />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <h3 className="font-serif italic text-2xl text-nous-text leading-snug">
                            {sp.title}
                          </h3>
                          <p className="font-sans text-xs text-nous-subtle line-clamp-2">
                            {sp.description}
                          </p>
                        </div>
                        {sp.assetDataUrl && (
                          <img
                            src={resolveCdnMediaUrl(sp.assetDataUrl, { width: 128, quality: 78 })}
                            alt={sp.title}
                            loading="lazy"
                            decoding="async"
                            className="w-12 h-12 rounded-xl object-cover border border-[#109E6C] shrink-0"
                          />
                        )}
                      </div>

                      <div className="pt-1.5 border-t border-nous-border/60 flex items-center justify-between font-mono text-[8.5px] text-nous-subtle">
                        <span className="text-[#0D7A53] font-semibold">
                          {ledger.ledgerId} · {ledger.shortHash}
                        </span>
                        <span>SIG: {ledger.assetHash}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* NEW STRUCTURED SPECIMEN SCHEMA with *name-tag, Image/Asset Upload & Cryptographic Ledger */}
              <div className="mimi-card p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-nous-subtle">
                    NEW STRUCTURED SPECIMEN SCHEMA
                  </span>
                  <span className="font-mono text-[9px] text-[#0D7A53] font-bold">
                    {derivedNewSpecTag}
                  </span>
                </div>

                <input
                  type="text"
                  value={newSpecName}
                  onChange={(e) => setNewSpecName(e.target.value)}
                  placeholder="Specimen title..."
                  className="w-full rounded-xl bg-[#F4F0E8] border border-nous-border px-3.5 py-2 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="new-spec-startag-input" className="block font-mono text-[8.5px] uppercase tracking-wider text-[#0D7A53] mb-1">
                      *NAME-TAG IDENTIFIER
                    </label>
                    <input
                      id="new-spec-startag-input"
                      type="text"
                      value={newSpecStarTag}
                      onChange={(e) => setNewSpecStarTag(e.target.value)}
                      placeholder={
                        newSpecName ? formatStarTag(newSpecName) : '*specimen-tag'
                      }
                      className="w-full rounded-xl bg-[#F4F0E8] border border-nous-border px-3 py-2 font-mono text-xs text-[#0D7A53] font-semibold focus:outline-none focus:border-[#109E6C]"
                    />
                  </div>

                  <div>
                    <label htmlFor="new-spec-category-select" className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle mb-1">
                      SPECIMEN CATEGORY
                    </label>
                    <select
                      id="new-spec-category-select"
                      aria-label="Specimen Category"
                      value={newSpecCategory}
                      onChange={(e) =>
                        setNewSpecCategory(
                          e.target.value as SpecimenRecord['category']
                        )
                      }
                      className="w-full rounded-xl bg-[#F4F0E8] border border-nous-border px-3 py-2 font-mono text-xs uppercase text-nous-text"
                    >
                      <option value="Typography">Typography</option>
                      <option value="Grid System">Grid System</option>
                      <option value="Chromatics">Chromatics</option>
                      <option value="Material Plate">Material Plate</option>
                      <option value="Asset Theme">Asset Theme</option>
                      <option value="Interactive Prototype">Interactive Prototype</option>
                    </select>
                  </div>
                </div>

                <textarea
                  value={newSpecDesc}
                  onChange={(e) => setNewSpecDesc(e.target.value)}
                  rows={2}
                  placeholder="Specimen structural notes..."
                  className="w-full rounded-xl bg-[#F4F0E8] border border-nous-border p-3 font-serif text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
                />

                {/* Image & Asset Upload Area inside New Structured Specimen Schema */}
                <div className="p-3.5 rounded-xl bg-[#F4F0E8] border border-dashed border-nous-border space-y-2">
                  <input
                    ref={newSpecFileInputRef}
                    type="file"
                    accept="image/*,.svg"
                    aria-label="Upload Specimen Reference Image or Asset"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        readFileAsDataUrl(file, (dataUrl, name, mime) => {
                          setNewSpecAssetDataUrl(dataUrl);
                          setNewSpecAssetName(name);
                          setNewSpecAssetMime(mime);
                        });
                      }
                    }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {newSpecAssetDataUrl ? (
                        <img
                          src={newSpecAssetDataUrl}
                          alt={newSpecAssetName}
                          className="w-11 h-11 rounded-lg object-cover border border-[#109E6C] bg-white shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-white border border-nous-border flex items-center justify-center shrink-0">
                          <Upload size={15} className="text-[#109E6C]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-text font-semibold truncate">
                          {newSpecAssetDataUrl
                            ? newSpecAssetName
                            : 'IMAGE & ASSET UPLOAD AREA'}
                        </span>
                        <span className="block font-serif italic text-xs text-nous-subtle">
                          Attach photo, texture, or SVG plate for {derivedNewSpecTag}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => newSpecFileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-white border border-nous-border hover:border-[#109E6C] font-mono text-[9px] font-semibold uppercase tracking-wider text-nous-text shrink-0"
                    >
                      {newSpecAssetDataUrl ? 'Replace' : 'Upload Asset'}
                    </button>
                  </div>
                </div>

                {/* Live Cryptographic Ledger Stamp Preview */}
                <div className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-nous-border flex items-center justify-between font-mono text-[8.5px] text-nous-subtle">
                  <span>
                    LEDGER: <strong className="text-[#0D7A53]">{previewNewSpecLedger.ledgerId}</strong> · {previewNewSpecLedger.shortHash}
                  </span>
                  <span>SIG: {previewNewSpecLedger.assetHash}</span>
                </div>

                <button
                  type="button"
                  onClick={handleSaveNewSpecimen}
                  disabled={!newSpecName.trim()}
                  className="w-full py-2.5 rounded-full bg-[#141413] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em] disabled:opacity-40"
                >
                  Save to Specimen Cabinet
                </button>
              </div>
            </div>

            {/* Right Column: Selected Specimen Box Inspector */}
            <div className="lg:col-span-7">
              {selectedSpecimen ? (() => {
                const starTag = formatStarTag(
                  selectedSpecimen.starTag || selectedSpecimen.title,
                  selectedSpecimen.id
                );
                const ledger =
                  selectedSpecimen.ledger ||
                  computeCryptographicLedger({
                    id: selectedSpecimen.id,
                    starTag,
                    title: selectedSpecimen.title,
                    category: selectedSpecimen.category,
                    description: selectedSpecimen.description,
                    assetPayload:
                      selectedSpecimen.assetDataUrl ||
                      selectedSpecimen.imageUrl ||
                      selectedSpecimen.previewSvgUrl,
                    timestampMs:
                      selectedSpecimen.updatedAt || selectedSpecimen.createdAt,
                    isApproved: true,
                  });
                const displayMediaUrl =
                  selectedSpecimen.assetDataUrl ||
                  selectedSpecimen.imageUrl ||
                  selectedSpecimen.previewSvgUrl;
                const isBrandMarkSvg =
                  selectedSpecimen.id === 'spec_00_mimi_wordmark' ||
                  (displayMediaUrl && displayMediaUrl.endsWith('.svg'));

                return (
                  <div className="mimi-card p-6 sm:p-10 space-y-6">
                    {/* Top Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-4">
                      <div className="space-y-1">
                        <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] block">
                          {selectedSpecimen.code} // {selectedSpecimen.title}
                        </span>
                        <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle block">
                          {selectedSpecimen.structuredSpec?.executionBoundary}
                        </span>
                      </div>

                      {selectedSpecimen.id.startsWith('spec_0') === false && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSpecimenItem(selectedSpecimen.id, e)}
                          className="p-1.5 rounded-lg border border-nous-border text-nous-subtle hover:text-red-600"
                          title="Delete custom specimen"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>

                    {/* Prominent *Name-Tag Identifier & Studio Action Bar */}
                    <div className="p-3.5 rounded-2xl bg-[#F4F0E8] border border-nous-border flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                          *NAME-TAG IDENTIFIER:
                        </span>
                        {editingSpecTagId === selectedSpecimen.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editingSpecTagValue}
                              onChange={(e) => setEditingSpecTagValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter')
                                  handleSaveSpecimenStarTag(selectedSpecimen.id);
                                if (e.key === 'Escape') setEditingSpecTagId(null);
                              }}
                              autoFocus
                              className="px-2.5 py-1 rounded-lg bg-white border border-[#109E6C] font-mono text-xs text-[#0D7A53]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleSaveSpecimenStarTag(selectedSpecimen.id)
                              }
                              className="px-2.5 py-1 rounded-lg bg-[#109E6C] text-white font-mono text-[9px] uppercase font-bold"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span className="px-3 py-1 rounded-full bg-[#E6F7F0] border border-[#109E6C]/40 font-mono text-xs font-bold text-[#0D7A53]">
                              {starTag}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSpecTagId(selectedSpecimen.id);
                                setEditingSpecTagValue(starTag);
                              }}
                              title="Edit *name-tag identifier"
                              className="p-1 text-nous-subtle hover:text-nous-text"
                            >
                              <Edit3 size={12} />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleCopyStarTag(starTag, e)}
                          className="px-3 py-1.5 rounded-full bg-white border border-nous-border hover:border-[#109E6C] font-mono text-[9.5px] font-semibold uppercase tracking-wider text-nous-text flex items-center gap-1.5"
                        >
                          <Copy size={11} className="text-[#109E6C]" />
                          <span>Copy {starTag}</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleSendStarTagToStudio(starTag, e)}
                          className="px-3.5 py-1.5 rounded-full bg-[#141413] text-white font-mono text-[9.5px] font-semibold uppercase tracking-wider flex items-center gap-1"
                        >
                          <span>Use in Scene Studio</span>
                          <ArrowUpRight size={11} />
                        </button>
                      </div>
                    </div>

                    {/* Visual Plate Frame */}
                    <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-nous-border bg-[#FBF9F5] flex items-center justify-center relative">
                      <img
                        src={resolveCdnMediaUrl(displayMediaUrl, { width: 800, quality: 82 })}
                        alt={selectedSpecimen.title}
                        loading="lazy"
                        decoding="async"
                        className={
                          isBrandMarkSvg
                            ? 'w-full h-full object-contain p-10 sm:p-14'
                            : 'w-full h-full object-cover'
                        }
                      />
                      {selectedSpecimen.assetDataUrl && (
                        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#109E6C] text-white font-mono text-[9px] uppercase tracking-wider shadow-xs">
                          BOUND ASSET · {selectedSpecimen.assetName || 'UPLOADED'}
                        </span>
                      )}
                    </div>

                    {/* Image & Asset Upload / Replace Area inside Specimen Inspector */}
                    <div className="p-4 rounded-2xl bg-[#F4F0E8] border border-dashed border-nous-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <input
                        ref={inspectorAssetInputRef}
                        type="file"
                        accept="image/*,.svg"
                        aria-label={`Upload image or asset for ${selectedSpecimen.title}`}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            handleSpecimenAssetUpload(selectedSpecimen.id, file);
                          }
                        }}
                      />
                      <div className="space-y-0.5">
                        <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-text font-semibold">
                          SPECIMEN BOX IMAGE & ASSET UPLOAD AREA
                        </span>
                        <p className="font-serif italic text-xs text-nous-subtle">
                          Attach or replace the reference image/asset for{' '}
                          <span className="font-mono text-[#0D7A53] not-italic">{starTag}</span>. Referenced automatically in future scene & plate image generations.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => inspectorAssetInputRef.current?.click()}
                        className="px-4 py-2 rounded-full bg-white border border-nous-border hover:border-[#109E6C] font-mono text-[9.5px] font-semibold uppercase tracking-wider text-nous-text flex items-center gap-1.5 shrink-0"
                      >
                        <Upload size={12} className="text-[#109E6C]" />
                        <span>
                          {selectedSpecimen.assetDataUrl
                            ? 'Replace Specimen Asset'
                            : 'Upload Image / Asset'}
                        </span>
                      </button>
                    </div>

                    {/* Cryptographic Ledger Block */}
                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-nous-border space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border/70 pb-2">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#0D7A53]">
                          <Lock size={12} className="text-[#109E6C]" />
                          <span>CRYPTOGRAPHIC LEDGER // {ledger.ledgerId}</span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F0] text-[#0D7A53] font-mono text-[8.5px] font-bold uppercase tracking-wider">
                          {ledger.status} · {ledger.algorithm}
                        </span>
                      </div>
                      <div className="grid sm:grid-cols-3 gap-3 font-mono text-[9.5px]">
                        <div>
                          <span className="text-nous-subtle block text-[8.5px]">
                            SHA-256 CONTENT DIGEST
                          </span>
                          <span className="text-nous-text font-semibold break-all">
                            {ledger.shortHash}
                          </span>
                        </div>
                        <div>
                          <span className="text-nous-subtle block text-[8.5px]">
                            ASSET SIGNATURE
                          </span>
                          <span className="text-[#0D7A53] font-semibold">
                            {ledger.assetHash}
                          </span>
                        </div>
                        <div>
                          <span className="text-nous-subtle block text-[8.5px]">
                            TIMESTAMP (ISO)
                          </span>
                          <span className="text-nous-text">
                            {ledger.timestampIso.slice(0, 19).replace('T', ' ')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 4-Card Specimen Structural Metadata Grid */}
                    <div className="grid sm:grid-cols-2 gap-4 pt-1 text-xs">
                      <div className="p-4 rounded-2xl bg-[#F4F0E8] border border-nous-border space-y-1">
                        <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                          GRID ARCHITECTURE
                        </span>
                        <p className="font-serif italic text-base text-nous-text">
                          {selectedSpecimen.structuredSpec.gridColumns}
                        </p>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#F4F0E8] border border-nous-border space-y-1">
                        <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                          TYPE SCALE
                        </span>
                        <p className="font-serif italic text-base text-nous-text">
                          {selectedSpecimen.structuredSpec.typeScale}
                        </p>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#F4F0E8] border border-nous-border space-y-1">
                        <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                          PAPER STOCK
                        </span>
                        <p className="font-serif italic text-base text-nous-text">
                          {selectedSpecimen.structuredSpec.paperStock}
                        </p>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#F4F0E8] border border-nous-border space-y-1">
                        <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                          ACCENT TOKEN
                        </span>
                        <p className="font-serif italic text-base text-[#0D7A53]">
                          {selectedSpecimen.structuredSpec.accentToken}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })() : (
                <div className="p-10 rounded-3xl bg-nous-panel/50 border border-dashed border-nous-border text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-nous-surface border border-nous-border flex items-center justify-center mx-auto text-nous-subtle font-mono text-sm font-bold">
                    SPEC
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle font-bold block">
                    NO SPECIMEN SELECTED
                  </span>
                  <p className="font-serif italic text-sm text-nous-subtle max-w-md mx-auto">
                    Select a specimen box from your cabinet on the left to inspect its cryptographic provenance, tactile paper stock, and ledger details, or curate a new specimen.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isBioMergeOpen && (
        <BioFragmentMergeModal
          onClose={() => {
            setIsBioMergeOpen(false);
            const reloaded = getLocalDolls(uid);
            setDolls(reloaded);
            if (reloaded.length > 0) {
              setSelectedDoll(reloaded[0]);
            }
          }}
          onCommitCharacter={(saved) => {
            setDollSaveNotice({
              tone: 'ok',
              text: `Confirmed likeness "${saved.displayName}" saved to your Doll Cabinet.`,
            });
          }}
          onNavigateToCabinet={() => {
            setActiveTab('dolls');
          }}
        />
      )}
    </ChamberInterior>
  );
};

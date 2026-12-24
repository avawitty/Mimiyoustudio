import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Stamp,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { useUser } from '../contexts/UserContext';
import {
  BUILTIN_FOUNDRY_MOTIFS,
  computeContrastRatioHex,
  countRestylableStandInPlates,
  createDefaultFoundryPreset,
  extractSafeMotifInnerMarkup,
  FOUNDRY_ARCHETYPE_CATALOG,
  FOUNDRY_EDITORIAL_SLOT_LABELS,
  FOUNDRY_SURFACE_CATALOG,
  hasCustomLayeredPlate,
  renderFoundryPlateDataUri,
  restyleZineStandInPlatesWithFoundry,
  sanitizeCustomLayeredPlate,
  type FoundryArchetype,
  type FoundryArchitecturalSilhouette,
  type FoundryBorderStyle,
  type FoundryCornerTreatment,
  type FoundryCustomLayeredPlate,
  type FoundryEditorialSlotKey,
  type FoundryLogoPositionPreset,
  type FoundryLogoTreatment,
  type FoundryMotifCategory,
  type FoundryMotifItem,
  type FoundryMotifPlacement,
  type FoundryPlatePreset,
  type FoundryPlateRole,
  type FoundrySlotMode,
  type FoundrySurfaceTreatment,
  type FoundryTypographyStyle,
} from '../utils/foundryPlateEngine';
import {
  deleteFoundryMotifForAccount,
  deleteFoundryPresetForAccount,
  fetchCompleteFoundryMotifs,
  fetchCompleteFoundryPresets,
  getLocalFoundryMotifs,
  getLocalFoundryPresets,
  saveFoundryMotifForAccount,
  saveFoundryPresetForAccount,
  setStudioSessionFoundryPresetId,
  uploadFoundryImprintMark,
} from '../services/foundryStore';
import {
  exportFoundryPlateHighResImage,
  type FoundryExportFormat,
  type FoundryExportScale,
} from '../utils/foundryPlateExport';
import {
  FoundryTemplateGallery,
  type FoundryLayoutTemplate,
} from './FoundryTemplateGallery';
import {
  hydrateCustomChromaticThemes,
  listCustomChromaticThemes,
} from '../services/chromaticThemeLibrary';
import { getLocalPocket, getLocalZines, saveZineLocally } from '../services/localArchive';
import { saveCompleteIssue } from '../services/workspaceRecords';
import type { CustomChromaticTheme } from '../types';
import type { EditableLayerArchiveDefaultPayload } from './EditableLayerStudio';
const EditableLayerStudio = lazy(() =>
  import('./EditableLayerStudio').then((m) => ({ default: m.EditableLayerStudio }))
);
import {
  isInteractiveCardClick,
  PorcelainProvenanceDrawer,
} from './PorcelainProvenanceDrawer';
import type { MimiMintPublicEditionView } from '../types/mimiMint';
import {
  fetchPublicMintEditions,
  recheckMintRightsApi,
  recordFoundryMintExportApi,
} from '../services/mimiMintClient';

type FoundryWorkspaceTab = 'repertoire' | 'composition' | 'imprint' | 'surface' | 'layers';

interface FoundryChamberProps {
  onOpenStudio?: () => void;
  onOpenMembership?: (tab?: 'plans' | 'mimi-key' | 'byok') => void;
}

const SAMPLE_PREVIEW_CONTEXT: Record<
  FoundryPlateRole,
  {
    title: string;
    subtitle: string;
    actMarker: string;
    epigraph: string;
    pullQuote: string;
    caption: string;
    marginalia: string;
    figureLabel: string;
    plateNumber: number;
    totalPlates: number;
    folio: string;
    colophon: string;
    keywords: string[];
  }
> = {
  cover: {
    title: 'Monumental Custody',
    subtitle: 'Architectural stillness & archival enclosures',
    actMarker: 'COVER',
    epigraph: 'Space remembers what haste forgets.',
    pullQuote: 'Every threshold is an instrument of attention.',
    caption: 'THE SPATIAL ENCLOSURES OF THE LIBRARY OF CONGRESS',
    marginalia: 'FOLIO STUDY · ARCHIVAL SERIES',
    figureLabel: 'PLATE 00 · COVER',
    plateNumber: 1,
    totalPlates: 4,
    folio: 'ISSUE IV · 4 PLATES',
    colophon: 'SET IN MIMI STUDIO · VECTOR PLATE',
    keywords: ['ARCHITECTURE', 'STILLNESS', 'ARCHIVE'],
  },
  interior: {
    title: 'Act I: Monumental Custody',
    subtitle: 'Reading rooms as resonant acoustic chambers',
    actMarker: 'ACT I',
    epigraph: 'Light enters measured by limestone.',
    pullQuote: 'Stone holds silence longer than voice.',
    caption: 'THE SPATIAL ENCLOSURES OF THE LIBRARY OF CONGRESS & BEINECKE REPOSITORY',
    marginalia: 'NOTES ON MONOLITHIC THRESHOLDS',
    figureLabel: 'FIG. 01',
    plateNumber: 1,
    totalPlates: 4,
    folio: 'PLATE 01 OF 04',
    colophon: 'GROUNDED PLATE EDITION',
    keywords: ['LIMESTONE', 'ACOUSTICS', 'FOLIO'],
  },
  closing: {
    title: 'Colophon & Provenance',
    subtitle: 'Archival record of materials, citations, and press mark',
    actMarker: 'CLOSING',
    epigraph: 'Composed prior to optional image development.',
    pullQuote: 'Form endures when stripped to its quietest geometry.',
    caption: 'PUBLISHED THROUGH MIMI ATELIER · ARCHIVAL EDITION',
    marginalia: 'ENDPLATE · PROVENANCE RECORD',
    figureLabel: 'COLOPHON',
    plateNumber: 4,
    totalPlates: 4,
    folio: 'PLATE 04 OF 04',
    colophon: 'MIMI ARCHIVAL VECTOR EDITION',
    keywords: ['COLOPHON', 'IMPRINT', 'RECORD'],
  },
};

const LOGO_POSITIONS: Array<{ id: FoundryLogoPositionPreset; label: string }> = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-center', label: 'Top Center' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'center', label: 'Center' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-center', label: 'Bottom Center' },
  { id: 'bottom-right', label: 'Bottom Right' },
];

export const FoundryChamber: React.FC<FoundryChamberProps> = ({
  onOpenStudio,
  onOpenMembership,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const accountHandle = profile?.handle || (profile as any)?.displayName || 'curator';

  const [activeTab, setActiveTab] = useState<FoundryWorkspaceTab>('repertoire');
  const [previewRole, setPreviewRole] = useState<FoundryPlateRole>('interior');
  const [showAnatomy, setShowAnatomy] = useState(false);

  const [presets, setPresets] = useState<FoundryPlatePreset[]>(() => getLocalFoundryPresets(uid));
  const [draft, setDraft] = useState<FoundryPlatePreset>(() => {
    const initial = getLocalFoundryPresets(uid);
    return initial.find((p) => p.isDefault) || initial[0] || createDefaultFoundryPreset();
  });
  const [customMotifs, setCustomMotifs] = useState<FoundryMotifItem[]>(() => getLocalFoundryMotifs(uid));
  const [motifFilter, setMotifFilter] = useState<FoundryMotifCategory | 'all'>('all');
  const [chromaticThemes, setChromaticThemes] = useState<CustomChromaticTheme[]>(() =>
    listCustomChromaticThemes(uid)
  );

  const [isSaving, setIsSaving] = useState(false);
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [exportFormat, setExportFormat] = useState<FoundryExportFormat>('png');
  const [exportScale, setExportScale] = useState<FoundryExportScale>(3);
  const [isUploadingMark, setIsUploadingMark] = useState<string | null>(null);
  const [isRestylingArchive, setIsRestylingArchive] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);
  const [inspectedTemplate, setInspectedTemplate] = useState<FoundryLayoutTemplate | null>(null);

  const customMotifInputRef = useRef<HTMLInputElement | null>(null);
  const [stageProvenanceExpanded, setStageProvenanceExpanded] = useState(false);

  // Active Mimi Mint Edition carried from Embed / Studio deep-link
  const [mintEditions, setMintEditions] = useState<MimiMintPublicEditionView[]>([]);
  const [activeMintSelection, setActiveMintSelection] = useState<{
    editionId: string;
    componentRevision: string;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.sessionStorage.getItem('mimi_active_mint_selection');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { editionId?: string; componentRevision?: string };
      return parsed?.editionId && parsed?.componentRevision
        ? { editionId: parsed.editionId, componentRevision: parsed.componentRevision }
        : null;
    } catch {
      return null;
    }
  });
  const [mintExportRevisionId, setMintExportRevisionId] = useState<string>('rev_001');

  useEffect(() => {
    let active = true;
    void fetchPublicMintEditions()
      .then((rows) => {
        if (active) setMintEditions(rows);
      })
      .catch(() => {
        if (active) setMintEditions([]);
      });
    const onMintSelected = () => {
      try {
        const raw = window.sessionStorage.getItem('mimi_active_mint_selection');
        if (!raw) {
          setActiveMintSelection(null);
          return;
        }
        const parsed = JSON.parse(raw) as { editionId?: string; componentRevision?: string };
        setActiveMintSelection(
          parsed?.editionId && parsed?.componentRevision
            ? { editionId: parsed.editionId, componentRevision: parsed.componentRevision }
            : null
        );
      } catch {
        setActiveMintSelection(null);
      }
    };
    window.addEventListener('mimi:mint-edition-selected', onMintSelected);
    return () => {
      active = false;
      window.removeEventListener('mimi:mint-edition-selected', onMintSelected);
    };
  }, []);

  // Hydrate account presets, Motif Cabinet, and Tailor Chromatic Themes
  useEffect(() => {
    let active = true;
    void fetchCompleteFoundryPresets(uid).then((list) => {
      if (!active) return;
      setPresets(list);
      const def = list.find((p) => p.isDefault) || list[0];
      if (def) {
        setDraft(def);
        setHasUnsavedEdits(false);
      }
    });
    void fetchCompleteFoundryMotifs(uid).then((list) => {
      if (active) setCustomMotifs(list);
    });
    void hydrateCustomChromaticThemes(uid)
      .then((themes) => {
        if (active && Array.isArray(themes)) setChromaticThemes(themes);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [uid]);

  const showTempNotice = (kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4200);
  };

  const patchDraft = (updater: (prev: FoundryPlatePreset) => FoundryPlatePreset) => {
    setInspectedTemplate(null);
    setDraft((prev) => updater(prev));
    setHasUnsavedEdits(true);
  };

  const stagePreset = useMemo(
    () =>
      inspectedTemplate
        ? { ...inspectedTemplate.applyPatch(draft), customLayeredPlate: undefined }
        : draft,
    [inspectedTemplate, draft]
  );

  const allMotifs = useMemo(
    () => [...BUILTIN_FOUNDRY_MOTIFS, ...customMotifs],
    [customMotifs]
  );

  const filteredMotifs = useMemo(
    () =>
      motifFilter === 'all'
        ? allMotifs
        : allMotifs.filter((m) => m.category === motifFilter),
    [allMotifs, motifFilter]
  );

  const previewSample = SAMPLE_PREVIEW_CONTEXT[previewRole];

  const previewSvgUri = useMemo(
    () =>
      renderFoundryPlateDataUri(stagePreset, {
        role: previewRole,
        title: previewSample.title,
        subtitle: previewSample.subtitle,
        actMarker: previewSample.actMarker,
        epigraph: previewSample.epigraph,
        pullQuote: previewSample.pullQuote,
        caption: previewSample.caption,
        marginalia: previewSample.marginalia,
        figureLabel: previewSample.figureLabel,
        plateNumber: previewSample.plateNumber,
        totalPlates: previewSample.totalPlates,
        folio: previewSample.folio,
        colophon: previewSample.colophon,
        keywords: previewSample.keywords,
        mimiId: 'mimi_ed_04',
        accountHandle,
        authorName: stagePreset.imprint.creatorName || accountHandle,
        dateIso: new Date().toISOString(),
        showAnatomyOverlay: showAnatomy,
        motifCabinet: customMotifs,
      }),
    [stagePreset, previewRole, previewSample, accountHandle, showAnatomy, customMotifs]
  );

  const contrastRatio = useMemo(
    () => computeContrastRatioHex(stagePreset.surface.backgroundHex, stagePreset.surface.inkHex),
    [stagePreset.surface.backgroundHex, stagePreset.surface.inkHex]
  );

  const archiveRestyleStats = useMemo(() => {
    const zines = getLocalZines(uid);
    let editions = 0;
    let plates = 0;
    for (const z of zines) {
      const c = countRestylableStandInPlates(z);
      if (c > 0) {
        editions += 1;
        plates += c;
      }
    }
    return { editions, plates };
  }, [uid, isRestylingArchive, notice]);

  const handleSavePreset = async (makeDefault = false) => {
    setIsSaving(true);
    try {
      const updated = await saveFoundryPresetForAccount(uid, draft, { makeDefault });
      setPresets(updated);
      const saved = updated.find((p) => p.id === draft.id) || updated[0];
      if (saved) {
        setDraft(saved);
        // Ensure newly saved or defaulted Foundry plate immediately takes precedence
        // for upcoming zine generations (clearing any stale session override).
        setStudioSessionFoundryPresetId(saved.id);
      }
      setHasUnsavedEdits(false);
      showTempNotice(
        'ok',
        makeDefault
          ? `"${draft.name}" saved as your default plate identity and activated for new editions.`
          : `"${draft.name}" saved and activated for upcoming editions.`
      );
    } catch (err: any) {
      showTempNotice('err', err?.message || 'Could not save Foundry preset.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreatePreset = async (duplicateCurrent: boolean) => {
    const base = duplicateCurrent
      ? createDefaultFoundryPreset({
          ...draft,
          id: `foundry_${Date.now().toString(36)}`,
          name: `${draft.name} Copy`.slice(0, 48),
          isDefault: false,
        })
      : createDefaultFoundryPreset({
          id: `foundry_${Date.now().toString(36)}`,
          name: `Plate Study ${presets.length + 1}`,
          isDefault: false,
        });
    const updated = await saveFoundryPresetForAccount(uid, base);
    setPresets(updated);
    setDraft(base);
    setHasUnsavedEdits(false);
    showTempNotice('ok', duplicateCurrent ? 'Duplicated current plate preset.' : 'Created new Foundry plate preset.');
  };

  const handleDeletePreset = async (presetId: string) => {
    if (presets.length <= 1) {
      showTempNotice('err', 'At least one Foundry plate identity must remain on your account.');
      return;
    }
    const remaining = await deleteFoundryPresetForAccount(uid, presetId);
    setPresets(remaining);
    setDraft(remaining.find((p) => p.isDefault) || remaining[0]);
    setHasUnsavedEdits(false);
    showTempNotice('ok', 'Preset removed from your Foundry repertoire.');
  };

  const handleUploadMark = async (
    file: File | undefined,
    slot: 'primary' | 'secondary' | 'light' | 'dark'
  ) => {
    if (!file) return;
    setIsUploadingMark(slot);
    try {
      const url = await uploadFoundryImprintMark(uid, file, slot);
      patchDraft((prev) => ({
        ...prev,
        imprint: {
          ...prev.imprint,
          ...(slot === 'primary' ? { primaryLogoUrl: url } : {}),
          ...(slot === 'secondary' ? { secondaryLogoUrl: url } : {}),
          ...(slot === 'light' ? { lightVariantUrl: url } : {}),
          ...(slot === 'dark' ? { darkVariantUrl: url } : {}),
          displayOptions: {
            ...prev.imprint.displayOptions,
            showLogo: true,
          },
        },
      }));
      showTempNotice('ok', `Uploaded ${slot} imprint mark.`);
    } catch (err: any) {
      showTempNotice('err', err?.message || 'Imprint mark upload failed.');
    } finally {
      setIsUploadingMark(null);
    }
  };

  const handleUploadCustomMotif = async (file: File | undefined) => {
    if (!file) return;
    const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
    if (!isSvg) {
      showTempNotice('err', 'Custom Motif Cabinet uploads must be clean SVG vector files.');
      return;
    }
    if (file.size > 512 * 1024) {
      showTempNotice('err', 'Custom SVG motifs must be 512 KB or smaller.');
      return;
    }
    try {
      const raw = await file.text();
      const inner = extractSafeMotifInnerMarkup(raw);
      if (!inner) {
        showTempNotice('err', 'No valid SVG vector paths found in this file.');
        return;
      }
      const motif: FoundryMotifItem = {
        id: `motif_custom_${Date.now().toString(36)}`,
        name: file.name.replace(/\.svg$/i, '').slice(0, 32) || 'Custom Sigil',
        category: 'custom',
        svgInnerMarkup: inner,
        sourceKind: 'upload',
        createdAt: Date.now(),
      };
      const updated = await saveFoundryMotifForAccount(uid, motif);
      setCustomMotifs(updated);
      patchDraft((prev) => ({
        ...prev,
        surface: {
          ...prev.surface,
          activeMotifIds: Array.from(new Set([motif.id, ...prev.surface.activeMotifIds])).slice(0, 6),
        },
      }));
      showTempNotice('ok', `Added "${motif.name}" to your Motif Cabinet.`);
    } catch {
      showTempNotice('err', 'Could not parse uploaded SVG motif.');
    }
  };

  const handleImportMotifsFromPocketOrGraph = async () => {
    const pocketItems = getLocalPocket(uid);
    const extractPocketSvg = (item: any): string =>
      String(item?.mediaUrl || item?.data?.imageUrl || item?.data?.coverImageUrl || '');
    const visualSpecimens = pocketItems
      .filter((item) => extractPocketSvg(item).startsWith('data:image/svg+xml'))
      .slice(0, 3);

    const profileAny = profile as any;
    const tasteKeywords = [
      ...(profileAny?.tailorCalibration?.symbolicMotifs || []),
      ...(profileAny?.tasteVector?.archetypes || []),
    ].filter(Boolean);

    if (visualSpecimens.length === 0 && tasteKeywords.length === 0) {
      showTempNotice('err', 'No vector Pocket specimens or Aesthetic Dossier motifs found yet.');
      return;
    }

    let added = 0;
    let latestMotifs = customMotifs;

    for (const spec of visualSpecimens) {
      try {
        const decoded = decodeURIComponent(
          extractPocketSvg(spec).replace(/^data:image\/svg\+xml(;utf8)?,/i, '')
        );
        const inner = extractSafeMotifInnerMarkup(decoded);
        if (!inner) continue;
        const specAny = spec as any;
        const specTitle = String(
          specAny?.title ||
            specAny?.data?.zineTitle ||
            specAny?.data?.scriptHeadline ||
            specAny?.payload?.zineTitle ||
            'Pocket Specimen'
        );
        const item: FoundryMotifItem = {
          id: `motif_spec_${spec.id.slice(-10)}`,
          name: specTitle.slice(0, 28),
          category: 'specimen',
          svgInnerMarkup: inner,
          sourceKind: 'pocket',
          createdAt: Date.now(),
        };
        latestMotifs = await saveFoundryMotifForAccount(uid, item);
        added += 1;
      } catch {
        // Skip non-UTF8 SVG
      }
    }

    if (added === 0 && tasteKeywords.length > 0) {
      const label = String(tasteKeywords[0]).slice(0, 20).toUpperCase();
      const monogram = label.slice(0, 2);
      const item: FoundryMotifItem = {
        id: `motif_graph_${Date.now().toString(36)}`,
        name: `${label.slice(0, 18)} Crest`,
        category: 'sigil',
        svgInnerMarkup: `<circle cx="60" cy="60" r="42" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" stroke-width="0.8" stroke-dasharray="2 3"/><text x="60" y="68" text-anchor="middle" fill="currentColor" font-family="Georgia, serif" font-style="italic" font-size="24">${monogram.replace(/[<>&"']/g, '')}</text>`,
        sourceKind: 'taste_graph',
        createdAt: Date.now(),
      };
      latestMotifs = await saveFoundryMotifForAccount(uid, item);
      added = 1;
    }

    setCustomMotifs(latestMotifs);
    showTempNotice('ok', `Imported ${added} motif${added === 1 ? '' : 's'} into your Motif Cabinet.`);
  };

  const handleSyncFromTailorBrandKit = () => {
    const brand = (profile as any)?.tailorCalibration?.brandIdentity;
    if (!brand && !profile?.handle) {
      showTempNotice('err', 'No Tailor Brand Kit details configured yet.');
      return;
    }
    patchDraft((prev) => ({
      ...prev,
      imprint: {
        ...prev.imprint,
        primaryLogoUrl: brand?.logoUrl || prev.imprint.primaryLogoUrl,
        houseName: brand?.brandName || prev.imprint.houseName,
        publicHandleOverride: prev.imprint.publicHandleOverride || profile?.handle || '',
        displayOptions: {
          ...prev.imprint.displayOptions,
          showLogo: Boolean(brand?.logoUrl || prev.imprint.primaryLogoUrl),
          showHouseName: Boolean(brand?.brandName || prev.imprint.houseName),
          showHandle: true,
        },
      },
      surface: {
        ...prev.surface,
        accentHex: brand?.accentSwatch || prev.surface.accentHex,
      },
    }));
    showTempNotice('ok', 'Synced Tailor Brand Kit into draft (Tailor remains unchanged).');
  };

  const handleSyncChromaticTheme = (themeId: string) => {
    const chosen = chromaticThemes.find((t) => t.id === themeId);
    if (!chosen) return;
    patchDraft((prev) => ({
      ...prev,
      surface: {
        ...prev.surface,
        backgroundHex: chosen.roles.background || prev.surface.backgroundHex,
        inkHex: chosen.roles.foreground || chosen.roles.primary || prev.surface.inkHex,
        accentHex: chosen.roles.accent || prev.surface.accentHex,
        secondaryHex: chosen.roles.secondary || chosen.roles.neutral || prev.surface.secondaryHex,
        syncedChromaticThemeId: chosen.id,
        syncedChromaticThemeName: chosen.name,
      },
    }));
    showTempNotice('ok', `Applied Tailor Chromatic Theme "${chosen.name}" to plate surface.`);
  };

  const handleRestyleArchivePlates = async () => {
    setIsRestylingArchive(true);
    try {
      const zines = getLocalZines(uid);
      let updatedEditions = 0;
      let totalPlates = 0;
      for (const zine of zines) {
        const { updated, restyledCount } = restyleZineStandInPlatesWithFoundry(zine, draft, {
          accountHandle,
          motifCabinet: customMotifs,
        });
        if (restyledCount > 0) {
          saveZineLocally(updated, uid);
          await saveCompleteIssue({ ...updated, userId: uid }).catch(() => undefined);
          updatedEditions += 1;
          totalPlates += restyledCount;
        }
      }
      if (totalPlates === 0) {
        showTempNotice('ok', 'All saved editions already carry developed imagery.');
      } else {
        showTempNotice(
          'ok',
          `Restyled ${totalPlates} stand-in plate${totalPlates === 1 ? '' : 's'} across ${updatedEditions} edition${updatedEditions === 1 ? '' : 's'}.`
        );
      }
    } catch {
      showTempNotice('err', 'Could not restyle archive plates.');
    } finally {
      setIsRestylingArchive(false);
    }
  };

  const handleExportPlate = async (
    formatOverride?: FoundryExportFormat,
    scaleOverride?: FoundryExportScale
  ) => {
    const targetFormat = formatOverride || exportFormat;
    const targetScale = scaleOverride || exportScale;
    setIsExportingImage(true);
    try {
      // Recheck Mimi Mint rights server-side before exporting if a licensed component is attached
      if (activeMintSelection) {
        const preflight = await recheckMintRightsApi(
          {
            editionId: activeMintSelection.editionId,
            componentRevision: activeMintSelection.componentRevision,
            requestedScope: 'subscriberComposition',
            provider: 'mimi-foundry-renderer',
          },
          uid
        );
        if (!preflight.allowed) {
          showTempNotice('err', `Export blocked by rights check: ${preflight.reason}`);
          return;
        }
      }

      const result = await exportFoundryPlateHighResImage(
        stagePreset,
        {
          role: previewRole,
          title: previewSample.title,
          subtitle: previewSample.subtitle,
          actMarker: previewSample.actMarker,
          epigraph: previewSample.epigraph,
          pullQuote: previewSample.pullQuote,
          caption: previewSample.caption,
          marginalia: previewSample.marginalia,
          figureLabel: previewSample.figureLabel,
          plateNumber: previewSample.plateNumber,
          totalPlates: previewSample.totalPlates,
          folio: previewSample.folio,
          colophon: previewSample.colophon,
          keywords: previewSample.keywords,
          accountHandle,
          motifCabinet: customMotifs,
        },
        {
          format: targetFormat,
          scale: targetScale,
        }
      );

      let receiptSuffix = '';
      if (activeMintSelection) {
        try {
          const matchedEdition = mintEditions.find(
            (ed) =>
              ed.editionId === activeMintSelection.editionId ||
              ed.slug === activeMintSelection.editionId
          );
          const safeFormat: 'png' | 'webp' | 'jpeg' | 'svg' =
            result.format === 'svg' || result.format === 'webp' || result.format === 'jpeg'
              ? result.format
              : 'png';
          const receiptRes = await recordFoundryMintExportApi(
            {
              workspaceId: `ws_${uid}`,
              designId: stagePreset.id,
              materialRevisionId: mintExportRevisionId,
              exporterPlanTier:
                typeof (profile as { tier?: string } | null)?.tier === 'string'
                  ? String((profile as { tier?: string }).tier)
                  : 'atelier',
              exportFormat: safeFormat,
              manifestItems: [
                {
                  editionId: matchedEdition?.editionId || activeMintSelection.editionId,
                  componentId: matchedEdition?.componentId || 'oval-frame',
                  componentRevision: activeMintSelection.componentRevision,
                  placementCount: 1,
                  approvedByteDigest: matchedEdition?.approvedByteDigest || 'verified',
                },
              ],
            },
            uid
          );
          const units = receiptRes.receipts.reduce((sum, r) => sum + r.qualifyingUnits, 0);
          receiptSuffix = ` · Mint receipt logged (${units} pool unit${units === 1 ? '' : 's'})`;
        } catch {
          receiptSuffix = ' · Export completed (mint receipt sync pending)';
        }
      }

      showTempNotice(
        'ok',
        `Exported ${result.width} × ${result.height} ${result.format.toUpperCase()} (${result.filename})${receiptSuffix}.`
      );
    } catch (err: any) {
      showTempNotice('err', err?.message || 'Could not export high-resolution plate image.');
    } finally {
      setIsExportingImage(false);
    }
  };

  const handleApplyLayoutTemplate = (template: FoundryLayoutTemplate) => {
    setInspectedTemplate(null);
    patchDraft((prev) => template.applyPatch(prev));
    showTempNotice('ok', `Applied "${template.name}" ${template.category} template to live plate.`);
  };

  const handleStartCinematicZine = async (template?: FoundryLayoutTemplate) => {
    const prepared = template ? template.applyPatch(draft) : draft;
    setDraft(prepared);
    try {
      const next = await saveFoundryPresetForAccount(uid, prepared);
      setPresets(next);
      setHasUnsavedEdits(false);
      setStudioSessionFoundryPresetId(prepared.id);
    } catch {
      // Keep local draft active for session even if cloud save fails
      setStudioSessionFoundryPresetId(prepared.id);
    }
    if (onOpenStudio) {
      onOpenStudio();
    } else {
      showTempNotice('ok', `"${prepared.name}" is now active for your next Studio zine.`);
    }
  };

  const toggleActiveMotif = (motifId: string) => {
    patchDraft((prev) => {
      const exists = prev.surface.activeMotifIds.includes(motifId);
      return {
        ...prev,
        surface: {
          ...prev.surface,
          activeMotifIds: exists
            ? prev.surface.activeMotifIds.filter((id) => id !== motifId)
            : [...prev.surface.activeMotifIds, motifId].slice(0, 6),
        },
      };
    });
  };

  const updateSlot = (
    key: FoundryEditorialSlotKey,
    patch: Partial<{ mode: FoundrySlotMode; customText: string }>
  ) => {
    patchDraft((prev) => ({
      ...prev,
      composition: {
        ...prev.composition,
        slots: {
          ...prev.composition.slots,
          [key]: {
            ...prev.composition.slots[key],
            ...patch,
          },
        },
      },
    }));
  };

  const handleSaveEditableSvgMotif = async (payload: { name: string; svgMarkup: string }) => {
    const inner = extractSafeMotifInnerMarkup(payload.svgMarkup);
    if (!inner) {
      showTempNotice('err', 'Could not extract vector paths for the Motif Cabinet.');
      return;
    }
    const motif: FoundryMotifItem = {
      id: `motif_layers_${Date.now().toString(36)}`,
      name: payload.name.slice(0, 32) || 'Layered Motif',
      category: 'custom',
      svgInnerMarkup: inner,
      sourceKind: 'upload',
      createdAt: Date.now(),
    };
    const updated = await saveFoundryMotifForAccount(uid, motif);
    setCustomMotifs(updated);
    patchDraft((prev) => ({
      ...prev,
      surface: {
        ...prev.surface,
        activeMotifIds: Array.from(new Set([motif.id, ...prev.surface.activeMotifIds])).slice(0, 6),
      },
    }));
    showTempNotice('ok', `Saved "${motif.name}" to your Foundry Motif Cabinet.`);
  };

  const handleLoadEditableLayerAsArchiveDefault = async (
    payload: EditableLayerArchiveDefaultPayload
  ) => {
    const cleanPlate = sanitizeCustomLayeredPlate({
      kind: payload.kind,
      svgMarkup: payload.svgMarkup,
      rasterDataUrl: payload.rasterDataUrl,
      title: payload.title,
      prompt: payload.prompt,
      aspectRatio: payload.aspectRatio,
      overlayEditorialMeta: Boolean(payload.overlayEditorialMeta),
      updatedAt: Date.now(),
    });
    if (!cleanPlate) {
      showTempNotice('err', 'Could not prepare this editable-layer plate for the Archive Default.');
      return;
    }

    setIsSaving(true);
    try {
      const cleanName = (payload.title || 'Editable Layer Plate').trim().slice(0, 48);
      const reuseCurrent = hasCustomLayeredPlate(draft);
      const nextPreset = createDefaultFoundryPreset({
        ...draft,
        id: reuseCurrent ? draft.id : `foundry_layers_${Date.now().toString(36)}`,
        name: cleanName || 'Editable Layer Plate',
        isDefault: true,
        customLayeredPlate: cleanPlate,
        updatedAt: Date.now(),
      });

      const updated = await saveFoundryPresetForAccount(uid, nextPreset, { makeDefault: true });
      setPresets(updated);
      const saved = updated.find((p) => p.id === nextPreset.id) || nextPreset;
      setInspectedTemplate(null);
      setDraft(saved);
      setHasUnsavedEdits(false);
      setStudioSessionFoundryPresetId(saved.id);

      let restyledPlates = 0;
      let restyledEditions = 0;
      if (payload.restyleExistingArchive) {
        const zines = getLocalZines(uid);
        for (const zine of zines) {
          const { updated: restyledZine, restyledCount } = restyleZineStandInPlatesWithFoundry(
            zine,
            saved,
            {
              accountHandle,
              motifCabinet: customMotifs,
            }
          );
          if (restyledCount > 0) {
            saveZineLocally(restyledZine, uid);
            await saveCompleteIssue({ ...restyledZine, userId: uid }).catch(() => undefined);
            restyledEditions += 1;
            restyledPlates += restyledCount;
          }
        }
      }

      showTempNotice(
        'ok',
        restyledPlates > 0
          ? `"${saved.name}" is now your Archive Default and updated ${restyledPlates} stand-in plate${restyledPlates === 1 ? '' : 's'} across ${restyledEditions} edition${restyledEditions === 1 ? '' : 's'}.`
          : `"${saved.name}" is now loaded as your Archive Default for Studio and archive plates.`
      );
    } catch (err: any) {
      showTempNotice('err', err?.message || 'Could not save editable-layer plate as Archive Default.');
    } finally {
      setIsSaving(false);
    }
  };

  const WORKSPACE_TABS: Array<{ id: FoundryWorkspaceTab; index: string; label: string; icon: React.ReactNode }> = [
    { id: 'repertoire', index: '01', label: 'Repertoire', icon: <Layers size={14} /> },
    { id: 'composition', index: '02', label: 'Composition', icon: <Type size={14} /> },
    { id: 'imprint', index: '03', label: 'Imprint', icon: <Stamp size={14} /> },
    { id: 'surface', index: '04', label: 'Surface', icon: <Palette size={14} /> },
    { id: 'layers', index: '05', label: 'Editable Layers', icon: <Sparkles size={14} /> },
  ];

  return (
    <div
      data-testid="foundry-chamber"
      className="max-w-[1380px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 sm:pb-20 space-y-5 sm:space-y-6"
    >
      {/* Editorial Chamber Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-nous-border/70">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-nous-subtle">
            <span>Chamber</span>
            <span aria-hidden="true">/</span>
            <span>Foundry</span>
            <span aria-hidden="true">·</span>
            <span>Grounded Plate Identity</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl text-nous-text tracking-tight text-balance">
            The Foundry
          </h1>
          <p className="text-sm sm:text-[15px] text-nous-subtle leading-relaxed">
            Author, personalize, and save the architectural vector plates that populate your Mimi
            editions before optional image generation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
          {onOpenStudio && (
            <button
              type="button"
              onClick={onOpenStudio}
              className="min-h-[44px] sm:min-h-0 px-3.5 sm:px-4 py-2.5 rounded-xl border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900 text-xs font-medium text-nous-text hover:border-nous-text/50 transition-colors whitespace-nowrap cursor-pointer"
            >
              Return to Studio
            </button>
          )}
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSavePreset(false)}
            className="min-h-[44px] sm:min-h-0 px-3.5 sm:px-4 py-2.5 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-900 text-xs font-medium text-nous-text hover:border-[#0D7A53] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Save size={14} />
            <span>{isSaving ? 'Saving...' : 'Save Preset'}</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSavePreset(true)}
            className="min-h-[44px] sm:min-h-0 flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-[#0D7A53] hover:bg-[#0A6242] text-white text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Check size={14} />
            <span>Set as Account Default</span>
          </button>
        </div>
      </header>

      {/* Transient Confirmation / Error Notice */}
      {notice && (
        <div
          role="status"
          className={`px-4 py-3 rounded-2xl border text-xs sm:text-sm flex items-center justify-between gap-3 ${
            notice.kind === 'err'
              ? 'border-red-300 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 text-red-800 dark:text-red-200'
              : 'border-[#0D7A53]/35 bg-[#0D7A53]/8 text-nous-text'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-mono uppercase tracking-wider opacity-70 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Two-Column Studio Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[auto_1fr] gap-6 lg:gap-8 items-start">
        {/* LEFT COLUMN (ROW 1): Live Anatomical Plate Stage */}
        <aside className="lg:col-span-5 lg:col-start-1 lg:row-start-1 space-y-4">
          <div
            data-testid="foundry-live-plate-card"
            data-provenance-card="true"
            onClick={(e) => {
              if (isInteractiveCardClick(e.target)) return;
              setStageProvenanceExpanded((prev) => !prev);
            }}
            className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4"
          >
            {/* Stage Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="Preview plate role"
                className="inline-flex items-center p-1 rounded-xl bg-[#F2EDE6] dark:bg-stone-900 border border-nous-border/60"
              >
                {(['cover', 'interior', 'closing'] as FoundryPlateRole[]).map((role) => (
                  <button
                    key={role}
                    type="button"
                    role="tab"
                    aria-selected={previewRole === role}
                    onClick={() => setPreviewRole(role)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer ${
                      previewRole === role
                        ? 'bg-white dark:bg-stone-800 text-nous-text shadow-xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={showAnatomy}
                  onClick={() => setShowAnatomy((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    showAnatomy
                      ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                      : 'border-nous-border/70 text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  <Eye size={13} />
                  <span>Anatomy</span>
                </button>
                <button
                  type="button"
                  data-testid="foundry-quick-export-png-btn"
                  disabled={isExportingImage}
                  onClick={() => void handleExportPlate('png', 3)}
                  title="Export current plate as a high-resolution 2400 × 3000 PNG"
                  className="px-2.5 py-1.5 rounded-lg border border-nous-border/70 text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-55"
                >
                  {isExportingImage ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                  <span>{isExportingImage ? 'Exporting...' : 'Export PNG'}</span>
                </button>
              </div>
            </div>

            {/* Archival Plate Preview Frame */}
            <div className="rounded-2xl bg-[#EAE4DB] dark:bg-[#191816] p-4 sm:p-6 flex items-center justify-center border border-nous-border/50">
              <img
                src={previewSvgUri}
                alt={
                  inspectedTemplate
                    ? `Inspecting ${inspectedTemplate.name} ${inspectedTemplate.category} template on ${previewRole} plate`
                    : `Foundry live ${previewRole} plate preview for ${draft.name}`
                }
                referrerPolicy="no-referrer"
                className="w-full max-w-[380px] aspect-[4/5] object-contain shadow-md rounded-sm"
              />
            </div>

            {/* Live Non-Destructive Template Inspection Bar */}
            {inspectedTemplate && (
              <div
                data-testid="foundry-template-inspect-bar"
                className="rounded-xl border border-[#0D7A53]/45 bg-[#0D7A53]/8 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-300">
                    Inspecting {inspectedTemplate.category} template · Draft unchanged
                  </div>
                  <div className="text-xs font-medium text-nous-text truncate">
                    {inspectedTemplate.name} — {inspectedTemplate.specLine}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="foundry-inspect-dismiss-btn"
                    onClick={() => setInspectedTemplate(null)}
                    className="px-2.5 py-1.5 rounded-lg border border-nous-border/80 bg-white dark:bg-stone-900 text-[11px] font-medium text-nous-subtle hover:text-nous-text cursor-pointer whitespace-nowrap"
                  >
                    Exit Preview
                  </button>
                  <button
                    type="button"
                    data-testid="foundry-inspect-apply-btn"
                    onClick={() => handleApplyLayoutTemplate(inspectedTemplate)}
                    className="px-3 py-1.5 rounded-lg bg-[#0D7A53] hover:bg-[#0A6242] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Check size={12} />
                    <span>Apply to Plate</span>
                  </button>
                </div>
              </div>
            )}

            {/* Editable-Layer Archive Default Control Strip */}
            {!inspectedTemplate && hasCustomLayeredPlate(stagePreset) && stagePreset.customLayeredPlate && (
              <div
                data-testid="foundry-custom-layered-plate-bar"
                className="rounded-xl border border-[#0D7A53]/35 bg-[#0D7A53]/8 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-300">
                    Editable Layer Plate ·{' '}
                    {stagePreset.customLayeredPlate.kind === 'cutout_png'
                      ? 'Transparent Cutout'
                      : stagePreset.customLayeredPlate.kind === 'decomposed_composite'
                      ? 'Layer Stack'
                      : 'Layered SVG'}
                  </div>
                  <div className="text-xs font-medium text-nous-text truncate">
                    {stagePreset.customLayeredPlate.title || stagePreset.name}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="foundry-custom-layered-overlay-toggle"
                    aria-pressed={Boolean(stagePreset.customLayeredPlate.overlayEditorialMeta)}
                    onClick={() =>
                      patchDraft((prev) =>
                        prev.customLayeredPlate
                          ? {
                              ...prev,
                              customLayeredPlate: {
                                ...prev.customLayeredPlate,
                                overlayEditorialMeta: !prev.customLayeredPlate.overlayEditorialMeta,
                                updatedAt: Date.now(),
                              },
                            }
                          : prev
                      )
                    }
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                      stagePreset.customLayeredPlate.overlayEditorialMeta
                        ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                        : 'border-nous-border/80 bg-white dark:bg-stone-900 text-nous-text hover:border-[#0D7A53]'
                    }`}
                  >
                    {stagePreset.customLayeredPlate.overlayEditorialMeta
                      ? 'Editorial Overlay: On'
                      : 'Editorial Overlay: Off'}
                  </button>
                  <button
                    type="button"
                    data-testid="foundry-custom-layered-edit-btn"
                    onClick={() => setActiveTab('layers')}
                    className="px-2.5 py-1.5 rounded-lg border border-nous-border/80 bg-white dark:bg-stone-900 text-[11px] font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
                  >
                    Edit Layers
                  </button>
                  <button
                    type="button"
                    data-testid="foundry-custom-layered-detach-btn"
                    onClick={() => {
                      patchDraft((prev) => {
                        const next = { ...prev };
                        delete next.customLayeredPlate;
                        return next;
                      });
                      showTempNotice(
                        'ok',
                        'Detached editable-layer plate. Save preset to return to procedural Repertoire geometry.'
                      );
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-nous-border/80 bg-white dark:bg-stone-900 text-[11px] font-medium text-nous-subtle hover:text-nous-text cursor-pointer whitespace-nowrap"
                  >
                    Detach
                  </button>
                </div>
              </div>
            )}

            {/* Clean Unboxed Catalog Metadata Line (Zero Pills) */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-nous-subtle font-mono tabular-nums pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span>{exportFormat === 'svg' ? '800 × 1000 SVG' : `${800 * exportScale} × ${1000 * exportScale}`}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">
                  {hasCustomLayeredPlate(stagePreset) ? 'Editable Layers' : stagePreset.repertoire.archetype}
                </span>
                <span aria-hidden="true">·</span>
                <span>Contrast {contrastRatio.toFixed(1)}:1</span>
              </div>
              <span className="text-nous-text">
                {inspectedTemplate
                  ? 'Preview Mode'
                  : draft.isDefault
                  ? 'Account Default'
                  : hasUnsavedEdits
                  ? 'Unsaved edits'
                  : 'Saved preset'}
              </span>
            </div>

            {/* Dedicated High-Resolution Plate Export Bar */}
            <div
              data-testid="foundry-highres-export-bar"
              className="pt-3 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="Export image format"
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as FoundryExportFormat)}
                  className="px-2.5 py-1.5 rounded-lg border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900 text-xs font-mono text-nous-text focus:outline-none focus:border-[#0D7A53]"
                >
                  <option value="png">PNG (Lossless)</option>
                  <option value="webp">WebP (Crisp)</option>
                  <option value="jpeg">JPEG (Print)</option>
                  <option value="svg">SVG (Vector)</option>
                </select>
                {exportFormat !== 'svg' && (
                  <select
                    aria-label="Export resolution scale"
                    value={exportScale}
                    onChange={(e) => setExportScale(Number(e.target.value) as FoundryExportScale)}
                    className="px-2.5 py-1.5 rounded-lg border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900 text-xs font-mono tabular-nums text-nous-text focus:outline-none focus:border-[#0D7A53]"
                  >
                    <option value={3}>3× Hi-Res (2400×3000)</option>
                    <option value={2}>2× Studio (1600×2000)</option>
                  </select>
                )}
              </div>

              <button
                type="button"
                data-testid="foundry-export-image-btn"
                disabled={isExportingImage}
                onClick={() => void handleExportPlate()}
                className="px-3 py-1.5 rounded-lg bg-[#141413] dark:bg-[#F5F5F7] text-white dark:text-[#141413] hover:opacity-90 text-xs font-medium inline-flex items-center gap-1.5 transition-opacity whitespace-nowrap cursor-pointer disabled:opacity-55"
              >
                {isExportingImage ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
                <span>
                  {isExportingImage
                    ? 'Rendering...'
                    : exportFormat === 'svg'
                    ? 'Save Vector SVG'
                    : `Save ${exportFormat.toUpperCase()}`}
                </span>
              </button>
            </div>

            {/* Preset Switcher & Account Library */}
            <div className="pt-4 border-t border-nous-border/60 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="foundry-preset-select"
                  className="text-xs font-medium text-nous-subtle"
                >
                  Saved Plate Identities ({presets.length})
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCreatePreset(false)}
                    className="px-2.5 py-1 rounded-lg border border-nous-border/70 text-xs text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Plus size={12} />
                    <span>New</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCreatePreset(true)}
                    className="px-2.5 py-1 rounded-lg border border-nous-border/70 text-xs text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Copy size={12} />
                    <span>Duplicate</span>
                  </button>
                  {presets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeletePreset(draft.id)}
                      title="Delete selected preset"
                      className="p-1.5 rounded-lg border border-nous-border/70 text-nous-subtle hover:text-red-600 hover:border-red-300 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  id="foundry-preset-select"
                  value={draft.id}
                  onChange={(e) => {
                    const next = presets.find((p) => p.id === e.target.value);
                    if (next) {
                      setInspectedTemplate(null);
                      setDraft(next);
                      setHasUnsavedEdits(false);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900 text-xs font-medium text-nous-text focus:outline-none focus:border-[#0D7A53]"
                >
                  {presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.isDefault ? ' (Default)' : ''}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  aria-label="Preset name"
                  value={draft.name}
                  maxLength={48}
                  onChange={(e) => patchDraft((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Preset name"
                  className="w-full px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
                />
              </div>
            </div>

            {/* One-Click Non-Destructive Archive Restyling */}
            <div className="pt-4 border-t border-nous-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-nous-text">Apply to Existing Stand-In Plates</p>
                <p className="text-[11px] text-nous-subtle">
                  {archiveRestyleStats.plates > 0
                    ? `${archiveRestyleStats.plates} undeveloped plates across ${archiveRestyleStats.editions} saved editions. AI imagery stays untouched.`
                    : 'No undeveloped stand-in plates in your local archive right now.'}
                </p>
              </div>
              <button
                type="button"
                disabled={isRestylingArchive || archiveRestyleStats.plates === 0}
                onClick={handleRestyleArchivePlates}
                className="px-3.5 py-2 rounded-xl border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900 text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-45"
              >
                <RefreshCw size={13} className={isRestylingArchive ? 'animate-spin' : ''} />
                <span>{isRestylingArchive ? 'Restyling...' : 'Restyle Archive'}</span>
              </button>
            </div>

            {/* Active Mimi Mint Licensed Component Attribution & Export Receipt Control */}
            <div
              data-testid="foundry-mint-component-bar"
              className="pt-4 border-t border-nous-border/60 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-nous-text">
                  <ShieldCheck size={13} className="text-[#0D7A53]" />
                  <span>Licensed Mimi Mint Component</span>
                </div>
                <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
                  {activeMintSelection ? activeMintSelection.componentRevision : 'Optional'}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label="Licensed Mimi Mint component for export"
                  data-testid="foundry-mint-edition-select"
                  value={activeMintSelection?.editionId || ''}
                  onChange={(e) => {
                    const chosen = mintEditions.find((ed) => ed.editionId === e.target.value);
                    const next = chosen
                      ? { editionId: chosen.editionId, componentRevision: chosen.componentRevision }
                      : null;
                    setActiveMintSelection(next);
                    if (typeof window !== 'undefined') {
                      if (next) {
                        window.sessionStorage.setItem('mimi_active_mint_selection', JSON.stringify(next));
                      } else {
                        window.sessionStorage.removeItem('mimi_active_mint_selection');
                      }
                      window.dispatchEvent(new CustomEvent('mimi:mint-edition-selected', { detail: next }));
                    }
                  }}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900 text-[11px] font-mono text-nous-text"
                >
                  <option value="">None attached</option>
                  {mintEditions.map((ed) => (
                    <option key={ed.editionId} value={ed.editionId}>
                      {ed.editionLabel} ({ed.componentRevision})
                    </option>
                  ))}
                </select>
                {activeMintSelection && (
                  <input
                    type="text"
                    aria-label="Material revision ID"
                    value={mintExportRevisionId}
                    onChange={(e) => setMintExportRevisionId(e.target.value || 'rev_001')}
                    placeholder="rev_001"
                    className="w-full sm:w-28 px-2.5 py-1.5 rounded-lg border border-nous-border/80 bg-white dark:bg-stone-950 text-[11px] font-mono text-nous-text"
                  />
                )}
              </div>
              {activeMintSelection && (
                <p className="text-[10px] font-mono text-nous-subtle">
                  Rights are rechecked before export. Format switches and retries on the same
                  revision count at most once for pool allocation.
                </p>
              )}
            </div>

            {(() => {
              const archetypeMeta = FOUNDRY_ARCHETYPE_CATALOG.find(
                (item) => item.id === stagePreset.repertoire.archetype
              );
              const layerModeLabel = hasCustomLayeredPlate(stagePreset)
                ? stagePreset.customLayeredPlate?.kind === 'cutout_png'
                  ? 'Transparent Cutout Layer'
                  : stagePreset.customLayeredPlate?.kind === 'decomposed_composite'
                  ? 'Decomposed Layer Stack'
                  : 'Layered Vector SVG'
                : 'Procedural Repertoire Engine';
              const stageNotes = [
                {
                  heading: 'Architectural Rationale',
                  body:
                    archetypeMeta?.summary ||
                    `Active plate uses the ${stagePreset.repertoire.archetype} repertoire geometry for the ${previewRole} spread role.`,
                },
                ...(inspectedTemplate
                  ? [
                      {
                        heading: `Inspected Template · ${inspectedTemplate.name}`,
                        body: `${inspectedTemplate.subtitle} Specification: ${inspectedTemplate.specLine}.`,
                      },
                    ]
                  : []),
                {
                  heading: 'Surface & Print Specification',
                  body: `Typography register set to ${stagePreset.composition.typographyStyle.replace(/_/g, ' ')}, outer border ${stagePreset.repertoire.borderStyle.replace(/_/g, ' ')}, surface treatment ${stagePreset.surface.treatment.replace(/_/g, ' ')}, with ${contrastRatio.toFixed(1)}:1 foreground/paper contrast.`,
                },
              ];
              const stageProvenance = [
                { label: 'Plate Identity', value: stagePreset.name, accent: true },
                {
                  label: 'Status',
                  value: inspectedTemplate
                    ? 'Non-Destructive Preview'
                    : draft.isDefault
                    ? 'Account Default'
                    : hasUnsavedEdits
                    ? 'Working Draft (Unsaved)'
                    : 'Saved Preset',
                },
                { label: 'Preview Role', value: previewRole },
                { label: 'Engine Mode', value: layerModeLabel },
                { label: 'Archetype', value: archetypeMeta?.label || stagePreset.repertoire.archetype },
                {
                  label: 'Export Target',
                  value:
                    exportFormat === 'svg'
                      ? '800 × 1000 Vector SVG'
                      : `${800 * exportScale} × ${1000 * exportScale} ${exportFormat.toUpperCase()}`,
                },
                {
                  label: 'Motif Cabinet',
                  value: `${customMotifs.length} custom · ${BUILTIN_FOUNDRY_MOTIFS.length} archival`,
                },
              ];
              const stageSwatches = [
                stagePreset.surface.backgroundHex,
                stagePreset.surface.inkHex,
                stagePreset.surface.accentHex,
              ].filter(Boolean);

              return (
                <PorcelainProvenanceDrawer
                  eyebrow="FOUNDRY · PLATE PROVENANCE DOSSIER"
                  title={inspectedTemplate ? inspectedTemplate.name : stagePreset.name}
                  subtitle="Architectural plate specification, surface stock notes, and active preset provenance."
                  expanded={stageProvenanceExpanded}
                  onExpandedChange={setStageProvenanceExpanded}
                  notes={stageNotes}
                  provenance={stageProvenance}
                  paletteHexes={stageSwatches}
                  triggerHint={`${archetypeMeta?.label || stagePreset.repertoire.archetype} · ${contrastRatio.toFixed(1)}:1`}
                  testIdPrefix="foundry-stage-provenance"
                />
              );
            })()}
          </div>
        </aside>

        {/* RIGHT COLUMN: 5 Structured Workspaces aligned beside Active Plate */}
        <section className="lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:row-span-2 space-y-5 min-w-0">
          {/* 5-Workspace Segmented Navigation — Horizontal Swipe Strip on Mobile, 5-Col Grid on Tablet/Desktop */}
          <nav
            aria-label="Foundry workspaces"
            className="flex sm:grid sm:grid-cols-5 gap-1.5 p-1.5 rounded-2xl bg-[#F2EDE6] dark:bg-stone-900/90 border border-nous-border/70 overflow-x-auto no-scrollbar"
          >
            {WORKSPACE_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`foundry-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] sm:min-h-0 px-3 sm:px-2.5 py-2.5 rounded-xl text-xs font-medium transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-stone-800 text-nous-text shadow-xs'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-60">{tab.index}</span>
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* WORKSPACE 05: EDITABLE LAYERS STUDIO (NANO BANANA 3) */}
          {activeTab === 'layers' && (
            <Suspense
              fallback={
                <div className="porcelain-card rounded-3xl p-8 flex items-center justify-center gap-2 text-xs font-mono text-nous-subtle">
                  <Loader2 size={14} className="animate-spin" />
                  <span>Opening Editable Layers Studio…</span>
                </div>
              }
            >
              <EditableLayerStudio
                chromaticThemes={chromaticThemes}
                activeArchiveDefaultPlate={
                  draft.customLayeredPlate ||
                  presets.find((p) => p.isDefault)?.customLayeredPlate ||
                  null
                }
                activeArchiveDefaultName={
                  draft.customLayeredPlate
                    ? draft.name
                    : presets.find((p) => p.isDefault)?.name
                }
                archiveRestylableCount={archiveRestyleStats.plates}
                onSaveSvgToMotifCabinet={handleSaveEditableSvgMotif}
                onLoadAsArchiveDefault={handleLoadEditableLayerAsArchiveDefault}
                onOpenMembership={onOpenMembership}
              />
            </Suspense>
          )}

          {/* WORKSPACE 01: REPERTOIRE */}
          {activeTab === 'repertoire' && (
            <div className="porcelain-card rounded-3xl p-5 sm:p-7 space-y-6">
              <div className="space-y-1">
                <h2 className="font-serif text-2xl text-nous-text">01. Repertoire</h2>
                <p className="text-xs sm:text-sm text-nous-subtle">
                  Select a grounded architectural archetype and calibrate borders, dividers,
                  silhouettes, and breathing room.
                </p>
              </div>

              {/* 6 Structural Archetypes Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {FOUNDRY_ARCHETYPE_CATALOG.map((arch) => {
                  const selected = draft.repertoire.archetype === arch.id;
                  const thumbUri = renderFoundryPlateDataUri(
                    {
                      ...draft,
                      customLayeredPlate: undefined,
                      repertoire: { ...draft.repertoire, archetype: arch.id, cycleAcrossSpreads: false },
                    },
                    {
                      role: 'interior',
                      title: arch.label,
                      subtitle: '',
                      plateNumber: 1,
                      motifCabinet: customMotifs,
                    }
                  );
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      onClick={() =>
                        patchDraft((prev) => ({
                          ...prev,
                          repertoire: { ...prev.repertoire, archetype: arch.id },
                        }))
                      }
                      className={`text-left rounded-2xl p-3 border transition-colors cursor-pointer space-y-2.5 ${
                        selected
                          ? 'border-[#0D7A53] bg-[#0D7A53]/6'
                          : 'border-nous-border/70 bg-[#FAF8F5]/70 dark:bg-stone-900/60 hover:border-nous-text/40'
                      }`}
                    >
                      <img
                        src={thumbUri}
                        alt={`${arch.label} structural plate archetype`}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-[4/5] object-contain rounded-lg border border-nous-border/40"
                      />
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-nous-text">{arch.label}</span>
                          {selected && <Check size={13} className="text-[#0D7A53]" />}
                        </div>
                        <p className="text-[11px] text-nous-subtle leading-snug mt-0.5">
                          {arch.summary}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Structural Primitives & Framing Controls */}
              <div className="pt-5 border-t border-nous-border/60 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-nous-text">Outer Border Style</label>
                  <select
                    value={draft.repertoire.borderStyle}
                    onChange={(e) =>
                      patchDraft((prev) => ({
                        ...prev,
                        repertoire: {
                          ...prev.repertoire,
                          borderStyle: e.target.value as FoundryBorderStyle,
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                  >
                    <option value="hairline">Archival Hairline</option>
                    <option value="double">Double Museum Rule</option>
                    <option value="archival_frame">Nested Accent Frame</option>
                    <option value="none">Borderless Field</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-nous-text">Corner Treatment</label>
                  <select
                    value={draft.repertoire.cornerTreatment}
                    onChange={(e) =>
                      patchDraft((prev) => ({
                        ...prev,
                        repertoire: {
                          ...prev.repertoire,
                          cornerTreatment: e.target.value as FoundryCornerTreatment,
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                  >
                    <option value="none">Clean Corners</option>
                    <option value="brackets">Accent Crop Brackets</option>
                    <option value="registration">Print Registration Marks</option>
                    <option value="notches">Mitered Corner Notches</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-nous-text">Architectural Silhouette</label>
                  <select
                    value={draft.repertoire.architecturalSilhouette}
                    onChange={(e) =>
                      patchDraft((prev) => ({
                        ...prev,
                        repertoire: {
                          ...prev.repertoire,
                          architecturalSilhouette: e.target.value as FoundryArchitecturalSilhouette,
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                  >
                    <option value="none">Archetype Only</option>
                    <option value="arch">Vaulted Arch</option>
                    <option value="monolith">Central Monolith</option>
                    <option value="rotunda">Horizon Rotunda</option>
                    <option value="prism">Diamond Prism</option>
                  </select>
                </div>

                <div className="space-y-2.5 pt-1">
                  <label className="flex items-center justify-between gap-2 text-xs text-nous-text cursor-pointer">
                    <span>Auto-cycle archetypes across multi-act spreads</span>
                    <input
                      type="checkbox"
                      checked={draft.repertoire.cycleAcrossSpreads}
                      onChange={(e) =>
                        patchDraft((prev) => ({
                          ...prev,
                          repertoire: { ...prev.repertoire, cycleAcrossSpreads: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 text-xs text-nous-text cursor-pointer">
                    <span>Header & folio hairline dividers</span>
                    <input
                      type="checkbox"
                      checked={draft.repertoire.showDividers}
                      onChange={(e) =>
                        patchDraft((prev) => ({
                          ...prev,
                          repertoire: { ...prev.repertoire, showDividers: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-nous-text font-medium">Negative Space Scale</span>
                    <span className="font-mono tabular-nums text-nous-subtle">
                      {Math.round(draft.repertoire.negativeSpaceScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.82}
                    max={1.14}
                    step={0.02}
                    value={draft.repertoire.negativeSpaceScale}
                    onChange={(e) =>
                      patchDraft((prev) => ({
                        ...prev,
                        repertoire: { ...prev.repertoire, negativeSpaceScale: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#0D7A53]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-nous-text font-medium">Translucent Layer Density</span>
                    <span className="font-mono tabular-nums text-nous-subtle">
                      {Math.round(draft.repertoire.translucentLayerOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.04}
                    max={0.22}
                    step={0.01}
                    value={draft.repertoire.translucentLayerOpacity}
                    onChange={(e) =>
                      patchDraft((prev) => ({
                        ...prev,
                        repertoire: {
                          ...prev.repertoire,
                          translucentLayerOpacity: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-[#0D7A53]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* WORKSPACE 02: COMPOSITION */}
          {activeTab === 'composition' && (
            <div className="porcelain-card rounded-3xl p-5 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-serif text-2xl text-nous-text">02. Composition</h2>
                  <p className="text-xs sm:text-sm text-nous-subtle">
                    Bind typographic slots dynamically to each edition, write custom text, or hide
                    them—and configure publication metadata.
                  </p>
                </div>
                <div className="space-y-1 shrink-0">
                  <label className="block text-[11px] font-mono text-nous-subtle">
                    Typography Pairing
                  </label>
                  <select
                    value={draft.composition.typographyStyle}
                    onChange={(e) =>
                      patchDraft((prev) => ({
                        ...prev,
                        composition: {
                          ...prev.composition,
                          typographyStyle: e.target.value as FoundryTypographyStyle,
                        },
                      }))
                    }
                    className="px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                  >
                    <option value="editorial_serif">Editorial Italic Serif</option>
                    <option value="classical_roman">Classical Roman Serif</option>
                    <option value="modernist_grotesque">Modernist Sans</option>
                    <option value="archival_mono">Archival Monospace</option>
                  </select>
                </div>
              </div>

              {/* 12 Editorial Slots Matrix */}
              <div className="divide-y divide-nous-border/50 border-t border-b border-nous-border/60">
                {FOUNDRY_EDITORIAL_SLOT_LABELS.map((slotMeta) => {
                  const cfg = draft.composition.slots[slotMeta.key];
                  return (
                    <div key={slotMeta.key} className="py-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-medium text-nous-text">{slotMeta.label}</div>
                          <div className="text-[11px] text-nous-subtle">{slotMeta.hint}</div>
                        </div>

                        <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F2EDE6] dark:bg-stone-900 border border-nous-border/60">
                          {(['dynamic', 'custom', 'hidden'] as FoundrySlotMode[]).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => updateSlot(slotMeta.key, { mode })}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                                cfg.mode === mode
                                  ? 'bg-white dark:bg-stone-800 text-nous-text shadow-xs'
                                  : 'text-nous-subtle hover:text-nous-text'
                              }`}
                            >
                              {mode}
                            </button>
                          ))}
                        </div>
                      </div>

                      {cfg.mode === 'custom' && (
                        <input
                          type="text"
                          value={cfg.customText || ''}
                          onChange={(e) =>
                            updateSlot(slotMeta.key, { customText: e.target.value })
                          }
                          placeholder={`Custom ${slotMeta.label.toLowerCase()} text...`}
                          className="w-full px-3 py-1.5 rounded-lg border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Publication Metadata & Destination-Gated QR */}
              <div className="space-y-4">
                <div className="space-y-0.5">
                  <h3 className="font-serif text-lg text-nous-text">Publication Metadata</h3>
                  <p className="text-xs text-nous-subtle">
                    Optional accession details stamped directly onto the plate frame.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                    <span>Edition Label</span>
                    <input
                      type="checkbox"
                      checked={draft.metadata.showEditionNumber}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, showEditionNumber: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                    <span>Plate Number</span>
                    <input
                      type="checkbox"
                      checked={draft.metadata.showPlateNumber}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, showPlateNumber: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                    <span>Roman Numerals (I, II, III)</span>
                    <input
                      type="checkbox"
                      checked={draft.metadata.useRomanNumerals}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, useRomanNumerals: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                    <span>Date / Year</span>
                    <input
                      type="checkbox"
                      checked={draft.metadata.showDate}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, showDate: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                    <span>Serial Number</span>
                    <input
                      type="checkbox"
                      checked={draft.metadata.showSerialNumber}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, showSerialNumber: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                    <span>Author Attribution</span>
                    <input
                      type="checkbox"
                      checked={draft.metadata.showAuthorAttribution}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, showAuthorAttribution: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                    <span>Mimi Publication Identifier</span>
                    <input
                      type="checkbox"
                      checked={draft.metadata.showMimiId}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, showMimiId: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                    <span>DOI / External Reference</span>
                    <input
                      type="checkbox"
                      checked={draft.metadata.showDoiOrRef}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, showDoiOrRef: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                    <span>Source Attribution</span>
                    <input
                      type="checkbox"
                      checked={draft.metadata.showSourceAttribution}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, showSourceAttribution: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                    <span>Publisher&apos;s Imprint</span>
                    <input
                      type="checkbox"
                      checked={draft.metadata.showPublisherImprint}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, showPublisherImprint: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                    <span>Plate / Image Disclosure</span>
                    <input
                      type="checkbox"
                      checked={draft.metadata.showGeneratedDisclosure}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, showGeneratedDisclosure: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 py-1.5 cursor-pointer">
                    <span>Published Edition QR Code</span>
                    <input
                      type="checkbox"
                      checked={draft.metadata.showQrCode}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, showQrCode: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                  </label>
                </div>

                {/* Contextual Metadata Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {draft.metadata.showEditionNumber && (
                    <input
                      type="text"
                      value={draft.metadata.editionLabel}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, editionLabel: e.target.value },
                        }))
                      }
                      placeholder="Edition label (e.g. STUDIO EDITION)"
                      className="px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                    />
                  )}
                  {draft.metadata.showDate && (
                    <div className="flex gap-2">
                      <select
                        value={draft.metadata.dateFormat}
                        onChange={(e) =>
                          patchDraft((p) => ({
                            ...p,
                            metadata: {
                              ...p.metadata,
                              dateFormat: e.target.value as 'year' | 'iso' | 'editorial',
                            },
                          }))
                        }
                        className="px-2.5 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                      >
                        <option value="year">Year</option>
                        <option value="editorial">Month Year</option>
                        <option value="iso">ISO Date</option>
                      </select>
                      <input
                        type="text"
                        value={draft.metadata.originalDateOverride || ''}
                        onChange={(e) =>
                          patchDraft((p) => ({
                            ...p,
                            metadata: { ...p.metadata, originalDateOverride: e.target.value },
                          }))
                        }
                        placeholder="Optional original date"
                        className="flex-1 px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                      />
                    </div>
                  )}
                  {draft.metadata.showSerialNumber && (
                    <input
                      type="text"
                      value={draft.metadata.customSerial || ''}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, customSerial: e.target.value },
                        }))
                      }
                      placeholder="Custom serial (leave blank for auto)"
                      className="px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                    />
                  )}
                  {draft.metadata.showDoiOrRef && (
                    <input
                      type="text"
                      value={draft.metadata.doiOrRef || ''}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, doiOrRef: e.target.value },
                        }))
                      }
                      placeholder="DOI or archival reference"
                      className="px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                    />
                  )}
                  {draft.metadata.showSourceAttribution && (
                    <input
                      type="text"
                      value={draft.metadata.sourceAttributionText || ''}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, sourceAttributionText: e.target.value },
                        }))
                      }
                      placeholder="Source attribution line"
                      className="px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                    />
                  )}
                  {draft.metadata.showPublisherImprint && (
                    <input
                      type="text"
                      value={draft.metadata.publisherImprintText || ''}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, publisherImprintText: e.target.value },
                        }))
                      }
                      placeholder="Publisher imprint line"
                      className="px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                    />
                  )}
                  {draft.metadata.showGeneratedDisclosure && (
                    <input
                      type="text"
                      value={draft.metadata.disclosureText}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          metadata: { ...p.metadata, disclosureText: e.target.value },
                        }))
                      }
                      placeholder="Disclosure label"
                      className="px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                    />
                  )}
                </div>

                {draft.metadata.showQrCode && (
                  <p className="text-[11px] text-nous-subtle">
                    QR codes remain inactive in unpublished drafts and automatically become
                    scannable once the edition has a live public or unlisted publishing URL.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* WORKSPACE 03: IMPRINT */}
          {activeTab === 'imprint' && (
            <div className="porcelain-card rounded-3xl p-5 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-serif text-2xl text-nous-text">03. Imprint & Signature</h2>
                  <p className="text-xs sm:text-sm text-nous-subtle">
                    Upload logotypes, monograms, or light/dark marks and configure public
                    attribution independently of your private account identity.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSyncFromTailorBrandKit}
                  className="px-3.5 py-2 rounded-xl border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900 text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
                >
                  <Sparkles size={13} />
                  <span>Sync from Tailor Brand Kit</span>
                </button>
              </div>

              {/* Contextual Imprint Layout Thumbnail Preview Strip */}
              <FoundryTemplateGallery
                currentDraft={draft}
                previewRole={previewRole}
                accountHandle={accountHandle}
                customMotifs={customMotifs}
                inspectedTemplateId={inspectedTemplate?.id || null}
                onInspectTemplate={setInspectedTemplate}
                onApplyTemplate={handleApplyLayoutTemplate}
                lockedCategory="imprint"
                compact
              />

              {/* Logo & Variant Uploaders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    { slot: 'primary', label: 'Primary Mark', url: draft.imprint.primaryLogoUrl },
                    { slot: 'secondary', label: 'Secondary Mark', url: draft.imprint.secondaryLogoUrl },
                    { slot: 'light', label: 'Light-Surface Variant', url: draft.imprint.lightVariantUrl },
                    { slot: 'dark', label: 'Dark-Surface Variant', url: draft.imprint.darkVariantUrl },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.slot}
                    className="rounded-2xl border border-nous-border/70 bg-[#FAF8F5]/70 dark:bg-stone-900/50 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl border border-nous-border/60 bg-white dark:bg-stone-950 flex items-center justify-center overflow-hidden shrink-0">
                        {item.url ? (
                          <img
                            src={item.url}
                            alt={item.label}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 object-contain"
                          />
                        ) : (
                          <Stamp size={16} className="text-nous-subtle opacity-60" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-nous-text truncate">
                          {item.label}
                        </div>
                        <div className="text-[11px] text-nous-subtle">SVG · PNG · WEBP</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <label className="px-2.5 py-1.5 rounded-lg border border-nous-border/80 bg-white dark:bg-stone-950 text-[11px] font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer inline-flex items-center gap-1">
                        <Upload size={12} />
                        <span>{isUploadingMark === item.slot ? '...' : 'Upload'}</span>
                        <input
                          type="file"
                          accept=".svg,image/svg+xml,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => {
                            void handleUploadMark(e.target.files?.[0], item.slot);
                            e.currentTarget.value = '';
                          }}
                        />
                      </label>
                      {item.url && (
                        <button
                          type="button"
                          onClick={() =>
                            patchDraft((p) => ({
                              ...p,
                              imprint: {
                                ...p.imprint,
                                ...(item.slot === 'primary' ? { primaryLogoUrl: undefined } : {}),
                                ...(item.slot === 'secondary' ? { secondaryLogoUrl: undefined } : {}),
                                ...(item.slot === 'light' ? { lightVariantUrl: undefined } : {}),
                                ...(item.slot === 'dark' ? { darkVariantUrl: undefined } : {}),
                              },
                            }))
                          }
                          title={`Clear ${item.label}`}
                          className="p-1.5 rounded-lg text-nous-subtle hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Placement, Scale, Opacity & Treatment */}
              <div className="pt-5 border-t border-nous-border/60 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-nous-text">Anchor Position</label>
                  <select
                    value={draft.imprint.positionPreset}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        imprint: {
                          ...p.imprint,
                          positionPreset: e.target.value as FoundryLogoPositionPreset,
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                  >
                    {LOGO_POSITIONS.map((pos) => (
                      <option key={pos.id} value={pos.id}>
                        {pos.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-nous-text">Visual Treatment</label>
                  <select
                    value={draft.imprint.treatment}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        imprint: { ...p.imprint, treatment: e.target.value as FoundryLogoTreatment },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                  >
                    <option value="original">Original Color</option>
                    <option value="monochrome">Monochromatic</option>
                    <option value="silhouette">Plate-Ink Silhouette</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Relative Size</span>
                    <span className="font-mono tabular-nums text-nous-subtle">
                      {Math.round(draft.imprint.scale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2}
                    step={0.05}
                    value={draft.imprint.scale}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        imprint: { ...p.imprint, scale: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#0D7A53]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Opacity</span>
                    <span className="font-mono tabular-nums text-nous-subtle">
                      {Math.round(draft.imprint.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.15}
                    max={1}
                    step={0.05}
                    value={draft.imprint.opacity}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        imprint: { ...p.imprint, opacity: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#0D7A53]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Horizontal Nudge</span>
                    <span className="font-mono tabular-nums text-nous-subtle">
                      {draft.imprint.offsetX}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-80}
                    max={80}
                    step={4}
                    value={draft.imprint.offsetX}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        imprint: { ...p.imprint, offsetX: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#0D7A53]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>Vertical Nudge</span>
                    <span className="font-mono tabular-nums text-nous-subtle">
                      {draft.imprint.offsetY}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-80}
                    max={80}
                    step={4}
                    value={draft.imprint.offsetY}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        imprint: { ...p.imprint, offsetY: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#0D7A53]"
                  />
                </div>
              </div>

              {/* Plate-Role Visibility Controls */}
              <div className="pt-5 border-t border-nous-border/60 space-y-2.5 text-xs">
                <div className="font-medium text-nous-text">Plate Visibility Rules</div>
                <div className="flex flex-wrap items-center gap-5">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.imprint.repeatAllPlates}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          imprint: { ...p.imprint, repeatAllPlates: e.target.checked },
                        }))
                      }
                      className="accent-[#0D7A53] w-4 h-4"
                    />
                    <span>Repeat across every plate</span>
                  </label>
                  {(['cover', 'interior', 'closing'] as FoundryPlateRole[]).map((role) => (
                    <label key={role} className="inline-flex items-center gap-2 capitalize cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.imprint.visibility[role]}
                        onChange={(e) =>
                          patchDraft((p) => ({
                            ...p,
                            imprint: {
                              ...p.imprint,
                              visibility: { ...p.imprint.visibility, [role]: e.target.checked },
                            },
                          }))
                        }
                        className="accent-[#0D7A53] w-4 h-4"
                      />
                      <span>{role}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Public Identity & Attribution Fields */}
              <div className="pt-5 border-t border-nous-border/60 space-y-4">
                <div className="space-y-0.5">
                  <h3 className="font-serif text-lg text-nous-text">Identity Display Options</h3>
                  <p className="text-xs text-nous-subtle">
                    Public handle and pseudonym stay independent of your private Mimi account credentials.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  {(
                    [
                      ['showLogo', 'Logo / Mark'],
                      ['showHandle', 'Public Handle'],
                      ['showCreatorName', 'Creator Name'],
                      ['showHouseName', 'House / Publication'],
                      ['showWebsite', 'Website'],
                      ['showCopyright', 'Copyright Line'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.imprint.displayOptions[key]}
                        onChange={(e) =>
                          patchDraft((p) => ({
                            ...p,
                            imprint: {
                              ...p.imprint,
                              displayOptions: {
                                ...p.imprint.displayOptions,
                                [key]: e.target.checked,
                              },
                            },
                          }))
                        }
                        className="accent-[#0D7A53] w-4 h-4"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={draft.imprint.publicHandleOverride || ''}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        imprint: { ...p.imprint, publicHandleOverride: e.target.value },
                      }))
                    }
                    placeholder={`Public handle (defaults to @${accountHandle.replace(/^@+/, '')})`}
                    className="px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                  />
                  <input
                    type="text"
                    value={draft.imprint.creatorName || ''}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        imprint: { ...p.imprint, creatorName: e.target.value },
                      }))
                    }
                    placeholder="Custom creator name or pseudonym"
                    className="px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                  />
                  <input
                    type="text"
                    value={draft.imprint.houseName || ''}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        imprint: { ...p.imprint, houseName: e.target.value },
                      }))
                    }
                    placeholder="Publication or house name"
                    className="px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                  />
                  <input
                    type="text"
                    value={draft.imprint.website || ''}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        imprint: { ...p.imprint, website: e.target.value },
                      }))
                    }
                    placeholder="Website address (e.g. mimi.you)"
                    className="px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                  />
                  <input
                    type="text"
                    value={draft.imprint.copyrightLine || ''}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        imprint: { ...p.imprint, copyrightLine: e.target.value },
                      }))
                    }
                    placeholder="Copyright or attribution line"
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                  />
                </div>
              </div>
            </div>
          )}

          {/* WORKSPACE 04: SURFACE */}
          {activeTab === 'surface' && (
            <div className="porcelain-card rounded-3xl p-5 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-serif text-2xl text-nous-text">04. Surface & Motif Cabinet</h2>
                  <p className="text-xs sm:text-sm text-nous-subtle">
                    Calibrate chromatics, procedural paper or optical treatments, and symbolic
                    motifs drawn onto grounded plates.
                  </p>
                </div>

                {chromaticThemes.length > 0 && (
                  <div className="space-y-1 shrink-0">
                    <label className="block text-[11px] font-mono text-nous-subtle">
                      Sync Tailor Chromatic Theme
                    </label>
                    <select
                      value={draft.surface.syncedChromaticThemeId || ''}
                      onChange={(e) => {
                        if (e.target.value) handleSyncChromaticTheme(e.target.value);
                      }}
                      className="px-3 py-2 rounded-xl border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900 text-xs text-nous-text"
                    >
                      <option value="">Choose Tailor theme...</option>
                      {chromaticThemes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Contextual Surface Stock Thumbnail Preview Strip */}
              <FoundryTemplateGallery
                currentDraft={draft}
                previewRole={previewRole}
                accountHandle={accountHandle}
                customMotifs={customMotifs}
                inspectedTemplateId={inspectedTemplate?.id || null}
                onInspectTemplate={setInspectedTemplate}
                onApplyTemplate={handleApplyLayoutTemplate}
                lockedCategory="surface"
                compact
              />

              {/* Chromatic Swatches */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    ['backgroundHex', 'Ground'],
                    ['inkHex', 'Primary Ink'],
                    ['accentHex', 'Accent'],
                    ['secondaryHex', 'Secondary'],
                  ] as const
                ).map(([field, label]) => (
                  <label
                    key={field}
                    className="rounded-2xl border border-nous-border/70 bg-[#FAF8F5]/70 dark:bg-stone-900/50 p-3 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-nous-text">{label}</div>
                      <div className="text-[10px] font-mono uppercase text-nous-subtle">
                        {draft.surface[field]}
                      </div>
                    </div>
                    <input
                      type="color"
                      value={draft.surface[field]}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          surface: {
                            ...p.surface,
                            [field]: e.target.value.toUpperCase(),
                            syncedChromaticThemeId: undefined,
                          },
                        }))
                      }
                      className="w-7 h-7 rounded-lg border border-nous-border bg-transparent cursor-pointer shrink-0"
                    />
                  </label>
                ))}
              </div>

              {/* Material & Surface Treatments */}
              <div className="pt-5 border-t border-nous-border/60 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-lg text-nous-text">Material & Surface Finish</h3>
                    <p className="text-xs text-nous-subtle">
                      Procedural tactile and optical textures rendered directly in SVG.
                    </p>
                  </div>
                  <div className="w-44 space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span>Intensity</span>
                      <span className="font-mono tabular-nums text-nous-subtle">
                        {Math.round(draft.surface.intensity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={draft.surface.intensity}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          surface: { ...p.surface, intensity: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#0D7A53]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {FOUNDRY_SURFACE_CATALOG.map((item) => {
                    const active = draft.surface.treatment === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          patchDraft((p) => ({
                            ...p,
                            surface: { ...p.surface, treatment: item.id as FoundrySurfaceTreatment },
                          }))
                        }
                        className={`px-3 py-2 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                          active
                            ? 'border-[#0D7A53] bg-[#0D7A53] text-white font-medium'
                            : 'border-nous-border/70 bg-white dark:bg-stone-950 text-nous-text hover:border-nous-text/40'
                        }`}
                      >
                        <div className="truncate">{item.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Symbolic & Semiotic Motif Cabinet */}
              <div className="pt-5 border-t border-nous-border/60 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-lg text-nous-text">Motif Cabinet</h3>
                    <p className="text-xs text-nous-subtle">
                      Select up to 6 symbolic emblems, upload custom SVGs, or draw from saved
                      Pocket specimens and Aesthetic Dossier motifs.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => customMotifInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs font-medium text-nous-text hover:border-[#0D7A53] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Upload size={12} />
                      <span>Upload SVG</span>
                    </button>
                    <input
                      ref={customMotifInputRef}
                      type="file"
                      accept=".svg,image/svg+xml"
                      className="sr-only"
                      onChange={(e) => {
                        void handleUploadCustomMotif(e.target.files?.[0]);
                        e.currentTarget.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleImportMotifsFromPocketOrGraph}
                      className="px-3 py-1.5 rounded-xl border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900 text-xs font-medium text-nous-text hover:border-[#0D7A53] whitespace-nowrap cursor-pointer"
                    >
                      Draw from Pocket / Graph
                    </button>
                  </div>
                </div>

                {/* Category Filter Bar */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      'all',
                      'sigil',
                      'celestial',
                      'botanical',
                      'constellation',
                      'seal',
                      'geometric',
                      'custom',
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setMotifFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                        motifFilter === cat
                          ? 'bg-nous-text text-white dark:bg-white dark:text-black'
                          : 'bg-[#F2EDE6] dark:bg-stone-900 text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Motif Grid */}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {filteredMotifs.map((motif) => {
                    const active = draft.surface.activeMotifIds.includes(motif.id);
                    const isCustom = motif.sourceKind !== 'builtin';
                    return (
                      <div
                        key={motif.id}
                        className={`relative rounded-2xl border p-2.5 transition-colors ${
                          active
                            ? 'border-[#0D7A53] bg-[#0D7A53]/8'
                            : 'border-nous-border/70 bg-white dark:bg-stone-950 hover:border-nous-text/40'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleActiveMotif(motif.id)}
                          className="w-full text-center space-y-1.5 cursor-pointer"
                        >
                          <div className="w-12 h-12 mx-auto text-nous-text flex items-center justify-center">
                            <svg
                              viewBox="0 0 120 120"
                              className="w-11 h-11"
                              dangerouslySetInnerHTML={{ __html: motif.svgInnerMarkup }}
                            />
                          </div>
                          <div className="text-[11px] font-medium text-nous-text truncate">
                            {motif.name}
                          </div>
                        </button>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={async () => {
                              const next = await deleteFoundryMotifForAccount(uid, motif.id);
                              setCustomMotifs(next);
                              if (active) toggleActiveMotif(motif.id);
                            }}
                            title="Remove custom motif"
                            className="absolute top-1.5 right-1.5 p-1 rounded-md text-nous-subtle hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Motif Placement, Scale & Opacity */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-nous-text">Placement</label>
                    <select
                      value={draft.surface.motifPlacement}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          surface: {
                            ...p.surface,
                            motifPlacement: e.target.value as FoundryMotifPlacement,
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950 text-xs text-nous-text"
                    >
                      <option value="watermark_center">Center Watermark</option>
                      <option value="header_crest">Header Crest</option>
                      <option value="corner_seal">Corner Seal</option>
                      <option value="marginalia_accent">Marginalia Accent</option>
                      <option value="auto_rotate">Auto-Rotate per Act</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span>Motif Scale</span>
                      <span className="font-mono tabular-nums text-nous-subtle">
                        {Math.round(draft.surface.motifScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.8}
                      step={0.05}
                      value={draft.surface.motifScale}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          surface: { ...p.surface, motifScale: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#0D7A53]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span>Motif Opacity</span>
                      <span className="font-mono tabular-nums text-nous-subtle">
                        {Math.round(draft.surface.motifOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.08}
                      max={0.85}
                      step={0.03}
                      value={draft.surface.motifOpacity}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          surface: { ...p.surface, motifOpacity: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#0D7A53]"
                    />
                  </div>
                </div>
              </div>

              {/* Quiet Reset Row */}
              <div className="pt-4 border-t border-nous-border/50 flex items-center justify-between">
                <span className="text-[11px] text-nous-subtle">
                  Changes preview live and persist when you click Save Preset or Set as Account Default.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const fresh = createDefaultFoundryPreset({
                      id: draft.id,
                      name: draft.name,
                      isDefault: draft.isDefault,
                    });
                    setDraft(fresh);
                    setHasUnsavedEdits(true);
                  }}
                  className="text-xs text-nous-subtle hover:text-nous-text inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw size={12} />
                  <span>Reset Defaults</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* LEFT COLUMN (ROW 2 ON DESKTOP): Visual Preview Gallery directly beneath Active Plate */}
        {activeTab !== 'layers' && (
          <div className="lg:col-span-5 lg:col-start-1 lg:row-start-2 min-w-0">
            <FoundryTemplateGallery
              currentDraft={draft}
              previewRole={previewRole}
              accountHandle={accountHandle}
              customMotifs={customMotifs}
              inspectedTemplateId={inspectedTemplate?.id || null}
              onInspectTemplate={setInspectedTemplate}
              onApplyTemplate={handleApplyLayoutTemplate}
              onStartCinematicZine={(tpl) => void handleStartCinematicZine(tpl)}
              railLayout
            />
          </div>
        )}
      </div>
    </div>
  );
};

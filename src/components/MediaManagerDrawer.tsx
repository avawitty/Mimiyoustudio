import React, { useRef, useState } from 'react';
import {
  StudioMediaItem,
  MediaRole,
  EditorialUsageRole,
  AccessionCommentaryType,
  SemioticTouchpointKind,
  SemioticPillarTag,
  SpecimenRecord,
  WardrobeItem,
} from '../types';
import {
  Upload,
  Image as ImageIcon,
  Music,
  Video,
  X,
  Trash2,
  Check,
  Copy,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Bookmark,
  Link2,
  Shirt,
  Box,
  ShieldCheck,
} from 'lucide-react';
import { computeCryptographicLedger, formatStarTag } from '../utils/starTagLedger';

interface MediaManagerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mediaItems: StudioMediaItem[];
  onAddMedia: (item: StudioMediaItem) => void;
  onRemoveMedia: (id: string) => void;
  onUpdateRole: (id: string, role: MediaRole) => void;
  onUpdateItem?: (id: string, patch: Partial<StudioMediaItem>) => void;
  collectiveThesis?: string;
  onChangeCollectiveThesis?: (thesis: string) => void;
  onSaveTouchpointToCabinet?: (item: StudioMediaItem) => void;
  wardrobeItems?: WardrobeItem[];
  cabinetSpecimens?: SpecimenRecord[];
}

const EDITORIAL_ROLE_OPTIONS: { id: EditorialUsageRole; label: string; desc: string }[] = [
  { id: 'facade', label: 'Façade Cover', desc: 'Hero cover image of the zine' },
  { id: 'plate', label: 'Spread Plate', desc: 'Internal editorial act spread' },
  { id: 'reference', label: 'Reference Archive', desc: 'Visual & contextual reference' },
];

const COMMENTARY_TYPE_OPTIONS: { id: AccessionCommentaryType; label: string }[] = [
  { id: 'evidence', label: 'Analytical Evidence' },
  { id: 'commentary', label: 'Direct Commentary' },
  { id: 'narration', label: 'Spoken / Written Narration' },
];

const PILLAR_TAGS: SemioticPillarTag[] = ['Materiality', 'Desire', 'Reference'];

export const MediaManagerDrawer: React.FC<MediaManagerDrawerProps> = ({
  isOpen,
  onClose,
  mediaItems,
  onAddMedia,
  onRemoveMedia,
  onUpdateRole,
  onUpdateItem,
  collectiveThesis = '',
  onChangeCollectiveThesis,
  onSaveTouchpointToCabinet,
  wardrobeItems = [],
  cabinetSpecimens = [],
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(
    mediaItems[0]?.id || null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedCabinetIds, setSavedCabinetIds] = useState<Record<string, boolean>>({});
  const [showImportLibrary, setShowImportLibrary] = useState(false);

  if (!isOpen) return null;

  const activeExpandedId =
    expandedItemId && mediaItems.some((m) => m.id === expandedItemId)
      ? expandedItemId
      : mediaItems[0]?.id || null;

  const patchItem = (id: string, patch: Partial<StudioMediaItem>) => {
    if (onUpdateItem) {
      onUpdateItem(id, patch);
    } else if (patch.role) {
      onUpdateRole(id, patch.role);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file, idx) => {
      let type: 'image' | 'audio' | 'video' = 'image';
      if (file.type.startsWith('audio/')) type = 'audio';
      else if (file.type.startsWith('video/')) type = 'video';

      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        const base64Data = result.split(',')[1] || '';
        const url =
          type === 'image' && result.startsWith('data:image/')
            ? result
            : URL.createObjectURL(file);

        const hasFacade = mediaItems.some(
          (m) => m.role === 'facade' || m.editorialRoles?.includes('facade')
        );
        const role: MediaRole =
          type === 'audio'
            ? 'audio_memo'
            : type === 'image' && !hasFacade && idx === 0
            ? 'facade'
            : 'plate';

        const editorialRoles: EditorialUsageRole[] =
          role === 'facade'
            ? ['facade', 'reference']
            : type === 'audio'
            ? ['reference']
            : ['plate'];

        const nextOrder = mediaItems.length + idx + 1;
        const accessionCode = `ACC.${String(nextOrder).padStart(3, '0')}`;

        const newItem: StudioMediaItem = {
          id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          accessionCode,
          type,
          url,
          data: base64Data,
          mimeType:
            file.type ||
            (type === 'image'
              ? 'image/png'
              : type === 'audio'
              ? 'audio/mp3'
              : 'video/mp4'),
          role,
          editorialRoles,
          targetSection: role === 'facade' ? 'cover' : undefined,
          commentaryType: type === 'audio' ? 'narration' : 'evidence',
          subjectContext: file.name.replace(/\.[^/.]+$/, ''),
          userCommentary: '',
          permissions: {
            analyze: true,
            publish: type !== 'audio',
            transform: false,
          },
          name: file.name,
          timestamp: Date.now(),
        };

        onAddMedia(newItem);
        setExpandedItemId(newItem.id);
      };
      reader.readAsDataURL(file);
    });

    e.target.value = '';
  };

  const handleImportFromLibrary = (source: {
    id: string;
    title: string;
    subtitle: string;
    imageUrl: string;
    starTag?: string;
    kind: 'wardrobe' | 'cabinet';
  }) => {
    const nextOrder = mediaItems.length + 1;
    const accessionCode = `ACC.${String(nextOrder).padStart(3, '0')}`;
    const hasFacade = mediaItems.some(
      (m) => m.role === 'facade' || m.editorialRoles?.includes('facade')
    );
    const role: MediaRole = !hasFacade ? 'facade' : 'plate';

    const newItem: StudioMediaItem = {
      id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      accessionCode,
      name: `${source.title}.jpg`,
      type: 'image',
      role,
      editorialRoles: role === 'facade' ? ['facade', 'reference'] : ['plate', 'reference'],
      commentaryType: 'evidence',
      subjectContext: `${source.title} · ${source.subtitle}`,
      userCommentary: '',
      linkedObjectId: source.id,
      starTag: source.starTag || formatStarTag(source.title),
      touchpoint: {
        label: source.title,
        kind: source.kind === 'wardrobe' ? 'product' : 'cultural',
        pillarTags: ['Materiality', 'Reference'],
        annotation: source.subtitle,
        commercialRelationship: source.kind === 'wardrobe' ? 'owned' : 'independent',
      },
      permissions: {
        analyze: true,
        publish: true,
        transform: false,
      },
      data: '',
      mimeType: 'image/jpeg',
      url: source.imageUrl,
      timestamp: Date.now(),
    };
    onAddMedia(newItem);
    setExpandedItemId(newItem.id);
    setShowImportLibrary(false);
  };

  const toggleEditorialRole = (item: StudioMediaItem, targetRole: EditorialUsageRole) => {
    const currentRoles: EditorialUsageRole[] =
      item.editorialRoles && item.editorialRoles.length > 0
        ? item.editorialRoles
        : item.role === 'facade'
        ? ['facade']
        : item.role === 'reference'
        ? ['reference']
        : ['plate'];

    const exists = currentRoles.includes(targetRole);
    const nextRoles: EditorialUsageRole[] = exists
      ? currentRoles.length > 1
        ? currentRoles.filter((r) => r !== targetRole)
        : currentRoles
      : [...currentRoles, targetRole];

    const primaryRole: MediaRole = nextRoles.includes('facade')
      ? 'facade'
      : nextRoles.includes('plate')
      ? 'plate'
      : 'reference';

    patchItem(item.id, {
      editorialRoles: nextRoles,
      role: primaryRole,
      ...(primaryRole === 'facade' && !item.targetSection ? { targetSection: 'cover' } : {}),
    });
  };

  const getPlateSlotValue = (item: StudioMediaItem): string => {
    if (item.targetSection === 'cover') return 'cover';
    if (item.targetSection === 'semiotic') return 'semiotic';
    if (item.targetSection === 'conclusion') return 'conclusion';
    if (item.targetPlateNumber && item.targetPlateNumber >= 1 && item.targetPlateNumber <= 4) {
      return `act:${item.targetPlateNumber}`;
    }
    return 'auto';
  };

  const getPlateSlotLabel = (item: StudioMediaItem): string | null => {
    const slot = getPlateSlotValue(item);
    if (slot === 'cover') return '→ Cover Plate';
    if (slot === 'semiotic') return '→ Semiotic Plate';
    if (slot === 'conclusion') return '→ Conclusion Plate';
    if (slot.startsWith('act:')) return `→ Plate 0${slot.slice(4)}`;
    return null;
  };

  const handleAssignPlateSlot = (item: StudioMediaItem, slotValue: string) => {
    const existingPerms = item.permissions || {
      analyze: true,
      publish: true,
      transform: false,
    };
    const currentRoles: EditorialUsageRole[] =
      item.editorialRoles && item.editorialRoles.length > 0
        ? item.editorialRoles
        : item.role === 'facade'
        ? ['facade']
        : ['plate'];

    if (slotValue === 'auto') {
      patchItem(item.id, {
        targetSection: undefined,
        targetPlateNumber: undefined,
      });
      return;
    }

    if (slotValue === 'cover') {
      const nextRoles: EditorialUsageRole[] = Array.from(
        new Set<EditorialUsageRole>(['facade', ...currentRoles.filter((r) => r !== 'plate')])
      );
      patchItem(item.id, {
        targetSection: 'cover',
        targetPlateNumber: undefined,
        role: 'facade',
        editorialRoles: nextRoles,
        permissions: { ...existingPerms, publish: true },
      });
      return;
    }

    if (slotValue === 'semiotic' || slotValue === 'conclusion') {
      const nextRoles: EditorialUsageRole[] = Array.from(
        new Set<EditorialUsageRole>(['plate', ...currentRoles.filter((r) => r !== 'facade')])
      );
      patchItem(item.id, {
        targetSection: slotValue,
        targetPlateNumber: undefined,
        role: 'plate',
        editorialRoles: nextRoles,
        permissions: { ...existingPerms, publish: true },
      });
      return;
    }

    if (slotValue.startsWith('act:')) {
      const plateNum = Number(slotValue.slice(4));
      const nextRoles: EditorialUsageRole[] = Array.from(
        new Set<EditorialUsageRole>(['plate', ...currentRoles.filter((r) => r !== 'facade')])
      );
      patchItem(item.id, {
        targetSection: 'act',
        targetPlateNumber: Number.isFinite(plateNum) ? plateNum : 1,
        role: 'plate',
        editorialRoles: nextRoles,
        permissions: { ...existingPerms, publish: true },
      });
    }
  };

  const handleCopyAccessionConfig = (item: StudioMediaItem, index: number) => {
    const code = item.accessionCode || `ACC.${String(index + 1).padStart(3, '0')}`;
    const roles = (item.editorialRoles || [item.role]).join(', ');
    const perms = item.permissions || { analyze: true, publish: true, transform: false };
    const configText = [
      `[${code}] ${item.name} (${formatMediaTypeBadge(item)})`,
      `01 / EDITORIAL ROLE: ${roles} · Mode: ${item.commentaryType || 'evidence'}`,
      `02 / SUBJECT & CONTEXT: ${item.subjectContext || item.name}`,
      `03 / YOUR COMMENTARY (Authored): ${item.userCommentary || '(None recorded)'}`,
      item.touchpoint?.label
        ? `04 / SEMIOTIC TOUCHPOINT: ${item.touchpoint.label} [${item.touchpoint.kind.toUpperCase()} · ${(item.touchpoint.pillarTags || []).join(' / ')}] ${item.touchpoint.sourceUrl || ''}`
        : `04 / SEMIOTIC TOUCHPOINT: Unbound`,
      `05 / USAGE DIRECTIVES: Analyze=${perms.analyze ? 'YES' : 'NO'} · Final Zine=${perms.publish ? 'YES' : 'NO'} · Treatments=${perms.transform ? 'YES' : 'NO'}`,
    ].join('\n');

    navigator.clipboard?.writeText(configText).catch(() => {});
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatMediaTypeBadge = (item: StudioMediaItem) => {
    if (item.type === 'audio') return 'SPOKEN MEMO / AUDIO';
    if (item.type === 'video') return 'MOTION / VIDEO';
    const subtype = (item.mimeType.split('/')[1] || 'PNG').toUpperCase();
    return `IMAGE / ${subtype}`;
  };

  const getIcon = (type: StudioMediaItem['type']) => {
    switch (type) {
      case 'audio':
        return <Music size={14} className="text-amber-600" />;
      case 'video':
        return <Video size={14} className="text-purple-600" />;
      case 'image':
      default:
        return <ImageIcon size={14} className="text-[#0D7A53]" />;
    }
  };

  const hasCoverAssigned = mediaItems.some(
    (m) => m.role === 'facade' || m.editorialRoles?.includes('facade')
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-drawer-title"
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-xl h-full bg-[#FAF8F5] text-[#141414] shadow-2xl border-l border-black/10 p-5 sm:p-7 flex flex-col justify-between animate-in slide-in-from-right duration-200 overflow-hidden">
        {/* Header */}
        <div className="space-y-3.5 border-b border-black/10 pb-4 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141413] text-white font-mono text-[9px] uppercase tracking-[0.2em] font-semibold">
                <Upload size={11} className="text-[#109E6C]" />
                <span>MULTIMODAL ACCESSION</span>
              </span>
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-zinc-500 font-semibold">
                {String(mediaItems.length).padStart(2, '0')} ATTACHMENTS
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Accession & Annotation Inspector"
              className="w-8 h-8 rounded-full border border-black/10 flex items-center justify-center text-zinc-500 hover:text-black hover:border-black/30 transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          <div>
            <h2
              id="media-drawer-title"
              className="font-serif italic text-2xl sm:text-3xl text-[#141413] leading-tight"
            >
              Accession & Annotation
            </h2>
            <p className="text-xs font-sans text-zinc-600 pt-0.5">
              Assign a role, describe your reference, and direct Mimi’s interpretation.
            </p>
          </div>

          {/* Upload & Import Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,audio/*,video/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 py-2.5 px-4 rounded-2xl bg-[#141413] hover:bg-black text-white font-sans text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
            >
              <Upload size={13} className="text-[#109E6C]" />
              <span>UPLOAD IMAGES, AUDIO & SHORT VIDEO</span>
            </button>

            {(wardrobeItems.length > 0 || cabinetSpecimens.length > 0) && (
              <button
                type="button"
                onClick={() => setShowImportLibrary((prev) => !prev)}
                className={`py-2.5 px-3.5 rounded-2xl border font-mono text-[9.5px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                  showImportLibrary
                    ? 'bg-[#E6F7F0] border-[#109E6C] text-[#0D7A53]'
                    : 'bg-white border-black/15 text-zinc-700 hover:border-black/35'
                }`}
              >
                <Shirt size={12} className="text-[#0D7A53]" />
                <span>+ Wardrobe / Cabinet</span>
              </button>
            )}
          </div>

          {/* Quick Import Picker from Wardrobe or Specimen Cabinet */}
          {showImportLibrary && (
            <div className="p-3 rounded-2xl bg-white border border-black/10 space-y-2 max-h-44 overflow-y-auto shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#0D7A53] font-bold">
                  IMPORT EXISTING WARDROBE OR CABINET OBJECT (NO DUPLICATE UPLOAD)
                </span>
                <button
                  type="button"
                  onClick={() => setShowImportLibrary(false)}
                  className="text-zinc-400 hover:text-zinc-800"
                >
                  <X size={12} />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {wardrobeItems.slice(0, 4).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() =>
                      handleImportFromLibrary({
                        id: w.id,
                        title: w.title,
                        subtitle: `${w.brandOrMaker} · ${w.materials}`,
                        imageUrl: w.assetDataUrl || w.imageUrl,
                        starTag: w.starTag,
                        kind: 'wardrobe',
                      })
                    }
                    className="p-2 rounded-xl border border-black/10 hover:border-[#109E6C] bg-[#FAF8F5] flex items-center gap-2 text-left transition-colors cursor-pointer"
                  >
                    {(w.assetDataUrl || w.imageUrl)?.trim() && (
                      <img
                        src={(w.assetDataUrl || w.imageUrl)!.trim()}
                        alt={w.title}
                        className="w-8 h-8 rounded-lg object-cover shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <span className="block font-serif italic text-xs text-zinc-900 truncate">
                        {w.title}
                      </span>
                      <span className="block font-mono text-[8px] text-[#0D7A53] truncate">
                        WARDROBE · {w.starTag || formatStarTag(w.title)}
                      </span>
                    </div>
                  </button>
                ))}
                {cabinetSpecimens.slice(0, 4).map((s) => {
                  const specLabel = (s as any).title || (s as any).name || 'Untitled Specimen';
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        handleImportFromLibrary({
                          id: s.id,
                          title: specLabel,
                          subtitle: `${s.category} · ${s.description}`,
                          imageUrl: s.assetDataUrl || s.imageUrl || '',
                          starTag: s.starTag,
                          kind: 'cabinet',
                        })
                      }
                      className="p-2 rounded-xl border border-black/10 hover:border-[#109E6C] bg-[#FAF8F5] flex items-center gap-2 text-left transition-colors cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-zinc-200 flex items-center justify-center shrink-0 overflow-hidden">
                        {s.assetDataUrl || s.imageUrl ? (
                          <img
                            src={s.assetDataUrl || s.imageUrl}
                            alt={specLabel}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Box size={12} className="text-[#0D7A53]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="block font-serif italic text-xs text-zinc-900 truncate">
                          {specLabel}
                        </span>
                        <span className="block font-mono text-[8px] text-zinc-500 truncate">
                          CABINET · {s.starTag}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Body: Collective Thesis + Collapsed/Expanded Accession Rows */}
        <div className="flex-1 overflow-y-auto py-4 space-y-3.5 pr-1">
          {/* Collection-Level Commentary / Collective Thesis */}
          {onChangeCollectiveThesis && (
            <div className="p-3.5 rounded-2xl bg-white border border-black/10 space-y-1.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#0D7A53] font-bold">
                  COLLECTION COMMENTARY // OVERARCHING EDITORIAL THESIS
                </span>
                <span className="font-mono text-[8px] text-zinc-400 uppercase">
                  SYNCED WITH WORKTABLE
                </span>
              </div>
              <input
                type="text"
                value={collectiveThesis}
                onChange={(e) => onChangeCollectiveThesis(e.target.value)}
                placeholder="What does this complete set of references say together? (e.g., Quiet materiality outlasts loud branding...)"
                className="w-full px-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-black/10 font-serif italic text-xs text-zinc-900 focus:outline-none focus:border-[#109E6C]"
              />
            </div>
          )}

          {mediaItems.length === 0 ? (
            <div className="p-10 text-center space-y-3 rounded-2xl border border-dashed border-black/15 bg-white/50">
              <ImageIcon size={28} className="mx-auto text-zinc-400" />
              <div className="space-y-1">
                <p className="font-serif italic text-base text-zinc-700">
                  No media assets in the accession pile yet.
                </p>
                <p className="text-xs font-sans text-zinc-500">
                  Upload photographs, voice memos, or import Wardrobe & Specimen Cabinet objects to annotate them.
                </p>
              </div>
            </div>
          ) : (
            mediaItems.map((item, idx) => {
              const accCode =
                item.accessionCode || `ACC.${String(idx + 1).padStart(3, '0')}`;
              const isExpanded = activeExpandedId === item.id;
              const currentRoles: EditorialUsageRole[] =
                item.editorialRoles && item.editorialRoles.length > 0
                  ? item.editorialRoles
                  : item.role === 'facade'
                  ? ['facade']
                  : item.role === 'reference'
                  ? ['reference']
                  : ['plate'];
              const perms = item.permissions || {
                analyze: true,
                publish: item.type !== 'audio',
                transform: false,
              };
              const hasAnnotation = Boolean(
                item.userCommentary?.trim() || item.touchpoint?.label?.trim()
              );

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl bg-white border transition-all shadow-xs overflow-hidden ${
                    isExpanded
                      ? 'border-[#109E6C] ring-1 ring-[#109E6C]/25'
                      : 'border-black/10 hover:border-black/25'
                  }`}
                >
                  {/* Collapsed / Expandable Summary Row */}
                  <div
                    onClick={() =>
                      setExpandedItemId(isExpanded ? null : item.id)
                    }
                    className="p-3.5 flex items-center justify-between gap-3 cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Thumbnail or Audio/Video Badge */}
                      {item.type === 'image' && item.mimeType !== 'text/uri-list' && item.url ? (
                        <img
                          src={item.url}
                          alt={item.name}
                          className="w-11 h-11 rounded-xl object-cover border border-black/10 shrink-0 bg-zinc-100"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-zinc-100 border border-black/10 flex items-center justify-center shrink-0">
                          {getIcon(item.type)}
                        </div>
                      )}

                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-sans text-xs font-semibold text-zinc-900 truncate">
                            {item.name || `${item.type.toUpperCase()} Asset`}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-wider text-zinc-500">
                          <span>{formatMediaTypeBadge(item)}</span>
                          <span>·</span>
                          <span className="font-bold text-[#0D7A53]">{accCode}</span>
                          {currentRoles.map((r) => (
                            <span
                              key={r}
                              className="px-1.5 py-0.5 rounded bg-[#E6F7F0] text-[#0D7A53] font-semibold"
                            >
                              {r === 'facade'
                                ? 'Façade'
                                : r === 'plate'
                                ? 'Spread'
                                : 'Reference'}
                            </span>
                          ))}
                          {getPlateSlotLabel(item) && (
                            <span className="px-1.5 py-0.5 rounded bg-[#0D7A53] text-white font-semibold">
                              {getPlateSlotLabel(item)}
                            </span>
                          )}
                          {hasAnnotation && (
                            <span className="px-1.5 py-0.5 rounded bg-zinc-900 text-white">
                              Annotated
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveMedia(item.id);
                        }}
                        className="text-zinc-400 hover:text-red-600 transition-colors p-1.5 cursor-pointer"
                        title="Remove asset"
                      >
                        <Trash2 size={13} />
                      </button>
                      <span className="text-zinc-400 p-1">
                        {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </span>
                    </div>
                  </div>

                  {/* Expanded 5-Part Inspector */}
                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-black/5 space-y-4 bg-[#FAF8F5]/50">
                      {/* Media Preview */}
                      {item.type === 'image' && item.mimeType !== 'text/uri-list' && item.url && (
                        <div className="relative rounded-xl overflow-hidden border border-black/10 aspect-[16/9] bg-zinc-100">
                          <img
                            src={item.url}
                            alt={item.name || 'Preview'}
                            className="w-full h-full object-contain bg-white"
                          />
                        </div>
                      )}

                      {item.type === 'audio' && item.url?.trim() && (
                        <div className="p-3 rounded-xl bg-white border border-black/10 space-y-2">
                          <span className="font-mono text-[8.5px] uppercase tracking-wider text-amber-700 block">
                            SPOKEN MEMO MEDIA STREAM
                          </span>
                          <audio src={item.url.trim()} controls className="w-full h-8" />
                        </div>
                      )}

                      {item.type === 'video' && item.url?.trim() && (
                        <video
                          src={item.url.trim()}
                          controls
                          className="w-full max-h-40 rounded-xl border border-black/10 bg-black"
                        />
                      )}

                      {/* LAYER 01 / ACCESSION: Source, Media Type, & Editorial Roles */}
                      <div className="space-y-2.5 p-3.5 rounded-xl bg-white border border-black/10 shadow-2xs">
                        <div className="flex items-center justify-between border-b border-black/5 pb-2">
                          <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#0D7A53]">
                            LAYER 01 / ACCESSION
                          </span>
                          <span className="font-mono text-[8px] text-zinc-500 font-semibold">
                            Source: {item.linkedObjectId ? 'LIBRARY' : 'USER SOURCE'} · {formatMediaTypeBadge(item)}
                          </span>
                        </div>

                        <div>
                          <span className="block font-mono text-[8px] uppercase tracking-wider text-zinc-500 font-bold mb-1.5">
                            EDITORIAL ROLES (MULTI-ROLE SELECTABLE):
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {EDITORIAL_ROLE_OPTIONS.map((opt) => {
                              const selected = currentRoles.includes(opt.id);
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => toggleEditorialRole(item, opt.id)}
                                  className={`px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                                    selected
                                      ? 'bg-[#E6F7F0] border-[#109E6C] text-[#0D7A53] shadow-2xs font-semibold'
                                      : 'border-black/10 bg-[#FAF8F5] text-zinc-600 hover:border-black/25'
                                  }`}
                                >
                                  <span className="block font-sans text-[10px] font-semibold">
                                    {selected ? '✓ ' : ''}{opt.label}
                                  </span>
                                  <span className="block font-mono text-[7.5px] opacity-75 truncate">
                                    {opt.desc}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {item.type === 'image' && item.mimeType !== 'text/uri-list' && (
                          <div className="pt-2.5 border-t border-black/5 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor={`drawer-plate-map-${item.id}`}
                                className="font-mono text-[8px] uppercase tracking-wider text-[#0D7A53] font-bold"
                              >
                                MAP DIRECTLY TO ZINE PLATE (PRE-ASSIGN):
                              </label>
                              <span className="font-mono text-[7.5px] text-zinc-500">
                                Renders your upload in this slot
                              </span>
                            </div>
                            <select
                              id={`drawer-plate-map-${item.id}`}
                              data-testid={`drawer-plate-map-select-${item.id}`}
                              value={getPlateSlotValue(item)}
                              onChange={(e) => handleAssignPlateSlot(item, e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#109E6C]/40 font-mono text-[10px] uppercase tracking-wider text-zinc-900 focus:outline-none focus:border-[#109E6C] cursor-pointer"
                            >
                              <option value="auto">Auto-Assign Plate (Editorial Choice)</option>
                              <option value="cover">Cover / Façade Hero Plate</option>
                              <option value="act:1">Plate 01 · Act I Spread</option>
                              <option value="act:2">Plate 02 · Act II Spread</option>
                              <option value="act:3">Plate 03 · Act III Spread</option>
                              <option value="act:4">Plate 04 · Act IV Spread</option>
                              <option value="semiotic">Semiotic Touchpoint Object Plate</option>
                              <option value="conclusion">Conclusion / Coda Plate</option>
                            </select>
                          </div>
                        )}
                      </div>

                      {/* LAYER 02 / ANNOTATION: Context, User Commentary, Interpretive Mode */}
                      <div className="space-y-3 p-3.5 rounded-xl bg-white border border-black/10 shadow-2xs">
                        <div className="flex items-center justify-between border-b border-black/5 pb-2">
                          <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#0D7A53]">
                            LAYER 02 / ANNOTATION
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#E6F7F0] text-[#0D7A53] font-mono text-[7.5px] uppercase font-bold">
                            AUTHORED BY YOU
                          </span>
                        </div>

                        {/* Subject Context */}
                        <div className="space-y-1">
                          <label className="block font-mono text-[8px] uppercase tracking-[0.18em] text-zinc-500 font-bold">
                            Subject & Context (What it depicts)
                          </label>
                          <input
                            type="text"
                            value={item.subjectContext ?? ''}
                            onChange={(e) =>
                              patchItem(item.id, { subjectContext: e.target.value })
                            }
                            placeholder="e.g. Mirrored disco ball reflecting fragmented light in travertine courtyard"
                            className="w-full px-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-black/10 text-xs text-zinc-900 focus:outline-none focus:border-[#109E6C]"
                          />
                        </div>

                        {/* User Commentary */}
                        <div className="space-y-1">
                          <label className="block font-mono text-[8px] uppercase tracking-[0.18em] text-zinc-500 font-bold">
                            User Commentary (Your thoughts & notes)
                          </label>
                          <textarea
                            rows={2}
                            value={item.userCommentary ?? ''}
                            onChange={(e) =>
                              patchItem(item.id, { userCommentary: e.target.value })
                            }
                            placeholder="Record what you notice, question, or argue about this specific asset..."
                            className="w-full p-2.5 rounded-xl bg-[#FAF8F5] border border-black/10 font-serif italic text-xs text-zinc-900 focus:outline-none focus:border-[#109E6C] resize-none"
                          />
                        </div>

                        {/* Interpretive Mode Selection */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="font-mono text-[8px] uppercase tracking-wider text-zinc-500 font-bold mr-1">
                            INTERPRETIVE MODE:
                          </span>
                          {COMMENTARY_TYPE_OPTIONS.map((mode) => {
                            const active =
                              (item.commentaryType || 'evidence') === mode.id;
                            return (
                              <button
                                key={mode.id}
                                type="button"
                                onClick={() =>
                                  patchItem(item.id, { commentaryType: mode.id })
                                }
                                className={`px-2.5 py-1 rounded-lg font-mono text-[8.5px] uppercase tracking-wider border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#141413] text-white border-[#141413]'
                                    : 'bg-[#FAF8F5] text-zinc-600 border-black/10 hover:border-black/30'
                                }`}
                              >
                                {mode.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* LAYER 03 / RELATIONS: Touchpoints, Anchors, & Cultural References */}
                      <div className="p-3.5 rounded-xl bg-white border border-black/10 space-y-3 shadow-2xs">
                        <div className="flex items-center justify-between border-b border-black/5 pb-2">
                          <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#0D7A53]">
                            LAYER 03 / RELATIONS
                          </span>
                          <span className="font-mono text-[8px] text-zinc-400">
                            Attach semiotic touchpoints & brand links
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={item.touchpoint?.label || ''}
                            onChange={(e) =>
                              patchItem(item.id, {
                                touchpoint: {
                                  label: e.target.value,
                                  kind: item.touchpoint?.kind || 'product',
                                  pillarTags: item.touchpoint?.pillarTags || [
                                    'Materiality',
                                  ],
                                  sourceUrl: item.touchpoint?.sourceUrl || '',
                                  annotation: item.touchpoint?.annotation || '',
                                  commercialRelationship:
                                    item.touchpoint?.commercialRelationship ||
                                    'independent',
                                  savedToCabinet: item.touchpoint?.savedToCabinet,
                                },
                              })
                            }
                            placeholder="Touchpoint label (e.g. Mirrored Prism)"
                            className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] border border-black/10 text-xs text-zinc-900 focus:outline-none focus:border-[#109E6C]"
                          />

                          <select
                            value={item.touchpoint?.kind || 'product'}
                            onChange={(e) =>
                              patchItem(item.id, {
                                touchpoint: {
                                  label: item.touchpoint?.label || item.name,
                                  kind: e.target.value as SemioticTouchpointKind,
                                  pillarTags: item.touchpoint?.pillarTags || [
                                    'Materiality',
                                  ],
                                  sourceUrl: item.touchpoint?.sourceUrl || '',
                                  annotation: item.touchpoint?.annotation || '',
                                  commercialRelationship:
                                    item.touchpoint?.commercialRelationship ||
                                    'independent',
                                },
                              })
                            }
                            className="px-2 py-1.5 rounded-lg bg-[#FAF8F5] border border-black/10 font-mono text-[9px] uppercase text-zinc-700 cursor-pointer"
                          >
                            <option value="product">Product / Object</option>
                            <option value="brand">Brand / House</option>
                            <option value="material">Material / Textile</option>
                            <option value="cultural">Cultural Reference</option>
                            <option value="symbolic">Symbolic Motif</option>
                            <option value="source">Archival Source</option>
                          </select>
                        </div>

                        {/* Pillar Tags & Commercial Disclosure */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {PILLAR_TAGS.map((tag) => {
                              const activeTags = item.touchpoint?.pillarTags || [
                                'Materiality',
                              ];
                              const isSelected = activeTags.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => {
                                    const nextTags = isSelected
                                      ? activeTags.length > 1
                                        ? activeTags.filter((t) => t !== tag)
                                        : activeTags
                                      : [...activeTags, tag];
                                    patchItem(item.id, {
                                      touchpoint: {
                                        label: item.touchpoint?.label || item.name,
                                        kind: item.touchpoint?.kind || 'product',
                                        pillarTags: nextTags,
                                        sourceUrl: item.touchpoint?.sourceUrl || '',
                                        annotation: item.touchpoint?.annotation || '',
                                        commercialRelationship:
                                          item.touchpoint?.commercialRelationship ||
                                          'independent',
                                      },
                                    });
                                  }}
                                  className={`px-2.5 py-0.5 rounded-full font-mono text-[8.5px] uppercase tracking-wider border transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'bg-[#E6F7F0] border-[#109E6C] text-[#0D7A53] font-bold'
                                      : 'bg-[#FAF8F5] border-black/10 text-zinc-500'
                                  }`}
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>

                          <select
                            value={
                              item.touchpoint?.commercialRelationship || 'independent'
                            }
                            onChange={(e) =>
                              patchItem(item.id, {
                                touchpoint: {
                                  label: item.touchpoint?.label || item.name,
                                  kind: item.touchpoint?.kind || 'product',
                                  pillarTags: item.touchpoint?.pillarTags || [
                                    'Materiality',
                                  ],
                                  sourceUrl: item.touchpoint?.sourceUrl || '',
                                  annotation: item.touchpoint?.annotation || '',
                                  commercialRelationship: e.target.value as any,
                                },
                              })
                            }
                            aria-label="Commercial relationship"
                            className="px-2 py-0.5 rounded-lg bg-[#FAF8F5] border border-black/10 font-mono text-[8.5px] uppercase text-zinc-600 cursor-pointer"
                          >
                            <option value="independent">Independent</option>
                            <option value="owned">Owned Piece</option>
                            <option value="gifted">Gifted Sample</option>
                            <option value="borrowed">Stylist Loan</option>
                            <option value="affiliate">Affiliate Link</option>
                            <option value="sponsored">Sponsored</option>
                          </select>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex-1 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] border border-black/10">
                            <Link2 size={11} className="text-zinc-400 shrink-0" />
                            <input
                              type="url"
                              value={item.touchpoint?.sourceUrl || ''}
                              onChange={(e) =>
                                patchItem(item.id, {
                                  touchpoint: {
                                    label: item.touchpoint?.label || item.name,
                                    kind: item.touchpoint?.kind || 'product',
                                    pillarTags: item.touchpoint?.pillarTags || [
                                      'Materiality',
                                    ],
                                    sourceUrl: e.target.value,
                                    annotation: item.touchpoint?.annotation || '',
                                    commercialRelationship:
                                      item.touchpoint?.commercialRelationship ||
                                      'independent',
                                  },
                                })
                              }
                              placeholder="Product / reference URL (https://...)"
                              className="w-full bg-transparent text-[11px] text-zinc-800 focus:outline-none"
                            />
                          </div>

                          {onSaveTouchpointToCabinet && (
                            <button
                              type="button"
                              onClick={() => {
                                onSaveTouchpointToCabinet(item);
                                setSavedCabinetIds((prev) => ({
                                  ...prev,
                                  [item.id]: true,
                                }));
                              }}
                              className={`px-2.5 py-1.5 rounded-lg font-mono text-[8.5px] uppercase tracking-wider flex items-center gap-1 border transition-colors cursor-pointer ${
                                savedCabinetIds[item.id] ||
                                item.touchpoint?.savedToCabinet
                                  ? 'bg-[#E6F7F0] border-[#109E6C] text-[#0D7A53] font-bold'
                                  : 'bg-[#141413] text-white border-[#141413] hover:opacity-90'
                              }`}
                            >
                              {savedCabinetIds[item.id] ||
                              item.touchpoint?.savedToCabinet ? (
                                <>
                                  <Check size={10} />
                                  <span>Saved in Cabinet</span>
                                </>
                              ) : (
                                <>
                                  <Bookmark size={10} />
                                  <span>Save to Cabinet</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* LAYER 04 / USAGE & DIRECTIVES */}
                      <div className="p-3.5 rounded-xl bg-white border border-black/10 space-y-3 shadow-2xs">
                        <div className="flex items-center justify-between border-b border-black/5 pb-2">
                          <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#0D7A53]">
                            LAYER 04 / USAGE & DIRECTIVES
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[8px] text-zinc-500 font-bold">SCOPE:</span>
                            {(['output', 'project', 'profile'] as const).map((sc) => {
                              const activeScope = (item as any).scope || 'output';
                              return (
                                <button
                                  key={sc}
                                  type="button"
                                  onClick={() => patchItem(item.id, { scope: sc } as any)}
                                  className={`px-2 py-0.5 rounded font-mono text-[7.5px] uppercase tracking-wider transition-colors cursor-pointer ${
                                    activeScope === sc
                                      ? 'bg-[#141413] text-white font-bold'
                                      : 'bg-[#FAF8F5] text-zinc-600 border border-black/10'
                                  }`}
                                >
                                  {sc}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Directives Toggles */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <label className="p-2.5 rounded-xl bg-[#FAF8F5] border border-black/10 flex items-center justify-between gap-2 cursor-pointer hover:border-[#109E6C]">
                            <span className="font-sans text-[10px] font-semibold text-zinc-800">
                              Include in Mimi’s analysis
                            </span>
                            <input
                              type="checkbox"
                              checked={perms.analyze}
                              onChange={(e) =>
                                patchItem(item.id, {
                                  permissions: {
                                    ...perms,
                                    analyze: e.target.checked,
                                  },
                                })
                              }
                              className="accent-[#109E6C] w-3.5 h-3.5 cursor-pointer"
                            />
                          </label>

                          <label className="p-2.5 rounded-xl bg-[#FAF8F5] border border-black/10 flex items-center justify-between gap-2 cursor-pointer hover:border-[#109E6C]">
                            <span className="font-sans text-[10px] font-semibold text-zinc-800">
                              Eligible for final zine
                            </span>
                            <input
                              type="checkbox"
                              checked={perms.publish}
                              onChange={(e) =>
                                patchItem(item.id, {
                                  permissions: {
                                    ...perms,
                                    publish: e.target.checked,
                                  },
                                })
                              }
                              className="accent-[#109E6C] w-3.5 h-3.5 cursor-pointer"
                            />
                          </label>

                          <label className="p-2.5 rounded-xl bg-[#FAF8F5] border border-black/10 flex items-center justify-between gap-2 cursor-pointer hover:border-[#109E6C]">
                            <span className="font-sans text-[10px] font-semibold text-zinc-800">
                              Allow image treatments
                            </span>
                            <input
                              type="checkbox"
                              checked={perms.transform}
                              onChange={(e) =>
                                patchItem(item.id, {
                                  permissions: {
                                    ...perms,
                                    transform: e.target.checked,
                                  },
                                })
                              }
                              className="accent-[#109E6C] w-3.5 h-3.5 cursor-pointer"
                            />
                          </label>
                        </div>

                        {/* THE COVER COVENANT: Advanced Contextual Panel under Usage (Rendered conditionally when Façade role is selected) */}
                        {currentRoles.includes('facade') && (
                          <div className="p-3 rounded-xl bg-[#E6F7F0]/60 border border-[#109E6C]/35 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#0D7A53] font-bold">
                                ╬ COVER COVENANT (ADVANCED FACADE DIRECTIVE)
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#141413] text-white font-mono text-[7.5px] uppercase tracking-wider">
                                ╬ FAÇADE USAGE
                              </span>
                            </div>
                            <p className="text-[10.5px] text-zinc-600 leading-snug">
                              Specify how this Façade cover governs internal plate composition:
                            </p>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                              {(
                                [
                                  { id: 'visual_anchor', label: 'Visual Anchor' },
                                  { id: 'narrative_premise', label: 'Narrative Premise' },
                                  { id: 'literal_source', label: 'Literal Source' },
                                  { id: 'presentation_only', label: 'Jacket Only' },
                                ] as const
                              ).map((covMode) => {
                                const currentCov = item.coverCovenant || {
                                  mode: 'visual_anchor',
                                  facadeAssetId: accCode,
                                  facadeTitle: item.name,
                                  targetPlateIndices: [0, 2],
                                };
                                const isSelected = currentCov.mode === covMode.id;
                                return (
                                  <button
                                    key={covMode.id}
                                    type="button"
                                    onClick={() =>
                                      patchItem(item.id, {
                                        coverCovenant: {
                                          ...currentCov,
                                          mode: covMode.id,
                                          targetPlateIndices:
                                            covMode.id === 'presentation_only'
                                              ? []
                                              : currentCov.targetPlateIndices.length > 0
                                              ? currentCov.targetPlateIndices
                                              : [0, 2],
                                        },
                                      })
                                    }
                                    className={`px-2 py-1.5 rounded-lg font-mono text-[8px] uppercase tracking-wider border text-center transition-colors cursor-pointer ${
                                      isSelected
                                        ? 'bg-[#0D7A53] text-white border-[#0D7A53] font-bold'
                                        : 'bg-white text-zinc-700 border-black/10 hover:border-[#109E6C]'
                                    }`}
                                  >
                                    {covMode.label}
                                  </button>
                                );
                              })}
                            </div>

                            {(item.coverCovenant?.mode || 'visual_anchor') !==
                              'presentation_only' && (
                              <div className="space-y-1 pt-1">
                                <span className="block font-mono text-[8px] uppercase tracking-wider text-[#0D7A53] font-semibold">
                                  AUTHORIZED TARGET PLATES IN COMPOSITION MAP:
                                </span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {[0, 1, 2, 3, 4].map((plateIdx) => {
                                    const currentTargets = item.coverCovenant
                                      ?.targetPlateIndices || [0, 2];
                                    const isTarget = currentTargets.includes(plateIdx);
                                    return (
                                      <button
                                        key={plateIdx}
                                        type="button"
                                        onClick={() => {
                                          const nextTargets = isTarget
                                            ? currentTargets.filter((i) => i !== plateIdx)
                                            : [...currentTargets, plateIdx].sort();
                                          patchItem(item.id, {
                                            coverCovenant: {
                                              mode:
                                                item.coverCovenant?.mode ||
                                                'visual_anchor',
                                              facadeAssetId: accCode,
                                              facadeTitle: item.name,
                                              targetPlateIndices: nextTargets,
                                            },
                                          });
                                        }}
                                        className={`px-2.5 py-1 rounded-lg font-mono text-[8px] uppercase tracking-wider border transition-colors cursor-pointer ${
                                          isTarget
                                            ? 'bg-[#141413] text-white border-[#141413]'
                                            : 'bg-white text-zinc-500 border-black/10 hover:border-black/30'
                                        }`}
                                      >
                                        Plate 0{plateIdx + 1} {isTarget ? '✓' : ''}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Copy Accession Configuration Button */}
                      <div className="pt-1 flex items-center justify-between">
                        <span className="font-mono text-[8px] uppercase tracking-wider text-zinc-400">
                          {accCode} · {item.starTag || formatStarTag(item.subjectContext || item.name)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyAccessionConfig(item, idx)}
                          className="px-3 py-1.5 rounded-xl border border-black/15 bg-white hover:border-black/40 font-mono text-[8.5px] uppercase tracking-wider text-zinc-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check size={11} className="text-[#109E6C]" />
                              <span>Copied Configuration</span>
                            </>
                          ) : (
                            <>
                              <Copy size={11} />
                              <span>Copy accession configuration</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer: Draft Confirmation without immediately triggering AI generation */}
        <div className="pt-3.5 border-t border-black/10 flex items-center justify-between shrink-0">
          <div className="space-y-0.5">
            <span className="block font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] font-semibold">
              {hasCoverAssigned
                ? '✓ COVER FAÇADE ASSIGNED'
                : 'FAÇADE: AUTO-ASSIGNED OR OPTIONAL'}
            </span>
            <span className="block font-mono text-[8px] text-zinc-500">
              Saves annotations & roles to worktable draft
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-7 py-2.5 rounded-full bg-[#141413] hover:bg-black text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em] cursor-pointer shadow-sm"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
};

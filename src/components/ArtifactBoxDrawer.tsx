import React, { useState, useRef } from 'react';
import {
  ZineArtifactBoxItem,
  ArtifactSourceCategory,
  PlateVoiceComment,
} from '../types';
import {
  Box,
  Bookmark,
  Check,
  ExternalLink,
  X,
  Image,
  BookOpen,
  Compass,
  ShoppingBag,
  Upload,
  Mic,
  Volume2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  User,
  ArrowUpRight,
} from 'lucide-react';
import { toSpecimenHandle } from '../utils/referenceCompiler';
import { saveLocalSpecimen } from '../services/localArchive';

interface ArtifactBoxDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: ZineArtifactBoxItem[];
  zineTitle: string;
  onDepositItem: (item: ZineArtifactBoxItem) => Promise<void> | void;
  onAddUploadedItem?: (item: ZineArtifactBoxItem) => void;
  voiceComments?: PlateVoiceComment[];
  onAddVoiceComment?: (comment: PlateVoiceComment) => void;
  onPromoteVoiceComment?: (comment: PlateVoiceComment) => void;
}

const CATEGORY_TABS: Array<{ id: 'all' | ArtifactSourceCategory; label: string }> = [
  { id: 'all', label: 'All Specimens' },
  { id: 'source_specimen', label: 'Source Specimens' },
  { id: 'uploaded_material', label: 'Uploads' },
  { id: 'mimi_interpretation', label: 'Mimi Interpretations' },
  { id: 'community_contribution', label: 'Community' },
];

export const ArtifactBoxDrawer: React.FC<ArtifactBoxDrawerProps> = ({
  isOpen,
  onClose,
  items,
  zineTitle,
  onDepositItem,
  onAddUploadedItem,
  voiceComments = [],
  onAddVoiceComment,
  onPromoteVoiceComment,
}) => {
  const [depositedIds, setDepositedIds] = useState<Set<string>>(new Set());
  const [categoryFilter, setCategoryFilter] = useState<'all' | ArtifactSourceCategory>('all');
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [localUploads, setLocalUploads] = useState<ZineArtifactBoxItem[]>([]);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadNote, setUploadNote] = useState('');
  const [showUploadForm, setShowUploadForm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Voice Memo Comments state
  const [localVoiceComments, setLocalVoiceComments] = useState<PlateVoiceComment[]>(() =>
    voiceComments.length > 0
      ? voiceComments
      : [
          {
            id: 'vc_seed_01',
            plateId: 'plate_01',
            authorId: 'curator_soren',
            authorHandle: 'soren_k',
            audioUrl: '',
            durationSeconds: 18,
            transcript:
              'The transition between the travertine plinth and the boiled wool silhouette feels like walking from a sunlit courtyard into a darkroom.',
            promotedToNarrative: false,
            createdAt: new Date(Date.now() - 1800000).toISOString(),
          },
        ]
  );
  const [memoTranscript, setMemoTranscript] = useState('');
  const [isRecordingSim, setIsRecordingSim] = useState(false);

  if (!isOpen) return null;

  const allItems = [...localUploads, ...items];
  const filteredItems = allItems.filter((item) => {
    if (categoryFilter === 'all') return true;
    return (item.sourceCategory || 'source_specimen') === categoryFilter;
  });

  const activeCarouselItem =
    filteredItems[carouselIdx % Math.max(1, filteredItems.length)] || filteredItems[0];

  const handleDeposit = async (item: ZineArtifactBoxItem) => {
    setDepositedIds((prev) => new Set(prev).add(item.id));
    await onDepositItem(item);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const title = uploadTitle.trim() || file.name.replace(/\.[^.]+$/, '');
      const handle = `@${toSpecimenHandle(title)}`;
      const newItem: ZineArtifactBoxItem = {
        id: `art_upload_${Date.now()}`,
        title,
        type: 'image',
        sourceCategory: 'uploaded_material',
        specimenHandle: handle,
        authorHandle: 'subject_01',
        imageUrl: dataUrl,
        description:
          uploadNote.trim() ||
          `Direct studio upload (${file.type || 'image'}). Available in Plate Editor via ${handle}.`,
        metaLabel: `UPLOADED MATERIAL · ${handle}`,
        savedAt: Date.now(),
        isDepositedToPocket: false,
      };
      setLocalUploads((prev) => [newItem, ...prev]);
      // Also index into Specimen Cabinet so @handle works immediately in Plate Editor!
      saveLocalSpecimen('ghost_user', {
        id: newItem.id,
        ownerId: 'ghost_user',
        title,
        category: 'object',
        imageUrl: dataUrl,
        description: newItem.description,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        structuredSpec: { source: 'artifact_drawer_upload', handle },
      });
      if (onAddUploadedItem) onAddUploadedItem(newItem);
      setUploadTitle('');
      setUploadNote('');
      setShowUploadForm(false);
    };
    reader.readAsDataURL(file);
  };

  const handleAddVoiceMemo = () => {
    if (!memoTranscript.trim()) return;
    const newComment: PlateVoiceComment = {
      id: `vc_${Date.now()}`,
      plateId: 'plate_01',
      authorId: 'ghost_user',
      authorHandle: 'subject_01',
      audioUrl: '',
      durationSeconds: Math.max(6, Math.min(45, Math.round(memoTranscript.split(/\s+/).length * 0.6))),
      transcript: memoTranscript.trim(),
      promotedToNarrative: false,
      createdAt: new Date().toISOString(),
    };
    setLocalVoiceComments((prev) => [newComment, ...prev]);
    if (onAddVoiceComment) onAddVoiceComment(newComment);
    setMemoTranscript('');
    setIsRecordingSim(false);
  };

  const handlePromoteComment = (comment: PlateVoiceComment) => {
    setLocalVoiceComments((prev) =>
      prev.map((c) => (c.id === comment.id ? { ...c, promotedToNarrative: true } : c))
    );
    if (onPromoteVoiceComment) onPromoteVoiceComment(comment);
  };

  const getItemIcon = (type: ZineArtifactBoxItem['type']) => {
    switch (type) {
      case 'object':
        return <ShoppingBag size={13} className="text-[#0D7A53]" />;
      case 'lexicon':
        return <BookOpen size={13} className="text-[#0D7A53]" />;
      case 'inquiry':
        return <Compass size={13} className="text-[#0D7A53]" />;
      case 'image':
      default:
        return <Image size={13} className="text-[#0D7A53]" />;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="artifact-box-title"
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg h-full bg-[#FAF8F5] text-[#141414] shadow-2xl border-l border-black/10 p-6 sm:p-8 flex flex-col justify-between animate-in slide-in-from-right duration-200 overflow-hidden">
        {/* Top bar */}
        <div className="space-y-3 border-b border-black/10 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141413] text-white font-mono text-[9px] uppercase tracking-[0.2em] font-semibold">
                <Box size={11} className="text-[#109E6C]" />
                <span>ARTIFACT CAROUSEL & VOICE NOTES</span>
              </span>
              <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                {allItems.length} SPECIMENS
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Artifact Box"
              className="w-8 h-8 rounded-full border border-black/10 flex items-center justify-center text-zinc-500 hover:text-black hover:border-black/30 transition-colors"
            >
              <X size={15} />
            </button>
          </div>

          <div className="flex items-end justify-between gap-2">
            <div>
              <h2 id="artifact-box-title" className="font-serif italic text-2xl sm:text-3xl text-[#141413]">
                Curatorial Artifact Repository
              </h2>
              <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-500 pt-0.5">
                BOUND TO “{zineTitle}” · REFERENCEABLE VIA @HANDLE
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowUploadForm(!showUploadForm)}
              className="px-3 py-1.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 shrink-0"
            >
              <Upload size={11} />
              <span>+ Upload</span>
            </button>
          </div>

          {/* 4-Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1 no-scrollbar">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(tab.id);
                  setCarouselIdx(0);
                }}
                className={`px-2.5 py-1 rounded-full font-mono text-[9px] uppercase tracking-wider whitespace-nowrap transition-all ${
                  categoryFilter === tab.id
                    ? 'bg-[#141413] text-white'
                    : 'bg-black/5 text-zinc-600 hover:text-black'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto py-4 space-y-6 pr-1">
          {/* Direct Studio Upload Drawer */}
          {showUploadForm && (
            <div className="p-4 rounded-2xl bg-[#F2EEE7] border border-black/15 space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] uppercase tracking-wider font-bold text-[#0D7A53]">
                  DIRECT MATERIAL UPLOAD → @SPECIMEN INDEX
                </span>
                <button
                  type="button"
                  onClick={() => setShowUploadForm(false)}
                  className="text-zinc-500 hover:text-black"
                >
                  <X size={13} />
                </button>
              </div>
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Specimen title (e.g. Venetian Plaster Fragment)..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-black/10 font-serif text-sm"
              />
              <input
                type="text"
                value={uploadNote}
                onChange={(e) => setUploadNote(e.target.value)}
                placeholder="Curatorial note or material provenance..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-black/10 font-sans text-xs"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2 rounded-xl bg-[#141413] text-white font-mono text-[10px] uppercase tracking-wider flex items-center justify-center gap-1.5"
              >
                <Upload size={12} />
                <span>Choose Image File & Index as @Specimen</span>
              </button>
            </div>
          )}

          {/* Featured Artifact Carousel Stage */}
          {activeCarouselItem && (
            <div className="p-4 rounded-2xl bg-[#141413] text-[#FAF8F5] space-y-3 shadow-md">
              <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-widest text-zinc-400">
                <span>
                  CAROUSEL STAGE ({ (carouselIdx % filteredItems.length) + 1 } / {filteredItems.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous Specimen"
                    onClick={() =>
                      setCarouselIdx(
                        (prev) => (prev - 1 + filteredItems.length) % filteredItems.length
                      )
                    }
                    className="p-1 rounded bg-white/10 hover:bg-white/20 text-white"
                  >
                    <ChevronLeft size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next Specimen"
                    onClick={() =>
                      setCarouselIdx((prev) => (prev + 1) % filteredItems.length)
                    }
                    className="p-1 rounded bg-white/10 hover:bg-white/20 text-white"
                  >
                    <ChevronRight size={12} />
                  </button>
                </div>
              </div>

              {activeCarouselItem.imageUrl && (
                <div className="relative rounded-xl overflow-hidden aspect-[16/9] bg-black/50 border border-white/10">
                  <img
                    src={activeCarouselItem.imageUrl}
                    alt={activeCarouselItem.title}
                    className="w-full h-full object-cover"
                  />
                  {activeCarouselItem.specimenHandle && (
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/80 text-emerald-300 font-mono text-[9px]">
                      {activeCarouselItem.specimenHandle}
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-wider text-emerald-400">
                    {activeCarouselItem.metaLabel || activeCarouselItem.type.toUpperCase()}
                  </span>
                  {activeCarouselItem.authorHandle && (
                    <span className="font-mono text-[9px] text-zinc-400">
                      @{activeCarouselItem.authorHandle}
                    </span>
                  )}
                </div>
                <h3 className="font-serif italic text-xl text-white">
                  {activeCarouselItem.title}
                </h3>
                <p className="font-serif italic text-xs text-zinc-300 leading-relaxed">
                  {activeCarouselItem.description}
                </p>
              </div>
            </div>
          )}

          {/* Full Filtered Item List */}
          <div className="space-y-3">
            <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-500">
              CATALOGUED SPECIMENS ({filteredItems.length})
            </span>

            {filteredItems.map((item) => {
              const isDeposited = depositedIds.has(item.id) || item.isDepositedToPocket;
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-white border border-black/10 space-y-2.5 shadow-xs hover:border-[#109E6C]/40 transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.18em] text-[#0D7A53] font-semibold">
                        {getItemIcon(item.type)}
                        <span>{item.metaLabel || item.type.toUpperCase()}</span>
                        {item.specimenHandle && (
                          <span className="px-1.5 py-0.5 rounded bg-[#E6F7F0] text-[#0D7A53]">
                            {item.specimenHandle}
                          </span>
                        )}
                      </div>
                      <h4 className="font-serif italic text-lg text-zinc-900 leading-snug">
                        {item.title}
                      </h4>
                    </div>

                    {item.sourceUri && (
                      <a
                        href={item.sourceUri}
                        target="_blank"
                        rel="noreferrer"
                        className="text-zinc-400 hover:text-[#109E6C] transition-colors p-1"
                        title="External Reference"
                      >
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>

                  <p className="font-serif italic text-xs text-zinc-600 leading-relaxed">
                    {item.description}
                  </p>

                  <div className="pt-2 border-t border-black/5 flex items-center justify-between">
                    <span className="font-mono text-[8px] uppercase tracking-wider text-zinc-500">
                      {item.authorHandle ? `ATTRIBUTED TO @${item.authorHandle}` : 'PROVENANCE VERIFIED'}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleDeposit(item)}
                      disabled={isDeposited}
                      className={`px-3 py-1.5 rounded-full font-sans text-[9px] font-semibold uppercase tracking-[0.16em] flex items-center gap-1 transition-all ${
                        isDeposited
                          ? 'bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/30'
                          : 'bg-[#141413] hover:bg-black text-white'
                      }`}
                    >
                      {isDeposited ? <Check size={11} className="text-[#109E6C]" /> : <Bookmark size={11} />}
                      <span>{isDeposited ? 'DEPOSITED' : 'DEPOSIT TO POCKET'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Voice Memo Plate Comments Section */}
          <div className="pt-4 border-t border-black/15 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#141413] font-bold">
                <Mic size={12} className="text-[#109E6C]" />
                <span>VOICE MEMO PLATE COMMENTS ({localVoiceComments.length})</span>
              </span>
              <button
                type="button"
                onClick={() => setIsRecordingSim(!isRecordingSim)}
                className="px-2.5 py-1 rounded-full bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/30 font-mono text-[9px] uppercase font-semibold"
              >
                {isRecordingSim ? 'Cancel' : '+ Record Voice Note'}
              </button>
            </div>

            {isRecordingSim && (
              <div className="p-3.5 rounded-2xl bg-white border border-[#109E6C] space-y-2.5">
                <div className="flex items-center gap-2 font-mono text-[9px] uppercase text-[#0D7A53]">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  <span>VOICE TRANSCRIPTION CAPTURE ACTIVE</span>
                </div>
                <textarea
                  rows={2}
                  value={memoTranscript}
                  onChange={(e) => setMemoTranscript(e.target.value)}
                  placeholder="Speak or type your voice memo observation for this plate..."
                  className="w-full p-2.5 rounded-xl bg-[#FAF8F5] border border-black/10 font-serif italic text-xs text-zinc-900"
                />
                <button
                  type="button"
                  onClick={handleAddVoiceMemo}
                  className="w-full py-2 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] uppercase tracking-wider font-bold"
                >
                  Save Voice Memo Comment
                </button>
              </div>
            )}

            <div className="space-y-2.5">
              {localVoiceComments.map((vc) => (
                <div
                  key={vc.id}
                  className="p-3.5 rounded-2xl bg-[#F4F0E8] border border-black/10 space-y-2"
                >
                  <div className="flex items-center justify-between font-mono text-[9px] text-zinc-600">
                    <span className="font-bold text-[#141413]">@{vc.authorHandle}</span>
                    <span>VOICE MEMO · 0:{String(vc.durationSeconds).padStart(2, '0')}</span>
                  </div>
                  <p className="font-serif italic text-xs text-zinc-800 leading-relaxed">
                    “{vc.transcript}”
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="inline-flex items-center gap-1 font-mono text-[8px] uppercase text-[#0D7A53]">
                      <Volume2 size={10} />
                      <span>AUDIO TRANSCRIPT VERIFIED</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePromoteComment(vc)}
                      disabled={vc.promotedToNarrative}
                      className={`px-2.5 py-1 rounded-full font-mono text-[8.5px] uppercase tracking-wider flex items-center gap-1 ${
                        vc.promotedToNarrative
                          ? 'bg-[#E6F7F0] text-[#0D7A53]'
                          : 'bg-white border border-black/15 text-zinc-800 hover:border-black'
                      }`}
                    >
                      {vc.promotedToNarrative ? (
                        <>
                          <Check size={10} />
                          <span>Promoted to Narrative</span>
                        </>
                      ) : (
                        <>
                          <ArrowUpRight size={10} />
                          <span>Promote to Narrative</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom helper */}
        <div className="pt-3 border-t border-black/10">
          <p className="text-[10px] font-sans text-zinc-500 leading-relaxed text-center">
            Uploaded specimens are automatically indexed with an <code className="font-mono text-[#0D7A53]">@Handle</code> for immediate use in the Plate Editor.
          </p>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AspectRatio,
  PocketItem,
  VisualReferenceRole,
} from '../types';
import { saveCompletePocketItem } from '../services/workspaceRecords';
import { translateVisualAssetWithProvider } from '../services/geminiService';
import {
  BoundStandaloneReference,
  compileStandaloneImageRequest,
  isNativeRasterImageInput,
  StandaloneReferenceItem,
} from '../utils/standaloneImageCompiler';
import { MAX_NATIVE_VISUAL_REFERENCES } from '../utils/providerTranslationAdapter';
import { useArchiveReferenceCatalog } from '../hooks/useArchiveReferenceCatalog';
import { SpecimenMatrixCorrelationPanel } from './SpecimenMatrixCorrelationPanel';
import { useUser } from '../contexts/UserContext';

export interface StandaloneImageStudioProps {
  uid: string;
  /** 'darkroom' renders wide editorial workbench; 'salon' renders compact chamber panel. */
  variant?: 'darkroom' | 'salon';
  /** Optional external prompt override (e.g. "Send Salon reply to Standalone Plate"). */
  externalPrompt?: string;
  /** Optional pre-selected archive items handed off from Matrix & Correlation workbench. */
  externalBindings?: StandaloneReferenceItem[];
  /** Incrementing token to re-apply externalBindings when handed off repeatedly. */
  externalBindingsVersion?: number;
  /** Optional correlation brief handed off externally. */
  externalCorrelationBrief?: string | null;
  /** Optional initial style mode (e.g. synced with Darkroom Synthesis Pipeline 'image' vs 'anime'). */
  initialStyleMode?: 'editorial' | 'photographic' | 'anime';
  /** Optional pre-selected Darkroom treatment recipe. */
  initialTreatmentId?: string | null;
  /** Optional callback to open a generated plate directly in Darkroom Compare Lab. */
  onOpenInDarkroom?: (imageUrl: string, title: string) => void;
  /** Optional callback to send a correlation dossier to Curatorial Salon Dialogue. */
  onCritiqueInSalon?: (brief: string) => void;
  /** Optional callback after a plate is saved to Pocket. */
  onSavedToPocket?: (item: PocketItem) => void;
}

const ROLE_OPTIONS: Array<{ value: VisualReferenceRole; label: string }> = [
  { value: 'character', label: 'Subject / Doll' },
  { value: 'garment', label: 'Garment / Wardrobe' },
  { value: 'object', label: 'Object / Specimen' },
  { value: 'material', label: 'Material / Texture' },
  { value: 'composition', label: 'Composition / Scene' },
  { value: 'palette', label: 'Palette / Chromatic' },
  { value: 'style', label: 'Style / Treatment' },
  { value: 'editorial', label: 'Semantic / Concept' },
  { value: 'image', label: 'Visual Plate' },
];

const ASPECT_RATIOS = ['3:4', '4:5', '1:1', '2:3', '4:3', '16:9', '9:16'] as const;

interface GeneratedPlateResult {
  imageUrl: string;
  title: string;
  compiledPrompt: string;
  aspectRatio: string;
  modelUsed: string;
  visualRefCount: number;
  textOnlyRefCount: number;
  appliedTreatmentLabel?: string;
  fallbackNotice?: string;
  createdAt: number;
}

export const StandaloneImageStudio: React.FC<StandaloneImageStudioProps> = ({
  uid,
  variant = 'darkroom',
  externalPrompt,
  externalBindings,
  externalBindingsVersion,
  externalCorrelationBrief,
  initialStyleMode = 'editorial',
  initialTreatmentId = null,
  onOpenInDarkroom,
  onCritiqueInSalon,
  onSavedToPocket,
}) => {
  const uploadRef = useRef<HTMLInputElement>(null);

  const {
    catalog,
    dolls,
    treatments,
    isLoading: isLoadingArchive,
    refresh: refreshArchiveCatalog,
    prependUploadedItem,
  } = useArchiveReferenceCatalog(uid);

  const [boundRefs, setBoundRefs] = useState<BoundStandaloneReference[]>([]);
  const [liveCorrelationBrief, setLiveCorrelationBrief] = useState<string | null>(
    externalCorrelationBrief || null
  );

  const [prompt, setPrompt] = useState(externalPrompt || '');
  const [styleMode, setStyleMode] = useState<'editorial' | 'photographic' | 'anime'>(
    initialStyleMode
  );
  const [aspectRatio, setAspectRatio] = useState<string>('3:4');
  const [studioQuality, setStudioQuality] = useState<boolean>(true);
  const [selectedTreatmentId, setSelectedTreatmentId] = useState<string>(initialTreatmentId || '');

  const { user, login } = useUser();
  const isSignedInAccount = Boolean(user && !user.isAnonymous && !user.uid.startsWith('ghost_'));

  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genRequiresSignIn, setGenRequiresSignIn] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [result, setResult] = useState<GeneratedPlateResult | null>(null);
  const [history, setHistory] = useState<GeneratedPlateResult[]>([]);
  const [isSavingPocket, setIsSavingPocket] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  useEffect(() => {
    if (isSignedInAccount && genRequiresSignIn) {
      setGenRequiresSignIn(false);
      setGenError(null);
    }
  }, [isSignedInAccount, genRequiresSignIn]);

  useEffect(() => {
    if (externalPrompt && externalPrompt.trim()) {
      setPrompt(externalPrompt);
    }
  }, [externalPrompt]);

  useEffect(() => {
    if (externalBindings && externalBindings.length > 0) {
      setBoundRefs((prev) => {
        const existingIds = new Set(prev.map((r) => r.id));
        const additions: BoundStandaloneReference[] = [];
        for (const item of externalBindings) {
          if (!existingIds.has(item.id)) {
            additions.push({ ...item, role: item.defaultRole });
            existingIds.add(item.id);
          }
        }
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    }
  }, [externalBindings, externalBindingsVersion]);

  useEffect(() => {
    if (externalCorrelationBrief) {
      setLiveCorrelationBrief(externalCorrelationBrief);
    }
  }, [externalCorrelationBrief]);

  useEffect(() => {
    setStyleMode(initialStyleMode);
  }, [initialStyleMode]);

  useEffect(() => {
    if (initialTreatmentId) {
      setSelectedTreatmentId(initialTreatmentId);
    }
  }, [initialTreatmentId]);

  const boundIds = useMemo(() => new Set(boundRefs.map((r) => r.id)), [boundRefs]);

  const activeTreatment = useMemo(
    () => treatments.find((t) => t.id === selectedTreatmentId) || null,
    [treatments, selectedTreatmentId]
  );

  const toggleBindItem = (item: StandaloneReferenceItem) => {
    setBoundRefs((prev) => {
      if (prev.some((r) => r.id === item.id)) {
        return prev.filter((r) => r.id !== item.id);
      }
      return [...prev, { ...item, role: item.defaultRole }];
    });
  };

  const updateBoundRole = (id: string, role: VisualReferenceRole) => {
    setBoundRefs((prev) => prev.map((r) => (r.id === id ? { ...r, role } : r)));
  };

  const updateBoundNote = (id: string, note: string) => {
    setBoundRefs((prev) => prev.map((r) => (r.id === id ? { ...r, note } : r)));
  };

  const insertHandleIntoPrompt = (handle: string) => {
    const token = `@${handle}`;
    setPrompt((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return token;
      if (trimmed.includes(token)) return prev;
      return `${trimmed} ${token}`;
    });
  };

  const handleBatchBindItems = (items: StandaloneReferenceItem[], brief?: string) => {
    setBoundRefs((prev) => {
      const seen = new Set(prev.map((r) => r.id));
      const additions: BoundStandaloneReference[] = [];
      for (const item of items) {
        if (!seen.has(item.id) && item.allowGeneration) {
          additions.push({ ...item, role: item.defaultRole });
          seen.add(item.id);
        }
      }
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
    if (brief && !prompt.trim()) {
      setPrompt(brief);
    }
  };

  const handleUploadLocalReference = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = String(ev.target?.result || '');
      if (!dataUrl.startsWith('data:image/')) return;
      const now = Date.now();
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'Uploaded Plate';
      const handle = baseName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24) || `upload-${String(now).slice(-4)}`;
      const uploadedItem: StandaloneReferenceItem = {
        id: `upload:${now}`,
        sourceId: `upload_${now}`,
        category: 'upload',
        sourceCollection: 'upload',
        title: baseName,
        subtitle: 'Uploaded Visual Reference',
        handle,
        summary: `Directly uploaded visual plate (${file.name}).`,
        imageUrl: dataUrl,
        nativeImageInput: isNativeRasterImageInput(dataUrl) ? dataUrl : undefined,
        defaultRole: 'image',
        tags: ['upload', 'visual'],
        allowGeneration: true,
      };
      prependUploadedItem(uploadedItem);
      setBoundRefs((prev) => [...prev, { ...uploadedItem, role: 'image' }]);
    };
    reader.readAsDataURL(file);
  };

  const compiledPreview = useMemo(
    () =>
      compileStandaloneImageRequest({
        prompt,
        attachments: boundRefs,
        aspectRatio,
        size: studioQuality ? '2K' : '1K',
        studioQuality,
        styleMode,
        treatment: activeTreatment,
        correlationSummary: liveCorrelationBrief,
      }),
    [prompt, boundRefs, aspectRatio, studioQuality, styleMode, activeTreatment, liveCorrelationBrief]
  );

  const handleGenerateStandalonePlate = async () => {
    if (!prompt.trim() && boundRefs.length === 0) {
      setGenError('Enter an art direction prompt or attach at least one archive item first.');
      return;
    }
    setIsGenerating(true);
    setGenError(null);
    setGenRequiresSignIn(false);
    setSavedNotice(null);
    try {
      const compiled = compileStandaloneImageRequest({
        prompt,
        attachments: boundRefs,
        aspectRatio,
        size: studioQuality ? '2K' : '1K',
        studioQuality,
        styleMode,
        treatment: activeTreatment,
        correlationSummary: liveCorrelationBrief,
      });

      const response = await translateVisualAssetWithProvider({
        prompt: compiled.prompt,
        aspectRatio: compiled.aspectRatio as AspectRatio,
        size: compiled.size,
        studioQuality: compiled.studioQuality,
        translationMode: compiled.translationMode,
        referenceImages: compiled.referenceImages,
        allowFallbackToInterpretation: compiled.allowFallbackToInterpretation,
      });

      if (!response.imageUrl) {
        throw new Error(
          response.fallbackNotice ||
            'Image synthesis returned no plate image. Check your prompt or provider availability.'
        );
      }

      const generatedTitle =
        prompt.trim().slice(0, 56) ||
        (boundRefs[0] ? `Study with ${boundRefs[0].title}` : 'Standalone Archival Plate');

      const plate: GeneratedPlateResult = {
        imageUrl: response.imageUrl,
        title: generatedTitle,
        compiledPrompt: compiled.prompt,
        aspectRatio: compiled.aspectRatio,
        modelUsed: response.model || 'gemini-image',
        visualRefCount: response.transmittedVisualRefIds?.length ?? compiled.visualRefCount,
        textOnlyRefCount: compiled.textOnlyRefCount,
        appliedTreatmentLabel: compiled.appliedTreatmentLabel,
        fallbackNotice: response.fallbackNotice,
        createdAt: Date.now(),
      };

      setResult(plate);
      setHistory((prev) => [plate, ...prev].slice(0, 8));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('mimi:meaningful-creation'));
      }
    } catch (err: any) {
      const isAuthErr =
        err?.code === 'AUTH_REQUIRED' ||
        err?.status === 401 ||
        /missing firebase id token|sign in with google/i.test(String(err?.message || ''));
      setGenRequiresSignIn(isAuthErr);
      setGenError(
        isAuthErr
          ? 'Sign in with Google to run Darkroom Synthesis (your session token is missing or expired).'
          : err?.message || 'Standalone image synthesis failed.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveToPocket = async () => {
    if (!result) return;
    setIsSavingPocket(true);
    setSavedNotice(null);
    try {
      const now = Date.now();
      const refSummary =
        boundRefs.length > 0
          ? `Bound refs: ${boundRefs.map((r) => `@${r.handle} (${r.category})`).join(', ')}`
          : '';
      const item: PocketItem = {
        id: `pocket_plate_${now.toString(36)}`,
        userId: uid,
        type: 'saved_plate',
        source:
          variant === 'salon'
            ? 'curatorial_salon_standalone'
            : 'darkroom_standalone_synthesis',
        approvalState: 'approved',
        savedAt: now,
        content: {
          imageUrl: result.imageUrl,
          plateHeadline: result.title,
          aspectRatio: result.aspectRatio,
          prompt: prompt.trim() || result.compiledPrompt.slice(0, 500),
          textExcerpt: [
            result.appliedTreatmentLabel ? `Treatment: ${result.appliedTreatmentLabel}` : '',
            refSummary,
          ]
            .filter(Boolean)
            .join(' · '),
        },
      };
      const saved = await saveCompletePocketItem(uid, item);
      setSavedNotice('Saved standalone plate to Pocket archive.');
      onSavedToPocket?.(saved);
      void refreshArchiveCatalog(false);
    } catch (err: any) {
      setGenError(err?.message || 'Could not save plate to Pocket.');
    } finally {
      setIsSavingPocket(false);
    }
  };

  const handleDownloadPlate = () => {
    if (!result?.imageUrl) return;
    const link = document.createElement('a');
    link.href = result.imageUrl;
    link.download = `${result.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'mimi-plate'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const isSalon = variant === 'salon';

  return (
    <div
      data-testid={isSalon ? 'salon-standalone-image-studio' : 'darkroom-standalone-image-studio'}
      className={isSalon ? 'space-y-4' : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'}
    >
      {/* COMPOSER + CROSS-CHAMBER REFERENCE BINDER */}
      <div className={isSalon ? 'space-y-4' : 'lg:col-span-7 space-y-5'}>
        {/* Header + Prompt + Technical Controls */}
        <div className="border border-black/12 dark:border-white/12 bg-white dark:bg-[#171615] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-black/8 dark:border-white/8">
            <div>
              <div className="flex items-center gap-2 text-[9px] font-mono uppercase tracking-[0.22em] text-black/55 dark:text-white/55">
                <ImageIcon className="w-3.5 h-3.5 text-[#8A5A36] dark:text-[#D9B694]" />
                <span>Standalone Plate Synthesizer</span>
              </div>
              <p className="mt-1 text-[11px] font-serif italic text-black/65 dark:text-white/65">
                Compose a standalone image referencing any Doll, Specimen, Semantic slip, Wardrobe piece, Edit, Pocket artifact, or Darkroom Treatment.
              </p>
            </div>
            <div className="text-[9px] font-mono uppercase tracking-[0.16em] text-black/50 dark:text-white/50 tabular-nums">
              {compiledPreview.visualRefCount}/{MAX_NATIVE_VISUAL_REFERENCES} visual ·{' '}
              {compiledPreview.textOnlyRefCount} text refs
            </div>
          </div>

          {/* Prompt Textarea */}
          <div className="space-y-1.5">
            <label className="block text-[9px] font-mono uppercase tracking-[0.2em] text-black/55 dark:text-white/55">
              Plate Direction &amp; Scene Brief
            </label>
            <textarea
              rows={isSalon ? 3 : 4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the standalone image (use @handles from your bound Dolls, Wardrobe, Specimens, Semantics, Edits, or Pocket items)..."
              className="w-full px-3 py-2.5 text-xs leading-relaxed bg-[#FAF8F5] dark:bg-[#11100F] border border-black/15 dark:border-white/15 text-black dark:text-white placeholder:text-black/35 dark:placeholder:text-white/35 focus:outline-none focus:border-black dark:focus:border-white resize-y"
            />
          </div>

          {/* Technical Controls Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-[9px] font-mono uppercase tracking-[0.18em] text-black/50 dark:text-white/50">
                Style Register
              </label>
              <select
                aria-label="Standalone image style register"
                value={styleMode}
                onChange={(e) => setStyleMode(e.target.value as any)}
                className="w-full px-2.5 py-2 text-[11px] font-mono bg-[#FAF8F5] dark:bg-[#11100F] border border-black/15 dark:border-white/15 text-black dark:text-white focus:outline-none"
              >
                <option value="editorial">Editorial Plate</option>
                <option value="photographic">Medium-Format Photo</option>
                <option value="anime">Stylized Anime Plate</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[9px] font-mono uppercase tracking-[0.18em] text-black/50 dark:text-white/50">
                Frame Ratio
              </label>
              <select
                aria-label="Standalone image aspect ratio"
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                className="w-full px-2.5 py-2 text-[11px] font-mono bg-[#FAF8F5] dark:bg-[#11100F] border border-black/15 dark:border-white/15 text-black dark:text-white focus:outline-none tabular-nums"
              >
                {ASPECT_RATIOS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[9px] font-mono uppercase tracking-[0.18em] text-black/50 dark:text-white/50">
                Darkroom Treatment
              </label>
              <select
                aria-label="Apply Darkroom Treatment"
                value={selectedTreatmentId}
                onChange={(e) => setSelectedTreatmentId(e.target.value)}
                className="w-full px-2.5 py-2 text-[11px] font-mono bg-[#FAF8F5] dark:bg-[#11100F] border border-black/15 dark:border-white/15 text-black dark:text-white focus:outline-none"
              >
                <option value="">None (Natural Render)</option>
                {treatments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.catalogueCode ? `${t.catalogueCode} · ` : ''}
                    {t.name} (v{t.version || 1})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Active Bound References Manifest */}
          <div className="space-y-2 pt-2 border-t border-black/8 dark:border-white/8">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-black/55 dark:text-white/55">
                Attached References ({boundRefs.length})
              </span>
              {boundRefs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setBoundRefs([])}
                  className="text-[9px] font-mono uppercase tracking-[0.15em] text-black/45 dark:text-white/45 hover:text-black dark:hover:text-white cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {boundRefs.length === 0 ? (
              <p className="text-[11px] font-serif italic text-black/45 dark:text-white/45 py-1">
                No archive items attached yet — select any Doll, Specimen, Semantic slip, Wardrobe item, Edit, or Pocket artifact below.
              </p>
            ) : (
              <div className="space-y-2">
                {boundRefs.map((ref) => {
                  const hasNative = Boolean(ref.nativeImageInput);
                  return (
                    <div
                      key={ref.id}
                      className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 p-2 border border-black/12 dark:border-white/12 bg-[#FAF8F5] dark:bg-[#11100F]"
                    >
                      {ref.imageUrl ? (
                        <img
                          src={ref.imageUrl}
                          alt={ref.title}
                          className="w-10 h-10 object-cover border border-black/10 dark:border-white/10 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 shrink-0 border border-black/10 dark:border-white/10 flex items-center justify-center text-[8px] font-mono uppercase text-black/50 dark:text-white/50">
                          {ref.category.slice(0, 4)}
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-medium text-black dark:text-white truncate">
                            {ref.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => insertHandleIntoPrompt(ref.handle)}
                            title={`Insert @${ref.handle} into prompt`}
                            className="text-[9px] font-mono text-[#8A5A36] dark:text-[#D9B694] hover:underline whitespace-nowrap cursor-pointer"
                          >
                            @{ref.handle}
                          </button>
                          <span className="text-[8.5px] font-mono uppercase tracking-[0.14em] text-black/45 dark:text-white/45 whitespace-nowrap">
                            · {hasNative ? 'Visual + Text' : 'Text Directive'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            aria-label={`Role for ${ref.title}`}
                            value={ref.role}
                            onChange={(e) =>
                              updateBoundRole(ref.id, e.target.value as VisualReferenceRole)
                            }
                            className="px-1.5 py-0.5 text-[9px] font-mono uppercase bg-white dark:bg-[#191817] border border-black/12 dark:border-white/12 text-black/75 dark:text-white/75 focus:outline-none"
                          >
                            {ROLE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={ref.note || ''}
                            onChange={(e) => updateBoundNote(ref.id, e.target.value)}
                            placeholder="Optional binding note (e.g. wear draped over shoulders)..."
                            className="flex-1 min-w-[140px] px-2 py-0.5 text-[10px] bg-white dark:bg-[#191817] border border-black/10 dark:border-white/10 text-black dark:text-white placeholder:text-black/35 dark:placeholder:text-white/35 focus:outline-none"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleBindItem(ref)}
                        aria-label={`Remove ${ref.title}`}
                        className="p-1 text-black/45 dark:text-white/45 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quality + Generate CTA */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-black/8 dark:border-white/8">
            <label className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-black/65 dark:text-white/65 cursor-pointer">
              <input
                type="checkbox"
                checked={studioQuality}
                onChange={(e) => setStudioQuality(e.target.checked)}
                className="accent-black dark:accent-white"
              />
              <span>2K Studio Fidelity</span>
            </label>

            <button
              type="button"
              data-testid={isSalon ? 'salon-generate-standalone-btn' : 'darkroom-generate-standalone-btn'}
              onClick={handleGenerateStandalonePlate}
              disabled={isGenerating}
              className="px-5 py-2.5 bg-black text-white dark:bg-white dark:text-black text-[10px] font-mono uppercase tracking-[0.2em] flex items-center gap-2 hover:opacity-90 disabled:opacity-45 whitespace-nowrap cursor-pointer transition-opacity"
            >
              {isGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{isGenerating ? 'Synthesizing Plate…' : 'Synthesize Standalone Image'}</span>
            </button>
          </div>

          {genError && (
            <div
              role="alert"
              className="p-3 border border-rose-500/30 bg-rose-500/8 text-[11px] font-mono text-rose-700 dark:text-rose-300 flex flex-wrap items-center justify-between gap-2.5"
            >
              <span className="min-w-0 flex-1">{genError}</span>
              {genRequiresSignIn && (
                <button
                  type="button"
                  data-testid="standalone-synthesis-signin-btn"
                  disabled={isSigningIn}
                  onClick={async () => {
                    setIsSigningIn(true);
                    try {
                      await login();
                    } finally {
                      setIsSigningIn(false);
                    }
                  }}
                  className="px-3 py-1.5 bg-black text-white dark:bg-white dark:text-black text-[9.5px] font-mono uppercase tracking-[0.16em] hover:opacity-90 disabled:opacity-50 whitespace-nowrap cursor-pointer shrink-0"
                >
                  {isSigningIn ? 'Signing in…' : 'Sign in with Google'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Hidden file input for local visual reference upload */}
        <input
          ref={uploadRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleUploadLocalReference(f);
            e.target.value = '';
          }}
        />

        {/* Advanced Specimen Matrix Filter & Multidimensional Doll Correlation Workbench */}
        <SpecimenMatrixCorrelationPanel
          catalog={catalog}
          dolls={dolls}
          boundIds={boundIds}
          onToggleBind={toggleBindItem}
          onBatchBind={handleBatchBindItems}
          onCritiqueInSalon={onCritiqueInSalon}
          onCorrelationBriefChange={setLiveCorrelationBrief}
          onRefreshArchive={() => void refreshArchiveCatalog(true)}
          isLoadingArchive={isLoadingArchive}
          onTriggerUpload={() => uploadRef.current?.click()}
          layout="embedded"
          testId={
            isSalon
              ? 'salon-standalone-matrix-panel'
              : 'darkroom-synthesis-matrix-panel'
          }
        />
      </div>

      {/* OUTPUT PLATE STAGE */}
      <div className={isSalon ? 'space-y-3' : 'lg:col-span-5 lg:sticky lg:top-20 space-y-4'}>
        <div className="border border-black/12 dark:border-white/12 bg-white dark:bg-[#171615] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-black/8 dark:border-white/8">
            <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-black/60 dark:text-white/60">
              Synthesized Standalone Plate
            </span>
            {result && (
              <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-black/45 dark:text-white/45 tabular-nums">
                {result.aspectRatio} · {result.visualRefCount} visual / {result.textOnlyRefCount} text
              </span>
            )}
          </div>

          {result ? (
            <div className="space-y-3">
              <div className="border border-black/10 dark:border-white/10 bg-[#FAF8F5] dark:bg-[#100F0E] overflow-hidden">
                <img
                  src={result.imageUrl}
                  alt={result.title}
                  className="w-full h-auto max-h-[520px] object-contain mx-auto"
                />
              </div>

              <div className="space-y-1 text-[10px] font-mono text-black/55 dark:text-white/55">
                <div className="text-black dark:text-white font-serif italic text-sm">
                  {result.title}
                </div>
                <div>
                  Model: {result.modelUsed}
                  {result.appliedTreatmentLabel ? ` · Treatment: ${result.appliedTreatmentLabel}` : ''}
                </div>
                {result.fallbackNotice && (
                  <p className="text-amber-700 dark:text-amber-300">{result.fallbackNotice}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/8 dark:border-white/8">
                <button
                  type="button"
                  onClick={handleSaveToPocket}
                  disabled={isSavingPocket}
                  className="px-3.5 py-2 bg-black text-white dark:bg-white dark:text-black text-[9px] font-mono uppercase tracking-[0.18em] flex items-center gap-1.5 hover:opacity-90 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  {isSavingPocket ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Plus className="w-3 h-3" />
                  )}
                  <span>Save to Pocket</span>
                </button>

                {onOpenInDarkroom && (
                  <button
                    type="button"
                    onClick={() => onOpenInDarkroom(result.imageUrl, result.title)}
                    className="px-3 py-2 border border-black/20 dark:border-white/20 text-[9px] font-mono uppercase tracking-[0.16em] text-black dark:text-white hover:border-black dark:hover:border-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-3 h-3" />
                    <span>Grade in Darkroom</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDownloadPlate}
                  className="px-3 py-2 border border-black/15 dark:border-white/15 text-[9px] font-mono uppercase tracking-[0.16em] text-black/75 dark:text-white/75 hover:text-black dark:hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3 h-3" />
                  <span>PNG</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(result.compiledPrompt);
                    setCopiedPrompt(true);
                    setTimeout(() => setCopiedPrompt(false), 1500);
                  }}
                  className="px-3 py-2 border border-black/15 dark:border-white/15 text-[9px] font-mono uppercase tracking-[0.16em] text-black/75 dark:text-white/75 hover:text-black dark:hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {copiedPrompt ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedPrompt ? 'Copied' : 'Prompt'}</span>
                </button>
              </div>

              {savedNotice && (
                <p className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300">
                  {savedNotice}
                </p>
              )}
            </div>
          ) : (
            <div className="aspect-3/4 border border-dashed border-black/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-[#11100F] flex flex-col items-center justify-center p-6 text-center space-y-2">
              <ImageIcon className="w-7 h-7 text-black/25 dark:text-white/25" />
              <p className="font-serif italic text-sm text-black/65 dark:text-white/65">
                Ready for standalone plate synthesis
              </p>
              <p className="text-[10px] font-mono text-black/45 dark:text-white/45 max-w-xs leading-relaxed">
                Bind any combination of Dolls, Specimens, Semiotic slips, Wardrobe garments, Curatorial Edits, Pocket artifacts, and a Darkroom Treatment to render a standalone plate.
              </p>
            </div>
          )}

          {/* Session Plate Strip */}
          {history.length > 1 && (
            <div className="pt-3 border-t border-black/8 dark:border-white/8 space-y-2">
              <span className="block text-[9px] font-mono uppercase tracking-[0.18em] text-black/50 dark:text-white/50">
                Session Plates ({history.length})
              </span>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {history.map((item) => (
                  <button
                    key={item.createdAt}
                    type="button"
                    onClick={() => setResult(item)}
                    className={`w-14 h-16 shrink-0 border overflow-hidden cursor-pointer ${
                      result?.createdAt === item.createdAt
                        ? 'border-black dark:border-white'
                        : 'border-black/15 dark:border-white/15 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

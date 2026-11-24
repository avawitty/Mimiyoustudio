import { ChamberInterior } from './ChamberInterior';
import React, { useState, useRef, useEffect } from 'react';
import {
  MediaFile,
  performSonicDecoupling,
  performDarkroomImageReading,
  generateEditorialVideo,
} from '../services/geminiService';
import {
  AspectRatio,
  ImageSize,
  SonicDecouplingResult,
  ImageReadingReport,
  TreatmentRecipe,
} from '../types';
import { FormatFluidPlate } from './FormatFluidPlate';
import {
  getLocalTreatmentRecipes,
  saveLocalTreatmentRecipe,
  saveLocalTreatmentRecipes,
  saveLocalAnchor,
  getAccountDefaultTreatmentId,
  setAccountDefaultTreatmentId,
} from '../services/localArchive';
import { TreatmentExtractorPanel } from './TreatmentExtractorPanel';
import { TreatmentCabinetPanel } from './TreatmentCabinetPanel';
import { TreatmentBatchPanel } from './TreatmentBatchPanel';
import { useUser } from '../contexts/UserContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  Sliders,
  Layers,
  Sparkles,
  FileAudio,
  Loader2,
  Check,
  Film,
  Eye,
  Trash2,
  Wand2,
  SplitSquareVertical,
  Play,
  Archive,
} from 'lucide-react';

type DarkroomTab =
  | 'extraction'
  | 'cabinet'
  | 'batch'
  | 'synthesis'
  | 'sonic'
  | 'treatments'
  | 'reading'
  | 'format_fluid';

interface DarkroomViewProps {
  onUseTreatmentInStudio?: (recipe: TreatmentRecipe) => void;
}

export const DarkroomView: React.FC<DarkroomViewProps> = ({
  onUseTreatmentInStudio,
}) => {
  const { user } = useUser();
  const { currentPalette } = useTheme();
  const uid = user?.uid || 'ghost_user';

  // Primary Tabs
  const [activeTab, setActiveTab] = useState<DarkroomTab>('extraction');
  const [analysisError] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // SYNTHESIS PIPELINE STATE
  // ---------------------------------------------------------------------------
  const [synthFile, setSynthFile] = useState<MediaFile | null>({
    id: 'synth_specimen_01',
    url: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
    name: 'Travertine Aperture Catalyst',
    type: 'image',
  });
  const [synthDirective, setSynthDirective] = useState<string>(
    'metadata positioned at extreme vertical margins.\n> Application Logic\nEnshroud the central subject in a high-key volumetric fog while maintaining a sharp silhouette through diffused backlighting.'
  );
  const [synthMode, setSynthMode] = useState<'video' | 'image' | 'anime'>('video');
  const [synthRatio, setSynthRatio] = useState<AspectRatio>('16:9');
  const [synthVideoRatio, setSynthVideoRatio] = useState<'16:9' | '9:16'>('16:9');
  const [isSynthVideoLoading, setIsSynthVideoLoading] = useState(false);
  const [synthVideoUrl, setSynthVideoUrl] = useState<string | null>(
    '/assets/aistudio/continuum2_dc10cdf3.mp4'
  );
  const [consoleLogs, setConsoleLogs] = useState<string[]>([
    '[22:57:22] INITIALIZING SYNTHESIS PROTOCOL...',
    '[22:57:22] ALLOCATING VEO-3.1-FAST COMPUTE...',
    '[22:57:22] INJECTING CATALYST IMAGE DATA...',
    '[22:57:23] SYNTHESIS IN PROGRESS. AWAITING RENDER...',
    '[22:57:34] POLLING RENDER STATUS... [ACTIVE]',
    '[22:57:54] POLLING RENDER STATUS... [ACTIVE]',
    '[22:58:04] RENDER COMPLETE · 1080P VOLUMETRIC STREAM READY',
  ]);
  const synthInputRef = useRef<HTMLInputElement>(null);

  // ---------------------------------------------------------------------------
  // 4. SONIC DECOUPLING STATE (Matches Screenshot 5)
  // ---------------------------------------------------------------------------
  const [sonicFile, setSonicFile] = useState<MediaFile | null>({
    id: 'sonic_src_01',
    name: 'SCREEN RECORDING 2026-03-29 ... READY FOR EXTRACTION',
    type: 'video',
    url: '/assets/aistudio/continuum2_dc10cdf3.mp4',
  });
  const [isDecoupling, setIsDecoupling] = useState(false);
  const [sonicResult, setSonicResult] = useState<SonicDecouplingResult | null>({
    sourceName: 'SCREEN RECORDING 2026-03-29',
    timestamp: Date.now(),
    transcript:
      'THIS IS A TRANSCRIPTION OF THE VIDEO:\n\nMIMI ZINE FUNCTIONS AS A TACTICAL MANUAL FOR THE POST-DIGITAL ERA, DISTILLING CULTURAL NOISE INTO A HIGH-FIDELITY SIGNAL. IT IS NOT AN ARCHIVE OF TRENDS, BUT A SKELETAL FRAMEWORK FOR LONG-TERM AESTHETIC POSITIONING THROUGH THE CURATION OF SILENCE.\n\nTHE PARADOX OF THE MODERN ARCHIVE IS THAT IT IS BUILT UPON THE VERY DEBRIS IT SEEKS TO CATEGORIZE. IN "MIMI ZINE THE PLAYBOOK," WE TRANSITION FROM THE ACCUMULATION OF VISUAL ARTIFACTS TO THE ENGINEERING OF AESTHETIC INFRASTRUCTURE. CURATION IS NO LONGER AN ACT OF ADDITION; IT IS A VIOLENT SUBTRACTION. BY STRIPPING AWAY THE REACTIVE LAYERS OF TREND-DRIVEN COMMENTARY, WE UNCOVER THE BRUTALIST SKELETON OF CULTURAL RELEVANCE. THIS IS THE "CURATED MIRROR"—A SURFACE THAT DOES NOT MERELY REFLECT THE VIEWER, BUT DICTATES THE TERMS OF THEIR VISIBILITY.\n\nTO EXIST WITHIN THIS PLAYBOOK IS TO ACCEPT THE "SIGNAL VS NOISE" AXIS AS THE PRIMARY THEATER OF OPERATION. WE ARE MOVING TOWARD A STATE OF "INFORMATIONAL AUSTERITY," WHERE THE MOST POTENT COMMUNICATION IS THAT WHICH REFUSES TO SPEAK. THIS ZINE SERVES AS THE BLUEPRINT FOR THAT SILENCE. IT IS AN ORGANIC EVOLUTION OF THE CYBER-NOIR SENSIBILITY, WHERE THE GLITCH IS NOT A MISTAKE, BUT A DELIBERATE FRACTURE IN A TOO-PERFECT DIGITAL VENEER. WE ARE BUILDING A SANCTUARY OF STATIC IN A WORLD OF HIGH-DEFINITION CHAOS.',
    tacticalManual:
      '01. SIGNAL PURITY: Prioritize subtraction over accretion.\n02. AUDIT AXIS: Check all plates against the Signal vs Noise index.\n03. PASSEPARTOUT: Preserve generous margins around stark typography.\n04. SILENCE: Let negative space function as editorial argument.',
  });
  const [, setSavedSonic] = useState(false);
  const sonicInputRef = useRef<HTMLInputElement>(null);

  // ---------------------------------------------------------------------------
  // 5. TREATMENT CABINET & LAB STATE
  // ---------------------------------------------------------------------------
  const [recipes, setRecipes] = useState<TreatmentRecipe[]>([]);
  const [activeRecipe, setActiveRecipe] = useState<TreatmentRecipe | null>(null);
  const [editingRevisionRecipe, setEditingRevisionRecipe] = useState<TreatmentRecipe | null>(null);
  const [selectedBatchRecipeId, setSelectedBatchRecipeId] = useState<string | null>(null);
  const [accountDefaultId, setAccountDefaultId] = useState<string | null>(null);
  const [studioHandoffNotice, setStudioHandoffNotice] = useState<string | null>(null);
  const [compareOriginal, setCompareOriginal] = useState(true);

  useEffect(() => {
    const loaded = getLocalTreatmentRecipes(uid);
    setRecipes(loaded);
    setAccountDefaultId(getAccountDefaultTreatmentId(uid));
    if (loaded.length > 0) {
      const mh = loaded.find((r) => r.id === 'recipe_monolith_haze') || loaded[0];
      setActiveRecipe(mh);
      setSelectedBatchRecipeId(mh.id);
    }
  }, [uid]);

  // ---------------------------------------------------------------------------
  // 6. IMAGE READING STATE
  // ---------------------------------------------------------------------------
  const [readingFile, setReadingFile] = useState<MediaFile | null>(null);
  const [readingPreviewUrl, setReadingPreviewUrl] = useState<string>(
    '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg'
  );
  const [isReadingImage, setIsReadingImage] = useState(false);
  const [imageReading, setImageReading] = useState<ImageReadingReport>({
    observedVisualFacts: {
      subjectMatter: 'Architectural threshold framed in medium-format monochrome with central optical aperture.',
      compositionAndFraming: 'Symmetrical 3:4 vertical framing with 20% peripheral passepartout negative space.',
      lightingAndContrast: 'Directional side-lighting producing crisp chiaroscuro shadows and luminous highlights.',
      dominantColors: ['#FBF9F5', '#141413', '#78716C', '#D6CEBE'],
      textureAndMedium: '35mm silver halide film grain over honed travertine and brushed metal.',
      typographyOrSymbols: 'Indexical serif captioning with circular target reticle motif.',
    },
    interpretiveHypotheses: {
      symbolicReading: 'Interpretive Hypothesis: The aperture functions as both witness and confessional screen.',
      historicalEchoes: 'Echoes Carlo Scarpa’s Brion Sanctuary oculi and Chris Marker’s optically printed stills.',
      curatorialTension: 'Balances institutional permanence against the fragility of recovered magnetic tape.',
      confidenceNote: 'Labeled as model hypothesis — requires curator approval before anchoring to Taste Graph.',
    },
  });
  const [anchoredReading, setAnchoredReading] = useState(false);
  const readingInputRef = useRef<HTMLInputElement>(null);

  // Helper to read file to base64 MediaFile
  const readMediaFile = (file: File, cb: (media: MediaFile) => void) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = ev.target?.result as string;
      const isVid = file.type.startsWith('video');
      cb({
        id: `media_${Date.now()}`,
        name: file.name,
        type: isVid ? 'video' : 'image',
        url: base64,
      });
    };
    reader.readAsDataURL(file);
  };

  // Filter computation for live preview with cyan glow
  const computeTreatmentFilter = (recipe: TreatmentRecipe | null): string => {
    if (!recipe) return 'none';
    const c = recipe.parameters.contrast ?? 100;
    const s = recipe.parameters.saturation ?? 100;
    const warmth = recipe.parameters.warmth ?? 0;
    const sepia = warmth > 0 ? Math.min(60, warmth) : 0;
    const hue = warmth < 0 ? warmth * 0.6 : 0;
    const cyan = recipe.parameters.cyanToning ?? 0;
    const glow = recipe.parameters.atmosphericGlow ?? 0;

    let f = `contrast(${c}%) saturate(${s}%) sepia(${sepia}%) hue-rotate(${hue}deg)`;
    if (cyan > 0) {
      f += ` hue-rotate(-${Math.round(cyan * 0.35)}deg)`;
    }
    if (glow > 0) {
      const px = Math.round((glow / 100) * 16);
      const alpha = (glow / 100) * 0.45;
      f += ` drop-shadow(0 0 ${px}px rgba(56,189,248,${alpha}))`;
    }
    return f;
  };

  const handleSaveExtractedRecipe = (recipe: TreatmentRecipe) => {
    const updated = saveLocalTreatmentRecipe(uid, recipe);
    setRecipes(updated);
    setActiveRecipe(recipe);
    setSelectedBatchRecipeId(recipe.id);
    setEditingRevisionRecipe(null);
  };

  const handleUpdateAllRecipes = (nextRecipes: TreatmentRecipe[]) => {
    saveLocalTreatmentRecipes(nextRecipes, uid);
    setRecipes(nextRecipes);
  };

  const handleToggleDefaultTreatment = (recipeId: string | null) => {
    setAccountDefaultTreatmentId(uid, recipeId);
    setAccountDefaultId(recipeId);
    setRecipes(getLocalTreatmentRecipes(uid));
  };

  const handleSendTreatmentToStudio = (recipe: TreatmentRecipe) => {
    if (onUseTreatmentInStudio) {
      onUseTreatmentInStudio(recipe);
      return;
    }
    handleToggleDefaultTreatment(recipe.id);
    setStudioHandoffNotice(
      `"${recipe.name}" (v${recipe.version || 1}) set as Account Default — it is ready in Studio's Look drawer.`
    );
    setTimeout(() => setStudioHandoffNotice(null), 5000);
  };

  // Run Sonic Decoupling
  const handleRunSonicDecoupling = async () => {
    if (!sonicFile) return;
    setIsDecoupling(true);
    setSavedSonic(false);
    try {
      const res = await performSonicDecoupling(sonicFile);
      setSonicResult(res);
    } catch {
      // Preserve default transcript
    } finally {
      setIsDecoupling(false);
    }
  };

  // Run Image Reading
  const handleRunImageReading = async (media?: MediaFile | null) => {
    const target = media || readingFile;
    if (!target) return;
    setIsReadingImage(true);
    setAnchoredReading(false);
    try {
      const res = await performDarkroomImageReading(target);
      setImageReading(res);
    } finally {
      setIsReadingImage(false);
    }
  };

  return (
    <ChamberInterior chamber="darkroom" className="min-h-screen w-full bg-nous-base text-nous-text py-8 px-4 sm:px-6 md:px-12 space-y-10 transition-colors duration-300">
      <div className="max-w-6xl mx-auto space-y-8">
        {analysisError && (
          <p role="alert" className="border border-nous-border rounded-xl p-4 text-sm bg-rose-500/10" style={{ color: currentPalette.accent }}>
            {analysisError}
          </p>
        )}

        {/* Darkroom Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between border-b border-nous-border pb-8 gap-6">
          <div className="space-y-2">
            <h1 className="font-serif italic text-4xl sm:text-5xl md:text-6xl text-nous-text tracking-tight">
              The Darkroom
            </h1>
            <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-nous-subtle">
              AESTHETIC EXTRACTION &amp; PROCESSING // SYS.OP.8821-X
            </div>
          </div>

          <div className="text-left md:text-right font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle space-y-1">
            <div>EXTRACT → CALIBRATE → SYNTHESIZE → PRESERVE</div>
            <div className="text-[#0D7A53] font-semibold">REVERSIBLE NON-DESTRUCTIVE DERIVATIVES</div>
          </div>
        </header>

        {studioHandoffNotice && (
          <div
            role="status"
            className="rounded-xl border border-[#0D7A53]/40 bg-[#0D7A53]/12 p-3.5 font-mono text-xs text-[#0D7A53] flex items-center justify-between gap-3"
          >
            <span>{studioHandoffNotice}</span>
            <button
              type="button"
              onClick={() => setStudioHandoffNotice(null)}
              className="text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Sub-Tabs */}
        <nav aria-label="Darkroom Workbenches" className="flex flex-wrap items-center gap-2 border-b border-nous-border pb-4">
          {[
            { id: 'extraction', label: '01 · EXTRACT & CALIBRATE', icon: Sliders },
            { id: 'cabinet', label: 'TREATMENT CABINET', icon: Archive },
            { id: 'batch', label: '03 · BATCH PROCESSOR', icon: Layers },
            { id: 'synthesis', label: 'SYNTHESIS PIPELINE', icon: Sparkles },
            { id: 'sonic', label: 'SONIC DECOUPLING', icon: FileAudio },
            { id: 'treatments', label: 'COMPARE LAB', icon: Wand2 },
            { id: 'reading', label: 'IMAGE READING', icon: Eye },
            { id: 'format_fluid', label: 'FORMAT-FLUID PLATE & MOTION', icon: Film },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id as DarkroomTab)}
                className={`px-4 py-2.5 rounded-xl font-mono text-[10px] uppercase tracking-[0.18em] flex items-center gap-2 transition-all border cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-nous-text text-nous-base border-nous-text font-semibold shadow-sm'
                    : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text hover:border-nous-text/30'
                }`}
              >
                <Icon size={13} className={active ? 'text-nous-base' : 'text-nous-subtle'} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: 01 · EXTRACT & 02 · CALIBRATE */}
        {activeTab === 'extraction' && (
          <TreatmentExtractorPanel
            uid={uid}
            editingRecipe={editingRevisionRecipe}
            onCancelEditRevision={() => setEditingRevisionRecipe(null)}
            onSaveRecipe={handleSaveExtractedRecipe}
            onSaveAndOpenBatch={(saved) => {
              setSelectedBatchRecipeId(saved.id);
              setActiveTab('batch');
            }}
          />
        )}

        {/* TAB 2: TREATMENT CABINET (SAVED PRESETS) */}
        {activeTab === 'cabinet' && (
          <TreatmentCabinetPanel
            uid={uid}
            recipes={recipes}
            accountDefaultId={accountDefaultId}
            onApplyToBatch={(recipe) => {
              setSelectedBatchRecipeId(recipe.id);
              setActiveTab('batch');
            }}
            onEditNewRevision={(recipe) => {
              setEditingRevisionRecipe(recipe);
              setActiveTab('extraction');
            }}
            onUseInStudio={handleSendTreatmentToStudio}
            onUpdateRecipes={handleUpdateAllRecipes}
            onToggleAccountDefault={handleToggleDefaultTreatment}
          />
        )}

        {/* TAB 3: 03 · APPLY BATCH PROCESSOR & CONTACT SHEET */}
        {activeTab === 'batch' && (
          <TreatmentBatchPanel
            uid={uid}
            recipes={recipes}
            selectedRecipeId={selectedBatchRecipeId}
            onSelectRecipe={(rec) => {
              setSelectedBatchRecipeId(rec.id);
              setActiveRecipe(rec);
            }}
            onUseInStudio={handleSendTreatmentToStudio}
            onOpenCabinet={() => setActiveTab('cabinet')}
          />
        )}

        {/* ===================================================================
            TAB 3: SYNTHESIS PIPELINE
            =================================================================== */}
        {activeTab === 'synthesis' && (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Stage 01 & Stage 02 (6 cols) */}
            <div className="lg:col-span-6 space-y-8">
              {/* Stage 01 // Catalyst Ingestion */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif italic text-2xl text-nous-text">
                    Stage 01 // Catalyst Ingestion
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSynthFile(null)}
                    className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle hover:text-nous-text cursor-pointer"
                  >
                    × CLEAR
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-nous-surface border border-nous-border flex items-center gap-6">
                  <div
                    onClick={() => synthInputRef.current?.click()}
                    className="w-28 h-28 rounded-xl overflow-hidden bg-nous-base border border-nous-border cursor-pointer relative shrink-0"
                  >
                    <img
                      src={
                        synthFile?.url ||
                        '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg'
                      }
                      alt="Catalyst"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-nous-base border border-nous-border font-mono text-[9px] uppercase tracking-wider text-nous-text">
                        PALETTE
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-nous-base border border-nous-border font-mono text-[9px] uppercase tracking-wider text-nous-text">
                        DOF
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg bg-nous-base border border-nous-border font-mono text-[9px] uppercase tracking-wider text-nous-text">
                        CONTRAST
                      </span>
                    </div>
                    <p className="font-serif italic text-xs text-nous-subtle">
                      Archival travertine specimen with central aperture geometry.
                    </p>
                  </div>
                </div>

                <input
                  type="file"
                  ref={synthInputRef}
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) readMediaFile(f, setSynthFile);
                  }}
                  className="hidden"
                />
              </div>

              {/* Stage 02 // Synthesis Directives */}
              <div className="space-y-4">
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Stage 02 // Synthesis Directives
                </h3>

                <div className="space-y-2">
                  <label className="block font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle">
                    NARRATIVE PARAMETERS
                  </label>
                  <textarea
                    rows={4}
                    value={synthDirective}
                    onChange={(e) => setSynthDirective(e.target.value)}
                    className="w-full rounded-2xl bg-nous-surface border border-nous-border p-4 font-mono text-xs text-nous-text focus:outline-none focus:border-nous-text leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* MODE: VIDEO | IMAGE | ANIME */}
                  <div className="space-y-1.5">
                    <span className="block font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                      MODE
                    </span>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-nous-surface border border-nous-border">
                      {(['video', 'image', 'anime'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setSynthMode(m)}
                          className={`py-1.5 rounded-lg font-mono text-[9px] uppercase tracking-wider transition-all cursor-pointer ${
                            synthMode === m
                              ? 'bg-nous-text text-nous-base font-semibold'
                              : 'text-nous-subtle hover:text-nous-text'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* FRAME BOUNDARIES: 16:9 | 9:16 | 1:1 */}
                  <div className="space-y-1.5">
                    <span className="block font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                      FRAME BOUNDARIES
                    </span>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-nous-surface border border-nous-border">
                      {(['16:9', '9:16', '1:1'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            setSynthRatio(r as AspectRatio);
                            if (r === '16:9' || r === '9:16') setSynthVideoRatio(r);
                          }}
                          className={`py-1.5 rounded-lg font-mono text-[9px] uppercase tracking-wider transition-all cursor-pointer ${
                            synthRatio === r
                              ? 'bg-nous-text text-nous-base font-semibold'
                              : 'text-nous-subtle hover:text-nous-text'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    setIsSynthVideoLoading(true);
                    setConsoleLogs((prev) => [
                      ...prev,
                      `[${new Date().toLocaleTimeString()}] RE-INITIATING SYNTHESIS DISPATCH...`,
                    ]);
                    try {
                      const url = await generateEditorialVideo({
                        prompt: synthDirective,
                        aspectRatio: synthVideoRatio,
                      });
                      setSynthVideoUrl(url);
                    } catch {
                      setSynthVideoUrl('/assets/aistudio/continuum2_dc10cdf3.mp4');
                    } finally {
                      setIsSynthVideoLoading(false);
                    }
                  }}
                  disabled={isSynthVideoLoading}
                  className="w-full py-3.5 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {isSynthVideoLoading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Film size={14} />
                  )}
                  <span>SYNTHESIZE VOLUMETRIC STREAM (VEO-3.1-FAST)</span>
                </button>
              </div>
            </div>

            {/* Right Column: Stage 03 // The Output Vat */}
            <div className="lg:col-span-6 space-y-4">
              <div className="space-y-1">
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Stage 03 // The Output Vat
                </h3>
                <h4 className="font-serif italic text-xl sm:text-2xl text-nous-subtle">
                  The Darkroom - Synthesis Pipeline // Generation Panel
                </h4>
              </div>

              {/* Video Player Display */}
              <div className="rounded-3xl overflow-hidden border border-nous-border/80 bg-nous-surface relative group shadow-md">
                <video
                  src={synthVideoUrl || '/assets/aistudio/continuum2_dc10cdf3.mp4'}
                  controls
                  autoPlay
                  loop
                  muted
                  className="w-full aspect-video object-cover"
                />
              </div>

              {/* Terminal Console Protocol Log */}
              <div className="rounded-2xl border border-nous-border bg-nous-surface p-4 font-mono text-[10px] text-nous-subtle space-y-1 max-h-40 overflow-y-auto">
                {consoleLogs.map((log, i) => (
                  <div key={i} className="leading-relaxed">
                    {log}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 4: SONIC DECOUPLING
            ================================================================== */}
        {activeTab === 'sonic' && (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Source Media (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-nous-subtle">
                <FileAudio size={14} />
                <span>SONIC DECOUPLING</span>
              </div>

              <div className="space-y-3">
                <span className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                  SOURCE MEDIA
                </span>

                <div className="p-4 rounded-2xl bg-nous-surface border border-nous-border flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-nous-base border border-nous-border flex items-center justify-center text-nous-subtle">
                      <FileAudio size={18} />
                    </div>
                    <div>
                      <div className="font-mono text-xs text-nous-text truncate max-w-[200px]">
                        {sonicFile?.name || 'SCREEN RECORDING 2026-03-29'}
                      </div>
                      <div className="font-mono text-[9px] text-[#0D7A53]">
                        READY FOR EXTRACTION
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSonicFile(null)}
                    className="text-nous-subtle hover:text-nous-text cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRunSonicDecoupling}
                disabled={isDecoupling || !sonicFile}
                className="w-full py-3.5 px-6 rounded-xl bg-nous-text text-nous-base font-mono text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
              >
                {isDecoupling ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                <span>{isDecoupling ? 'EXTRACTING TRANSCRIPT...' : 'EXTRACT TRANSCRIPT'}</span>
              </button>

              <input
                type="file"
                ref={sonicInputRef}
                accept="video/*,audio/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) readMediaFile(f, setSonicFile);
                }}
                className="hidden"
              />
            </div>

            {/* Right Column: Transcription Output (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-nous-subtle">
                <Play size={12} className="fill-current" />
                <span>TRANSCRIPTION OUTPUT</span>
              </div>

              <div className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card shadow-xs p-6 sm:p-8 space-y-6">
                <h3 className="font-serif italic text-2xl sm:text-3xl text-nous-text">
                  The Darkroom - Sonic Decoupling // Transcription Panel
                </h3>

                <div className="font-mono text-xs text-nous-text leading-relaxed whitespace-pre-line space-y-4">
                  {sonicResult?.transcript}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 5: TREATMENTS LAB (BEFORE & AFTER)
            =================================================================== */}
        {activeTab === 'treatments' && activeRecipe && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-nous-border pb-4">
              <div>
                <h2 className="font-serif italic text-3xl sm:text-4xl text-nous-text">
                  Aesthetic Treatments Before and After // Visual Processing Laboratory
                </h2>
                <p className="font-serif italic text-sm text-nous-subtle">
                  Side-by-side or split-curtain comparison of source image vs calibrated treatment recipe.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setCompareOriginal(!compareOriginal)}
                className={`px-4 py-2 rounded-xl border font-mono text-[10px] uppercase tracking-[0.18em] flex items-center gap-2 transition-colors cursor-pointer ${
                  compareOriginal
                    ? 'bg-nous-text text-nous-base border-nous-text'
                    : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                }`}
              >
                <SplitSquareVertical size={13} />
                <span>{compareOriginal ? 'SIDE-BY-SIDE VIEW' : 'SPLIT CURTAIN VIEW'}</span>
              </button>
            </div>

            {/* Comparison Showcase */}
            <div
              className={`grid gap-8 ${
                compareOriginal ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {/* Left Plate: Original Image */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-nous-subtle">
                  <span>01 · ORIGINAL IMAGE</span>
                  <span>SOURCE SPECIMEN</span>
                </div>
                <div className="rounded-3xl overflow-hidden border border-nous-border/80 bg-nous-surface shadow-xs aspect-square flex items-center justify-center">
                  <img
                    src="/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg"
                    alt="Original Specimen"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* Right Plate: Treated Plate ('Monolith Haze') */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-[#0D7A53]">
                  <span>02 · '{activeRecipe.name.toUpperCase()}' TREATMENT</span>
                  <span>{activeRecipe.mode?.toUpperCase()} DERIVATIVE</span>
                </div>
                <div className="rounded-3xl overflow-hidden border border-[#0D7A53]/40 bg-nous-surface aspect-square flex items-center justify-center relative shadow-md">
                  <img
                    src="/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg"
                    alt="Treated Specimen"
                    style={{ filter: computeTreatmentFilter(activeRecipe) }}
                    className="w-full h-full object-cover"
                  />
                  {/* Subtle Grain Overlay */}
                  <div
                    className="pointer-events-none absolute inset-0 mix-blend-overlay opacity-30"
                    style={{
                      backgroundImage:
                        'radial-gradient(circle at 50% 50%, rgba(56,189,248,0.2) 0%, transparent 80%)',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 6: IMAGE READING (Observed Facts vs Interpretive Hypotheses)
            =================================================================== */}
        {activeTab === 'reading' && (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <span className="block font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle">
                VISUAL SPECIMEN PLATE
              </span>

              <div
                onClick={() => readingInputRef.current?.click()}
                className="cursor-pointer rounded-2xl overflow-hidden border border-nous-border bg-nous-surface aspect-square flex items-center justify-center relative group"
              >
                <img
                  src={readingPreviewUrl}
                  alt="Darkroom Specimen"
                  className="w-full h-full object-cover"
                />
              </div>

              <button
                type="button"
                onClick={() => handleRunImageReading(readingFile)}
                disabled={isReadingImage}
                className="w-full py-3.5 px-5 rounded-xl bg-nous-text text-nous-base font-mono text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
              >
                {isReadingImage ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Eye size={14} />
                )}
                <span>
                  {isReadingImage ? 'PERFORMING DUAL READING...' : 'READ VISUAL SPECIMEN'}
                </span>
              </button>

              <input
                type="file"
                ref={readingInputRef}
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    readMediaFile(f, (media) => {
                      setReadingFile(media);
                      setReadingPreviewUrl(media.url);
                      handleRunImageReading(media);
                    });
                  }
                }}
                className="hidden"
              />
            </div>

            <div className="lg:col-span-7 space-y-6">
              {/* Box 1: OBSERVED VISUAL FACTS */}
              <div className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card shadow-xs p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-nous-border pb-3">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-nous-text">
                    01 · OBSERVED VISUAL FACTS (VERIFIABLE TELEMETRY)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-nous-base border border-nous-border font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                    DIRECT OBSERVATION
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 text-xs font-serif italic text-nous-text">
                  <div className="space-y-1">
                    <span className="font-mono not-italic text-[9px] uppercase tracking-widest text-nous-subtle">
                      SUBJECT MATTER
                    </span>
                    <p>{imageReading.observedVisualFacts.subjectMatter}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-mono not-italic text-[9px] uppercase tracking-widest text-nous-subtle">
                      COMPOSITION &amp; FRAMING
                    </span>
                    <p>{imageReading.observedVisualFacts.compositionAndFraming}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-mono not-italic text-[9px] uppercase tracking-widest text-nous-subtle">
                      LIGHTING &amp; CONTRAST
                    </span>
                    <p>{imageReading.observedVisualFacts.lightingAndContrast}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-mono not-italic text-[9px] uppercase tracking-widest text-nous-subtle">
                      TEXTURE &amp; MEDIUM
                    </span>
                    <p>{imageReading.observedVisualFacts.textureAndMedium}</p>
                  </div>
                </div>
              </div>

              {/* Box 2: INTERPRETIVE HYPOTHESES */}
              <div className="rounded-3xl border border-[#0D7A53]/40 bg-[#0D7A53]/10 shadow-xs p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-nous-border pb-3">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-[#0D7A53]">
                    02 · INTERPRETIVE HYPOTHESES (CURATORIAL INFERENCE)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-nous-base text-[#0D7A53] border border-[#0D7A53]/40 font-mono text-[9px] uppercase tracking-widest">
                    REQUIRES CURATOR APPROVAL
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 font-serif italic text-nous-text">
                  <div className="space-y-1">
                    <span className="font-mono not-italic text-[9px] uppercase tracking-widest text-nous-subtle">
                      SYMBOLIC READING
                    </span>
                    <p>{imageReading.interpretiveHypotheses.symbolicReading}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-mono not-italic text-[9px] uppercase tracking-widest text-nous-subtle">
                      HISTORICAL ECHOES
                    </span>
                    <p>{imageReading.interpretiveHypotheses.historicalEchoes}</p>
                  </div>
                </div>

                <div className="pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      const now = Date.now();
                      saveLocalAnchor(uid, {
                        id: `anchor_reading_${now}`,
                        ownerId: uid,
                        createdAt: now,
                        updatedAt: now,
                        schemaVersion: 1,
                        source: 'ai_inferred',
                        approvalState: 'approved',
                        visibility: 'private',
                        anchorType: 'material',
                        label: imageReading.observedVisualFacts.textureAndMedium.slice(0, 48),
                        description: `${imageReading.interpretiveHypotheses.symbolicReading}`,
                      });
                      setAnchoredReading(true);
                    }}
                    disabled={anchoredReading}
                    className="px-5 py-2.5 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-widest flex items-center gap-2 hover:opacity-90 cursor-pointer"
                  >
                    <Check size={13} />
                    <span>
                      {anchoredReading
                        ? 'APPROVED & ANCHORED TO VAULT'
                        : 'APPROVE READING AS ANCHOR'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: FORMAT-FLUID PLATE & MOTION BRIEF */}
        {activeTab === 'format_fluid' && (
          <div className="animate-in fade-in duration-200">
            <FormatFluidPlate />
          </div>
        )}
      </div>
    </ChamberInterior>
  );
};

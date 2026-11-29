import React, { useEffect, useMemo, useState, useRef } from 'react';
import { loadAccountTypography } from '../services/accountTypography';
import { useRecordDraft } from '../hooks/useRecordDraft';
import { saveCompleteIssue, saveCompleteCheckpoint, fetchCompleteRevisions } from '../services/workspaceRecords';
import {
  ZineMetadata,
  ZinePage,
  ZineContent,
  GenerationFailureState,
  EditorElement,
  Echo,
  ToneTag,
  ZineRevision,
  SemioticTouchpointObject,
  SemioticTouchpointLexicon,
  SemioticTouchpointInquiry,
  ZineArtifactBoxItem,
  ProcessedAssetProvenance,
  TreatmentExecutionMode,
  TreatmentRecipe,
  TreatmentStudioScope,
  EditorialTitleStyle,
  PublicationStatus,
  PublicationVisibility,
} from '../types';
import { BiosemioticsPlateComponent } from './BiosemioticsPlateComponent';
import { MirrorSpecimenPlateComponent } from './MirrorSpecimenPlateComponent';
import { useUser } from '../contexts/UserContext';
import {
  generateSpeechAudioUrl,
  generateAmbientMusic,
} from '../services/geminiService';
import {
  addToPocket,
  saveZineToProfile,
  addEcho,
  fetchEchoes,
} from '../services/firebase';
import {
  saveLocalZineRevisionCheckpoint,
  saveLocalAnchor,
  getZinePublication,
  saveZinePublication,
  saveZineLocally,
  buildZineSlug,
} from '../services/localArchive';
import { projectPublicAperture } from '../utils/publicAperture';
import { saveCheckpointWithControlledOverflow } from '../services/controlledOverflow';
import { sanitizeZineProvenanceAndCitations } from '../utils/zineResearchIntelligence';
import { buildArchetypeAnchorList } from '../utils/tombstoneAnchors';
import {
  Bookmark,
  Check,
  Edit3,
  Volume2,
  Music,
  Loader2,
  ExternalLink,
  Square,
  RefreshCw,
  X,
  ChevronLeft,
  ChevronDown,
  Sparkles,
  GitBranch,
  History,
  ArrowRight,
  Download,
  Box,
  Compass,
  SlidersHorizontal,
  Layers,
  Shield,
  Anchor as AnchorIcon,
  Share2,
  Copy,
  FileText,
  Type,
} from 'lucide-react';
import { exportZineAsPrintReadyPdf } from '../utils/exportUtils';
import {
  buildSocialShareTargets,
  buildZineSharePayload,
  executeZineWebShare,
  resolveZinePublicUrl,
} from '../utils/zineShare';
import { Visualizer } from './Visualizer';
import { ZineLayoutEditor } from './ZineLayoutEditor';
import { ZineSignalModal } from './ZineSignalModal';
import { ExportChamber } from './ExportChamber';
import { ShareSheet } from './ShareSheet';
import { SemioticTouchpointsPlate } from './SemioticTouchpointsPlate';
import { CelestialCalibrationPlate } from './CelestialCalibrationPlate';
import {
  buildIssueCreationCelestialPlate,
  buildZinePlateFromPersonalProfile,
  hasConfiguredCelestialProfile,
} from '../utils/celestialReadingEngine';
import { isAuthorizedCelestialPlate } from '../utils/celestialProvider';
import { CoverCompositeMonograph } from './CoverCompositeMonograph';
import {
  EditorialZineMasthead,
  EDITORIAL_TITLE_STYLE_OPTIONS,
  resolveEditorialTitleStyle,
} from './EditorialZineMasthead';
import { CulturalAtlasView } from './CulturalAtlasView';
import { buildCoverCompositeMonograph, generateCulturalAtlasData } from '../utils/plateIntelligence';
import { StructuredPlateEditorModal } from './StructuredPlateEditorModal';
import { ScreenwriteEditorModal } from './ScreenwriteEditorModal';
import { ArtifactBoxDrawer } from './ArtifactBoxDrawer';
import { MimiWordmark } from './MimiWordmark';
import { AnnotationMargin } from './AnnotationMargin';
import { InlineStickyTray } from './InlineStickyTray';
import { MaterialIndexPanel } from './MaterialIndexPanel';
import { InlineStickyNoteComposer } from './InlineStickyNoteComposer';
import { FloatingSelectionPin } from './FloatingSelectionPin';
import { CirculateModal } from './CirculateModal';
import { getAnnotationsForZine, deleteZineAnnotation } from '../services/publication';
import { EditorialPresentationControl } from './EditorialPresentationControl';
import {
  EditorialPresentation,
  loadTailorPresentationDefault,
  normalizeEditorialPresentation,
  resolveEditorialPresentationTokens,
} from '../utils/editorialPresentation';
import { regenerateSingleInstrument } from '../utils/creativeInstruments';
import {
  buildContinuumFollowUpPrompt,
  validateRevisionConcurrency,
  buildDefaultSemioticTouchpoints,
  buildDefaultCelestialPlate,
  buildDefaultScreenwritePlate,
  buildDefaultConclusionPlate,
  buildArtifactBox,
  normalizeEditorialSentenceCase,
  toEditorialTitleCase,
} from '../utils/zineLogic';
import {
  CelestialCalibrationPlate as CelestialPlateType,
  PlateVoiceComment,
  ZineAnnotation,
} from '../types';
import {
  CAROUSEL_ROLE_META,
  CANONICAL_TREATMENT_SETS,
  buildFivePlateCarousel,
} from '../utils/editorialIntelligence';
import {
  compileCoverCovenantCompositionMap,
  COVER_COVENANT_MODE_META,
} from '../utils/motifPulseOct27';
import {
  VisualTreatmentPresentation,
  formatActiveLensesSummary,
  resolveVisualTreatmentPresentation,
} from '../utils/studioSubmissionCompiler';
import {
  getAccountDefaultTreatment,
  getLocalTreatmentRecipes,
} from '../services/localArchive';

const ActSpread: React.FC<{
  page: ZinePage;
  index: number;
  zineId: string;
  zineTitle: string;
  zineTone: ToneTag;
  onEdit: (idx: number) => void;
  onSavePlateToPocket?: (page: ZinePage, index: number) => void;
  isPlateSaved?: boolean;
  fontSizeScale: 'normal' | 'large';
  isReadingMode: boolean;
  editorialPresentation?: EditorialPresentation;
  annotations: ZineAnnotation[];
  treatmentPresentation?: VisualTreatmentPresentation | null;
  treatment?: TreatmentRecipe | null;
  accountDefaultTreatment?: TreatmentRecipe | null;
  treatmentIntensity?: number;
  treatmentExecutionMode?: TreatmentExecutionMode;
  treatmentScope?: TreatmentStudioScope;
  treatmentSelectedPlates?: number[];
  onProvenanceRecorded?: (
    targetIndex: number,
    record: ProcessedAssetProvenance,
    newImageUrl: string,
    imageOverride?: TreatmentRecipe | null
  ) => void;
  onOpenComposer: (params: {
    targetQuote?: string;
    mediaAnchor?: { id: string; label: string };
    pageIndex?: number;
  }) => void;
  onDeleteAnnotation: (id: string) => void;
}> = ({
  page,
  index,
  zineId,
  zineTitle,
  zineTone,
  onEdit,
  onSavePlateToPocket,
  isPlateSaved,
  fontSizeScale,
  isReadingMode,
  editorialPresentation,
  annotations,
  treatmentPresentation,
  treatment,
  accountDefaultTreatment,
  treatmentIntensity,
  treatmentExecutionMode,
  treatmentScope,
  treatmentSelectedPlates,
  onProvenanceRecorded,
  onOpenComposer,
  onDeleteAnnotation,
}) => {
  const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  const actRoman = romanNumerals[index] || String(index + 1);
  const tokens = resolveEditorialPresentationTokens(editorialPresentation);
  const variant = tokens.getPlateLayoutVariant(index);
  const mediaColClass =
    variant === 'full-plate'
      ? 'md:col-span-12'
      : variant === 'paired'
      ? 'md:col-span-6'
      : variant === 'essay-first'
      ? 'md:col-span-4 md:order-2'
      : variant === 'asymmetric-right'
      ? 'md:col-span-6 lg:col-span-7 md:order-2'
      : 'md:col-span-6 lg:col-span-7';
  const proseColClass =
    variant === 'full-plate'
      ? 'md:col-span-12 max-w-3xl'
      : variant === 'paired'
      ? 'md:col-span-6'
      : variant === 'essay-first'
      ? 'md:col-span-8 md:order-1'
      : variant === 'asymmetric-right'
      ? 'md:col-span-6 lg:col-span-5 md:order-1'
      : 'md:col-span-6 lg:col-span-5';

  return (
    <section
      data-editorial-preset={tokens.presentation.preset}
      className={`${
        tokens.presentation.spacing === 'compact'
          ? 'py-8 md:py-12'
          : tokens.presentation.spacing === 'balanced'
          ? 'py-12 md:py-16'
          : 'py-14 md:py-20'
      } ${
        isReadingMode ? '' : 'border-t border-nous-border/70'
      } space-y-8`}
    >
      <div className="grid md:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Framed Continuum Plate */}
        <div className={`${mediaColClass} space-y-3`}>
          <div className="w-full rounded-2xl overflow-hidden border border-nous-border bg-nous-surface shadow-md">
            <Visualizer
              prompt={page.imagePrompt}
              initialImageUrl={page.originalMediaUrl}
              defaultAspectRatio="3:4"
              zineId={zineId}
              zineTitle={zineTitle}
              zineTone={zineTone}
              plateNumber={page.pageNumber || index + 1}
              plateHeadline={page.headline}
              plateLayout={page.layoutType}
              saveAsType="saved_plate"
              treatmentPresentation={treatmentPresentation}
              treatment={treatment}
              accountDefaultTreatment={accountDefaultTreatment}
              plateTreatmentOverride={page.treatmentOverride}
              initialImageTreatmentOverride={page.imageTreatmentOverride}
              treatmentIntensity={treatmentIntensity}
              treatmentExecutionMode={treatmentExecutionMode}
              treatmentScope={treatmentScope}
              treatmentSelectedPlates={treatmentSelectedPlates}
              plateReferences={page.references}
              sourceAssetRef={page.sourceAssetRef}
              translationMode={page.translationMode}
              derivativeLineage={page.derivativeLineage}
              onOpenPlateTranslation={isReadingMode ? undefined : () => onEdit(index)}
              onProvenanceRecorded={(rec, url, imgOverride) =>
                onProvenanceRecorded?.(index, rec, url, imgOverride)
              }
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
            <span>
              Act {actRoman} · Plate {index + 1}
            </span>
            {!isReadingMode && (
              <div className="flex items-center gap-3">
                {onSavePlateToPocket && (
                  <button
                    type="button"
                    onClick={() => onSavePlateToPocket(page, index)}
                    className="text-[#0D7A53] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {isPlateSaved ? <Check size={10} /> : <Bookmark size={10} />}
                    <span>{isPlateSaved ? 'Plate Saved' : 'Save Plate to Pocket'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onEdit(index)}
                  className="text-[#0D7A53] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 size={10} />
                  <span>Attach Specimen / Edit</span>
                </button>
              </div>
            )}
          </div>

          {/* Inline Media Sticky Tray */}
          {!isReadingMode && (
            <div className="pt-2 px-1">
              <InlineStickyTray
                anchorType="media"
                anchorLabel={`Act ${actRoman} // Plate 0${index + 1}`}
                annotations={annotations.filter(
                  (a) => a.mediaAnchorId === `act-${index}-media`
                )}
                onOpenComposer={() =>
                  onOpenComposer({
                    mediaAnchor: {
                      id: `act-${index}-media`,
                      label: `Act ${actRoman} // Plate 0${index + 1} Visualizer`,
                    },
                    pageIndex: index,
                  })
                }
                onDeleteAnnotation={onDeleteAnnotation}
              />
            </div>
          )}
        </div>

        {/* Continuum Literary Prose & Marginalia */}
        <div className={`${proseColClass} space-y-6`}>
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-nous-border/50 pb-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#0D7A53] font-semibold tabular-nums">
                  Act {actRoman} · {index + 1}
                </span>
                {page.carouselRole && (
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    · {page.carouselRole.replace(/^\d+_/, '')}
                  </span>
                )}
              </div>
              {page.headline && (
                <h3
                  className={`${tokens.fonts.headingClass} text-3xl sm:text-4xl md:text-5xl text-nous-text tracking-tight leading-[1.06]`}
                >
                  {toEditorialTitleCase(page.headline)}
                </h3>
              )}
              {page.subhead && (
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle pt-1">
                  {page.subhead}
                </p>
              )}
            </div>

            {!isReadingMode && (
              <button
                type="button"
                onClick={() => onEdit(index)}
                className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text text-[10px] font-mono uppercase tracking-[0.18em] flex items-center gap-1.5 hover:border-nous-text transition-colors shrink-0 cursor-pointer"
              >
                <Edit3 size={12} />
                <span>Edit Plate</span>
              </button>
            )}
          </div>

          {page.bodyCopy && (
            <div className="space-y-4">
              {normalizeEditorialSentenceCase(page.bodyCopy)
                .split(/\n\n+/)
                .map((paragraph, pIdx) => (
                  <p
                    key={pIdx}
                    className={`${tokens.fonts.bodyClass} text-nous-text ${tokens.spacing.proseLeadingClass} ${
                      fontSizeScale === 'large'
                        ? 'text-xl md:text-2xl'
                        : tokens.presentation.typography === 'atelier-sans' ||
                          tokens.presentation.typography === 'archival-mono'
                        ? 'text-sm md:text-base'
                        : 'text-lg md:text-xl'
                    }`}
                  >
                    {paragraph}
                  </p>
                ))}
            </div>
          )}

          {/* Inline Prose Sticky Tray */}
          {!isReadingMode && (
            <div className="pt-2">
              <InlineStickyTray
                anchorType="text"
                anchorLabel={`Act ${actRoman} Literary Prose`}
                annotations={annotations.filter(
                  (a) =>
                    a.pageIndex === index &&
                    (!a.mediaAnchorId || a.targetType === 'text')
                )}
                onOpenComposer={() =>
                  onOpenComposer({
                    pageIndex: index,
                    targetQuote: page.bodyCopy
                      ? page.bodyCopy.slice(0, 160)
                      : undefined,
                  })
                }
                onDeleteAnnotation={onDeleteAnnotation}
              />
            </div>
          )}

          {/* TACTILE SUBSTRATE & HARDWARE LEDGER */}
          {!isReadingMode && page.tactileLedger && (
            <div className="pt-4 pb-2 border-t border-nous-border/50 text-xs">
              <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-[#109E6C] mb-2 font-bold">
                TACTILE SUBSTRATE & HARDWARE LEDGER
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-sans">
                <div>
                  <span className="text-nous-subtle block text-[10px] font-mono uppercase">Primary Substrate</span>
                  <span className="font-serif italic text-nous-text">{page.tactileLedger.primarySubstrate}</span>
                </div>
                <div>
                  <span className="text-nous-subtle block text-[10px] font-mono uppercase">Hardware / Finishes</span>
                  <span className="font-serif italic text-nous-text">{page.tactileLedger.hardwareOrFinishes}</span>
                </div>
              </div>
              {page.tactileLedger.sensoryProperties?.length > 0 && (
                <div className="mt-2 text-[10px] font-mono text-nous-subtle flex items-center gap-1.5 flex-wrap">
                  <span className="uppercase text-[#78716C]">Sensory Notes:</span>
                  <span className="text-nous-text">{page.tactileLedger.sensoryProperties.join(' · ')}</span>
                </div>
              )}
            </div>
          )}

          {/* EPISTEMIC SCOPE & SOURCE PROVENANCE */}
          {!isReadingMode && page.epistemicSummary && (
            <div className="pt-2.5 text-[10.5px] font-mono text-nous-subtle border-t border-nous-border/30">
              {page.epistemicSummary}
            </div>
          )}

          {!isReadingMode && page.groundingCitations && page.groundingCitations.length > 0 && (
            <div className="pt-3 pb-2 border-t border-nous-border/40 text-xs space-y-1.5">
              <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-[#109E6C] font-bold">
                {page.groundingCitations.some(
                  (c) => c.verificationStatus === 'verified_external' || Boolean(c.pageOrUrl)
                )
                  ? `GROUNDED CITATIONS & PROVENANCE (${page.groundingCitations.length})`
                  : `STUDIO SOURCE PROVENANCE (${page.groundingCitations.length})`}
              </span>
              <ul className="space-y-2">
                {page.groundingCitations.map((cite, i) => (
                  <li key={i} className="text-xs text-nous-text flex items-start gap-1.5">
                    <span className="text-[#109E6C] font-mono shrink-0">[{i + 1}]</span>
                    <div>
                      {cite.pageOrUrl ? (
                        <a href={cite.pageOrUrl} target="_blank" rel="noreferrer" className="underline hover:opacity-75 font-medium flex items-center gap-1">
                          <span>{cite.sourceTitle}</span>
                          <ExternalLink size={10} className="shrink-0" />
                        </a>
                      ) : (
                        <strong className="font-medium">{cite.sourceTitle}</strong>
                      )}
                      <p className="text-[11px] text-nous-subtle italic mt-0.5">“{cite.citationText}”</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!isReadingMode && page.groundingSources && page.groundingSources.length > 0 && (
            <div className="pt-4 space-y-2 border-t border-nous-border/40">
              <span className="block font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle">
                VERIFIED GROUNDING COORDINATES
              </span>
              <ul className="space-y-1.5">
                {page.groundingSources.map((src, i) => (
                  <li key={i}>
                    <a
                      href={src.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-sans text-nous-text underline flex items-center gap-1 hover:opacity-75"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink size={11} className="shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

const EchoChamber: React.FC<{ zineId: string }> = ({ zineId }) => {
  const { user, profile } = useUser();
  const [echoes, setEchoes] = useState<Echo[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchEchoes(zineId)
      .then(setEchoes)
      .catch(() => {});
  }, [zineId]);

  const handleSend = async () => {
    if (!input.trim()) {
      setValidationMsg('Please enter a resonance note before submitting.');
      return;
    }
    setSending(true);
    setValidationMsg(null);
    const newEcho: Omit<Echo, 'id'> = {
      userId: user?.uid || 'ghost_user',
      userHandle: profile?.handle || 'subject_01',
      userAvatar: profile?.photoURL,
      type: 'text',
      text: input.trim(),
      timestamp: Date.now(),
    };
    try {
      await addEcho(zineId, newEcho);
      setEchoes((prev) => [{ ...newEcho, id: `echo_${Date.now()}` }, ...prev]);
      setInput('');
    } catch (e) {
      console.warn('Echo error:', e);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="py-16 md:py-20 border-t border-nous-border space-y-8">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <span className="block font-mono text-[10px] uppercase tracking-[0.28em] text-nous-subtle">
            PUBLIC FORUM
          </span>
          <h3 className="font-serif italic text-3xl md:text-4xl text-nous-text">
            Witness Echoes
          </h3>
        </div>
        <span className="font-mono text-xs text-nous-subtle tabular-nums">
          {echoes.length} LOGGED
        </span>
      </div>

      <div className="space-y-4">
        {echoes.length === 0 ? (
          <p className="font-serif italic text-nous-subtle text-lg">
            No witness marks registered yet. Record your curatorial resonance below.
          </p>
        ) : (
          echoes.map((e) => (
            <div
              key={e.id}
              className="p-6 rounded-2xl border border-nous-border bg-white/40 dark:bg-white/[0.02] space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-sans text-xs font-semibold uppercase tracking-[0.22em] text-nous-text">
                  @{e.userHandle}
                </span>
                <span className="font-mono text-[10px] text-nous-subtle">
                  {new Date(e.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="font-serif italic text-xl text-nous-text">“{e.text}”</p>
            </div>
          ))
        )}
      </div>

      <div className="p-6 rounded-2xl border border-nous-border bg-white/60 dark:bg-white/[0.03] space-y-4">
        <label
          htmlFor="echo-textarea"
          className="block font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle"
        >
          ADD WITNESS NOTE
        </label>
        <textarea
          id="echo-textarea"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setValidationMsg(null);
          }}
          placeholder="Record your curatorial response to this issue..."
          rows={2}
          className="w-full rounded-xl bg-nous-base border border-nous-border p-4 font-serif text-lg text-nous-text focus:outline-none focus:border-nous-text"
        />
        {validationMsg && <p className="text-xs text-red-600 font-sans">{validationMsg}</p>}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSend}
            disabled={sending}
            className="px-6 py-2.5 rounded-full bg-nous-text text-nous-base font-sans text-[10px] uppercase tracking-[0.2em] hover:opacity-90 transition-opacity"
          >
            {sending ? 'RECORDING...' : 'RECORD ECHO'}
          </button>
        </div>
      </div>
    </section>
  );
};

export const AnalysisDisplay: React.FC<{
  metadata: ZineMetadata;
  previousVariant?: ZineMetadata | null;
  onReset: () => void;
  onRefineInStudio?: (zine: ZineMetadata) => void;
  onRegenerateZine?: (zine: ZineMetadata) => void;
  onOpenSovereignModal?: () => void;
  onBeginContinuum?: (followUpPrompt: string, tone: ToneTag) => void;
  onLaunchScry?: (seed: string) => void;
  generationError?: GenerationFailureState | null;
  onRetryGeneration?: () => void;
  onCreateFallbackDraft?: () => void;
  onDismissGenerationError?: () => void;
}> = ({
  metadata: initialMetadata,
  previousVariant,
  onReset,
  onRefineInStudio,
  onRegenerateZine,
  onOpenSovereignModal,
  onBeginContinuum,
  onLaunchScry,
  generationError = null,
  onRetryGeneration,
  onCreateFallbackDraft,
  onDismissGenerationError,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || 'ghost_user';
  const [metadata, setMetadata] = useState<ZineMetadata>(() => ({
    ...initialMetadata,
    content: sanitizeZineProvenanceAndCitations(initialMetadata.content),
  }));

  const latestMetadata = useRef(metadata); latestMetadata.current = metadata;
  const issuePersistence = useRecordDraft(uid, 'issues', metadata, setMetadata, metadata.userId === uid);

  useEffect(() => {
    setMetadata((prev) => {
      if (prev.id !== initialMetadata.id) {
        return {
          ...initialMetadata,
          content: sanitizeZineProvenanceAndCitations(initialMetadata.content),
        };
      }
      return prev;
    });
  }, [initialMetadata]);

  const [editingPageIndex, setEditingPageIndex] = useState<number | null>(null);
  const [structuredEditingIndex, setStructuredEditingIndex] = useState<number | null>(null);
  const [isEditingScreenwrite, setIsEditingScreenwrite] = useState(false);
  const [readerTab, setReaderTab] = useState<
    'continuum' | 'carousel' | 'cover' | 'poster' | 'atlas' | 'screenwrite' | number | 'semiotic' | 'biosemiotics' | 'mirror' | 'celestial' | 'conclusion'
  >('continuum');
  const [activeCarouselIdx, setActiveCarouselIdx] = useState<number>(0);
  const [fontSizeScale, setFontSizeScale] = useState<'normal' | 'large'>('normal');
  const [isReadingMode, setIsReadingMode] = useState(false);
  const zineContainerRef = useRef<HTMLDivElement | null>(null);
  const [annotations, setAnnotations] = useState<ZineAnnotation[]>(() =>
    getAnnotationsForZine(initialMetadata.id)
  );
  const [isInlineComposerOpen, setIsInlineComposerOpen] = useState(false);
  const [composerQuote, setComposerQuote] = useState<string>('');
  const [composerMediaAnchor, setComposerMediaAnchor] = useState<
    { id: string; label: string } | undefined
  >(undefined);
  const [composerPageIndex, setComposerPageIndex] = useState<number | undefined>(
    undefined
  );

  useEffect(() => {
    setAnnotations(getAnnotationsForZine(metadata.id));

    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (
        !customEvent.detail?.zineId ||
        customEvent.detail.zineId === metadata.id
      ) {
        setAnnotations(getAnnotationsForZine(metadata.id));
      }
    };

    window.addEventListener('mimi:annotations-changed', handleCustomEvent);
    return () => {
      window.removeEventListener('mimi:annotations-changed', handleCustomEvent);
    };
  }, [metadata.id]);

  const openInlineComposer = (params: {
    targetQuote?: string;
    mediaAnchor?: { id: string; label: string };
    pageIndex?: number;
  }) => {
    setComposerQuote(params.targetQuote || '');
    setComposerMediaAnchor(params.mediaAnchor);
    setComposerPageIndex(params.pageIndex);
    setIsInlineComposerOpen(true);
  };

  const handleDeleteAnnotation = (id: string) => {
    deleteZineAnnotation(id);
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
  };
  const [activeCustomFont, setActiveCustomFont] = useState('');
  useEffect(() => {
    let active = true;
    setActiveCustomFont('');
    loadAccountTypography(uid).then(font => { if (active) setActiveCustomFont(font); }).catch(() => {});
    return () => { active = false; };
  }, [uid]);
  const [showColophonDrawer, setShowColophonDrawer] = useState(false);
  const [showCoverCovenantInspector, setShowCoverCovenantInspector] = useState(false);
  const [showRestyleDrawer, setShowRestyleDrawer] = useState(false);
  const [spreadPageCursor, setSpreadPageCursor] = useState(0);

  const activePresentation = useMemo(
    () =>
      normalizeEditorialPresentation(
        metadata.editorialPresentation ||
          metadata.content.editorialPresentation ||
          loadTailorPresentationDefault(uid)
      ),
    [metadata.editorialPresentation, metadata.content.editorialPresentation, uid]
  );

  const handleNonDestructiveRestyle = (next: EditorialPresentation) => {
    const normalized = normalizeEditorialPresentation({
      ...next,
      source: 'reader-restyle',
      updatedAt: new Date().toISOString(),
    });
    const updated: ZineMetadata = {
      ...metadata,
      editorialPresentation: normalized,
      content: {
        ...metadata.content,
        editorialPresentation: normalized,
      },
    };
    setMetadata(updated);
    setSpreadPageCursor(0);
    setRevisionNotice(
      `Layout restyled (${normalized.preset.replace(/-/g, ' ')}) — approved copy preserved.`
    );
    saveZineToProfile(
      uid,
      updated.userHandle || profile?.handle || 'subject_01',
      updated.userAvatar || profile?.photoURL,
      updated.content,
      updated.tone,
      updated.id,
      updated.isDeepThinking
    ).catch(() => {});
  };

  const handleSelectiveInstrumentRefresh = (
    instrument: 'cover' | 'poster' | 'screenwrite' | 'semiotic' | 'conclusion'
  ) => {
    const updated = regenerateSingleInstrument(metadata, instrument);
    setMetadata(updated);
    setRevisionNotice(
      `Refreshed ${instrument} instrument only — sibling plates and approved prose preserved.`
    );
    saveZineToProfile(
      uid,
      updated.userHandle || profile?.handle || 'subject_01',
      updated.userAvatar || profile?.photoURL,
      updated.content,
      updated.tone,
      updated.id,
      updated.isDeepThinking
    ).catch(() => {});
  };

  const accountDefaultTreatment = useMemo(
    () => getAccountDefaultTreatment(uid, CANONICAL_TREATMENT_SETS),
    [uid]
  );

  const zineTreatmentObject =
    metadata.content.activeTreatment || accountDefaultTreatment || null;

  const activeTreatmentPresentation = resolveVisualTreatmentPresentation(
    metadata.content.activeTreatment ||
      metadata.content.editorialDocument?.treatmentSetId ||
      metadata.content.sessionProvenance?.activeTreatmentName ||
      accountDefaultTreatment ||
      null,
    metadata.content.treatmentIntensity ??
      metadata.content.editorialDocument?.treatmentIntensity ??
      75,
    getLocalTreatmentRecipes(uid)
  );

  const activeLensBadges = formatActiveLensesSummary(
    metadata.content.sessionProvenance?.activeLenses ||
      metadata.content.studioConfig?.studio?.intelligence?.lenses
  );

  const coverCovenantReceipt =
    metadata.content.coverCovenantReceipt ||
    compileCoverCovenantCompositionMap({
      config: {
        mode: 'visual_anchor',
        facadeAssetId: metadata.content.editorialDocument?.cover?.sourceAccessionId || 'ACC.001',
        facadeTitle: metadata.title,
        facadeImageUrl: metadata.coverImageUrl || metadata.content.coverMediaUrl,
        targetPlateIndices: [0, 2],
        allowDarkroomTransform: Boolean(activeTreatmentPresentation),
        darkroomTreatmentId:
          activeTreatmentPresentation?.code || metadata.content.editorialDocument?.treatmentSetId,
        authorDirective: metadata.content.oracular_mirror,
      },
      totalPlates: metadata.content.pages.length || 5,
    });

  // Modals & Revealed Output Actions
  const [showSignalModal, setShowSignalModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [showArtifactDrawer, setShowArtifactDrawer] = useState(false);
  const [showCirculateModal, setShowCirculateModal] = useState(false);
  const [showComparePanel, setShowComparePanel] = useState(false);
  const [showSaveMenu, setShowSaveMenu] = useState(false);
  const [showSectionsMenu, setShowSectionsMenu] = useState(false);
  const [isSavedAsAnchor, setIsSavedAsAnchor] = useState(false);

  // Continuum Revision & Branching State
  const [showRevisionDrawer, setShowRevisionDrawer] = useState(false);
  const [revisionHistory, setRevisionHistory] = useState<ZineRevision[]>([]);
  const [checkpointLabel, setCheckpointLabel] = useState('');
  const [revisionNotice, setRevisionNotice] = useState<string | null>(null);
  const [anchoredProvocation, setAnchoredProvocation] = useState(false);

  const [isPlayingVoiceover, setIsPlayingVoiceover] = useState(false);
  const [isLoadingVoiceover, setIsLoadingVoiceover] = useState(false);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);

  const [isGeneratingMusic, setIsGeneratingMusic] = useState(false);
  const [musicDurationType, setMusicDurationType] = useState<'clip' | 'full'>('clip');
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [isSavedToPocket, setIsSavedToPocket] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<'idle' | 'shared' | 'copied'>('idle');
  const [isPublishingShare, setIsPublishingShare] = useState(false);
  const [showSocialFallbackMenu, setShowSocialFallbackMenu] = useState(false);
  const [publicationVersion, setPublicationVersion] = useState(0);

  // Inline Cover Title & Masthead Composer state
  const [showTitleComposer, setShowTitleComposer] = useState(false);
  const [draftTitleText, setDraftTitleText] = useState(metadata.title);
  const [draftSubtitleText, setDraftSubtitleText] = useState(metadata.subtitle || '');
  const [draftTitleStyle, setDraftTitleStyle] = useState<EditorialTitleStyle>(() =>
    resolveEditorialTitleStyle(metadata.content.editorialTitleStyle, metadata.tone)
  );

  useEffect(() => {
    setDraftTitleText(metadata.title);
    setDraftSubtitleText(metadata.subtitle || '');
    setDraftTitleStyle(
      resolveEditorialTitleStyle(metadata.content.editorialTitleStyle, metadata.tone)
    );
  }, [metadata.id, metadata.title, metadata.subtitle, metadata.content.editorialTitleStyle, metadata.tone]);

  // Refresh publication snapshot whenever Export Chamber closes
  useEffect(() => {
    if (!showExportModal) {
      setPublicationVersion((v) => v + 1);
    }
  }, [showExportModal]);

  const recordedPublication = useMemo(
    () => getZinePublication(metadata.id),
    [metadata.id, publicationVersion]
  );

  const recordedPublicUrl = useMemo(() => {
    if (!recordedPublication || recordedPublication.visibility === 'private') {
      return undefined;
    }
    const runtimeOrigin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://www.mimi.you';
    const slug = recordedPublication.slug || buildZineSlug(metadata.title, metadata.id, metadata.slug);
    const shareToken = recordedPublication.shareToken || `shr_${metadata.id}`;
    return recordedPublication.visibility === 'public'
      ? `${runtimeOrigin}/z/${slug}`
      : `${runtimeOrigin}/s/${shareToken}`;
  }, [recordedPublication, metadata.id, metadata.title, metadata.slug]);

  const publicZineUrl = useMemo(
    () =>
      resolveZinePublicUrl(metadata, {
        publishedUrl: recordedPublicUrl,
      }),
    [metadata, recordedPublicUrl]
  );

  const zineSharePayload = useMemo(
    () =>
      buildZineSharePayload(metadata, {
        publishedUrl: recordedPublicUrl,
      }),
    [metadata, recordedPublicUrl]
  );

  const socialShareTargets = useMemo(
    () => buildSocialShareTargets(zineSharePayload),
    [zineSharePayload]
  );

  const handleUpdateZineTitle = (
    nextTitle: string,
    nextSubtitle?: string,
    nextStyle?: EditorialTitleStyle
  ) => {
    const cleanedTitle = nextTitle.trim() || metadata.title;
    const cleanedSubtitle = (nextSubtitle ?? '').trim();
    const resolvedStyle =
      nextStyle ||
      resolveEditorialTitleStyle(metadata.content.editorialTitleStyle, metadata.tone);

    const previousSlug =
      metadata.slug || buildZineSlug(metadata.title, metadata.id, metadata.slug);
    const nextSlug = buildZineSlug(cleanedTitle, metadata.id);
    const nextAliases = Array.from(
      new Set([
        ...(Array.isArray(metadata.slugAliases) ? metadata.slugAliases : []),
        ...(previousSlug && previousSlug !== nextSlug ? [previousSlug] : []),
      ])
    );

    const updatedCoverComposite = metadata.content.coverComposite
      ? {
          ...metadata.content.coverComposite,
          editorialTitleStyle: resolvedStyle,
          titleHierarchy: {
            ...metadata.content.coverComposite.titleHierarchy,
            mainTitle: cleanedTitle,
            subtitle: cleanedSubtitle || metadata.content.coverComposite.titleHierarchy?.subtitle,
          },
        }
      : undefined;

    const updatedZine: ZineMetadata = {
      ...metadata,
      title: cleanedTitle,
      subtitle: cleanedSubtitle || undefined,
      slug: nextSlug,
      ...(nextAliases.length > 0 ? { slugAliases: nextAliases } : {}),
      content: {
        ...metadata.content,
        title: cleanedTitle,
        editorialTitleStyle: resolvedStyle,
        ...(updatedCoverComposite ? { coverComposite: updatedCoverComposite } : {}),
      },
    };

    setMetadata(updatedZine);
    saveZineLocally(updatedZine, updatedZine.userId || profile?.uid);

    // If this zine already has an active publication, sync the new title/style/slug aliases to server
    const activePub = getZinePublication(updatedZine.id);
    if (activePub && activePub.visibility !== 'private') {
      const runtimeOrigin =
        typeof window !== 'undefined' && window.location?.origin
          ? window.location.origin
          : 'https://www.mimi.you';
      const shareToken = activePub.shareToken || `shr_${updatedZine.id}`;
      saveZinePublication({
        ...activePub,
        slug: nextSlug,
        canonicalUrl: `${runtimeOrigin}/z/${nextSlug}`,
        unlistedShareUrl: `${runtimeOrigin}/s/${shareToken}`,
      });
      setPublicationVersion((v) => v + 1);
      if (typeof fetch === 'function') {
        const { zine: publicZine } = projectPublicAperture(updatedZine, {
          visibility: activePub.visibility,
        });
        fetch('/api/publications/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            zine: {
              ...publicZine,
              ...(nextAliases.length > 0 ? { slugAliases: nextAliases } : {}),
            },
            visibility: activePub.visibility,
            allowComments: activePub.allowComments ?? true,
            allowDownload: activePub.allowDownload ?? true,
          }),
        }).catch(() => {});
      }
    }
  };

  const ensureLiveShareLink = async (): Promise<string> => {
    const existingPub = getZinePublication(metadata.id);
    const targetVisibility: PublicationVisibility =
      existingPub && existingPub.visibility !== 'private'
        ? existingPub.visibility
        : metadata.visibility === 'public' || metadata.isPublic
        ? 'public'
        : 'unlisted';

    const slug = buildZineSlug(metadata.title, metadata.id, metadata.slug || existingPub?.slug);
    const shareToken = existingPub?.shareToken || `shr_${metadata.id}`;
    const runtimeOrigin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://www.mimi.you';
    const liveUrl =
      targetVisibility === 'public'
        ? `${runtimeOrigin}/z/${slug}`
        : `${runtimeOrigin}/s/${shareToken}`;

    const mergedAliases = Array.from(
      new Set([
        ...(Array.isArray(metadata.slugAliases) ? metadata.slugAliases : []),
        ...(metadata.slug && metadata.slug !== slug ? [metadata.slug] : []),
      ])
    );

    const syncedZine: ZineMetadata = {
      ...metadata,
      slug,
      ...(mergedAliases.length > 0 ? { slugAliases: mergedAliases } : {}),
      visibility: targetVisibility,
      isPublic: targetVisibility === 'public',
      publicationStatus:
        targetVisibility === 'public'
          ? PublicationStatus.PROSCENIUM
          : targetVisibility === 'clique'
          ? PublicationStatus.CLIQUE
          : PublicationStatus.MAISON,
    };

    saveZineLocally(syncedZine, metadata.userId || profile?.uid);
    saveZinePublication({
      id: `pub_${metadata.id}`,
      zineId: metadata.id,
      revisionId: `rev_${metadata.revisionNumber || 1}`,
      slug,
      visibility: targetVisibility,
      shareToken,
      canonicalUrl: `${runtimeOrigin}/z/${slug}`,
      unlistedShareUrl: `${runtimeOrigin}/s/${shareToken}`,
      publishedAt: existingPub?.publishedAt || new Date().toISOString(),
      allowComments: existingPub?.allowComments ?? true,
      allowDownload: existingPub?.allowDownload ?? true,
    });
    setPublicationVersion((v) => v + 1);

    if (typeof window !== 'undefined' && typeof fetch === 'function') {
      try {
        const { zine: publicZine } = projectPublicAperture(syncedZine, {
          visibility: targetVisibility,
        });
        await fetch('/api/publications/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            zine: {
              ...publicZine,
              ...(mergedAliases.length > 0 ? { slugAliases: mergedAliases } : {}),
            },
            visibility: targetVisibility,
            allowComments: existingPub?.allowComments ?? true,
            allowDownload: existingPub?.allowDownload ?? true,
          }),
        });
      } catch {
        // Keep local publication active if offline
      }
    }

    return liveUrl;
  };

  const handleShareZineMetadata = async () => {
    setIsPublishingShare(true);
    let liveUrl = recordedPublicUrl;
    try {
      liveUrl = await ensureLiveShareLink();
    } finally {
      setIsPublishingShare(false);
    }

    const outcome = await executeZineWebShare({
      zine: metadata,
      publishedUrl: liveUrl,
    });

    if (outcome.status === 'shared') {
      setShareFeedback('shared');
      setShowSocialFallbackMenu(false);
      setTimeout(() => setShareFeedback('idle'), 2600);
    } else if (outcome.status === 'fallback-copied') {
      setShareFeedback('copied');
      setShowSocialFallbackMenu(true);
      setTimeout(() => setShareFeedback('idle'), 2600);
    } else if (outcome.status === 'fallback-only') {
      setShowSocialFallbackMenu(true);
    }
  };

  // Initialize Semiotic Touchpoints, Celestial, Screenwrite & Conclusion Plates
  const semioticTouchpoints =
    metadata.content.semioticTouchpoints ||
    buildDefaultSemioticTouchpoints(metadata.title, metadata.tone, metadata.content.seedPrompt);

  const celestialCalibration = useMemo(() => {
    const savedPlate = metadata.content.celestialCalibration;
    if (isAuthorizedCelestialPlate(savedPlate)) {
      return savedPlate!;
    }
    if (hasConfiguredCelestialProfile(profile?.celestialProfile)) {
      return buildZinePlateFromPersonalProfile(profile!.celestialProfile!, {
        zineTitle: metadata.title,
        zineArchetype: metadata.content.archetype_identity,
        activeScryTags: savedPlate?.activeScryTags,
      });
    }
    return buildIssueCreationCelestialPlate({
      createdAtMs: metadata.timestamp,
      zineTitle: metadata.title,
      zineArchetype: metadata.content.archetype_identity,
      activeScryTags: savedPlate?.activeScryTags,
      includedInPublication: savedPlate?.includedInPublication ?? true,
    });
  }, [
    metadata.content.celestialCalibration,
    metadata.content.archetype_identity,
    metadata.title,
    metadata.timestamp,
    profile?.celestialProfile,
  ]);

  const screenwritePlate =
    metadata.content.screenwritePlate ||
    buildDefaultScreenwritePlate(
      metadata.title,
      metadata.content.seedPrompt || '',
      metadata.tone
    );

  const conclusionPlate =
    metadata.content.conclusionPlate ||
    buildDefaultConclusionPlate(
      metadata.title,
      metadata.content.structuralConclusion,
      metadata.content.provocation,
      metadata.content.seedPrompt || ''
    );

  const artifactBoxItems =
    metadata.content.artifactBox && metadata.content.artifactBox.length > 0
      ? metadata.content.artifactBox
      : buildArtifactBox(
          {
            ...metadata.content,
            semioticTouchpoints,
            celestialCalibration,
            screenwritePlate,
            conclusionPlate,
          },
          metadata.id
        );

  useEffect(() => {
    const syncRevs = () => { fetchCompleteRevisions(uid, metadata.id).then(setRevisionHistory).catch(error => setRevisionNotice(error.message)); };
    syncRevs();
    window.addEventListener('mimi:vault-overflow-hydrated', syncRevs);
    return () => window.removeEventListener('mimi:vault-overflow-hydrated', syncRevs);
  }, [metadata.id, uid]);

  // Keyboard ArrowLeft / ArrowRight navigation across tabs
  useEffect(() => {
    const tabSequence: (
      | 'continuum'
      | 'carousel'
      | 'cover'
      | 'poster'
      | 'atlas'
      | 'screenwrite'
      | number
      | 'semiotic'
      | 'biosemiotics'
      | 'mirror'
      | 'celestial'
      | 'conclusion'
    )[] = [
      'continuum',
      'carousel',
      'cover',
      'poster',
      'atlas',
      'screenwrite',
      ...metadata.content.pages.map((_, idx) => idx),
      'semiotic',
      'biosemiotics',
      'mirror',
      'celestial',
      'conclusion',
    ];
    const handleArrowTurn = (e: KeyboardEvent) => {
      if (editingPageIndex !== null || structuredEditingIndex !== null) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        setReaderTab((curr) => {
          const idx = tabSequence.indexOf(curr);
          return tabSequence[(idx + 1) % tabSequence.length];
        });
      } else if (e.key === 'ArrowLeft') {
        setReaderTab((curr) => {
          const idx = tabSequence.indexOf(curr);
          return tabSequence[(idx - 1 + tabSequence.length) % tabSequence.length];
        });
      }
    };
    window.addEventListener('keydown', handleArrowTurn);
    return () => window.removeEventListener('keydown', handleArrowTurn);
  }, [metadata.content.pages, editingPageIndex, structuredEditingIndex]);

  const toggleVoiceover = async () => {
    if (isPlayingVoiceover) {
      if (voiceAudioRef.current) {
        voiceAudioRef.current.pause();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlayingVoiceover(false);
      return;
    }
    setIsLoadingVoiceover(true);
    try {
      const url = await generateSpeechAudioUrl(
        metadata.content.voiceoverScript || metadata.content.oracular_mirror
      );
      if (url === 'local_synthesis_triggered') {
        voiceAudioRef.current = null;
        setIsPlayingVoiceover(true);
        const pollSpeechEnd = window.setInterval(() => {
          if (!('speechSynthesis' in window) || !window.speechSynthesis.speaking) {
            window.clearInterval(pollSpeechEnd);
            setIsPlayingVoiceover(false);
          }
        }, 350);
        return;
      }
      const audio = new Audio(url);
      voiceAudioRef.current = audio;
      audio.onended = () => setIsPlayingVoiceover(false);
      await audio.play();
      setIsPlayingVoiceover(true);
    } catch (e) {
      console.warn('Voiceover TTS error:', e);
    } finally {
      setIsLoadingVoiceover(false);
    }
  };

  const [isJingleSaved, setIsJingleSaved] = useState(false);

  const handleComposeSoundtrack = async () => {
    setIsGeneratingMusic(true);
    try {
      const res = await generateAmbientMusic({
        prompt: `Title: "${metadata.title}". Archetype: "${metadata.content.archetype_identity || metadata.tone}". Tone: ${metadata.tone}. ${metadata.content.ambientDirection || 'Ambient gallery soundscape'}`,
        durationType: musicDurationType,
      });
      setMusicUrl(res.audioDataUrl);
      setIsJingleSaved(false);
    } catch (e) {
      console.warn('Lyria music generation error:', e);
    } finally {
      setIsGeneratingMusic(false);
    }
  };

  const handleSaveJingleToPocket = async () => {
    if (!musicUrl || isJingleSaved) return;
    await addToPocket(uid, 'echo', {
      zineId: metadata.id,
      zineTitle: `${metadata.title} // Lyria Score`,
      audioUrl: musicUrl,
      scriptHeadline: `Lyria Ambient Jingle: ${metadata.title}`,
      scriptBody: metadata.content.ambientDirection || `Relevant score for ${metadata.title}`,
    });
    setIsJingleSaved(true);
    setRevisionNotice(`Saved Lyria Jingle to The Pocket`);
  };

  const [savedPlateIndices, setSavedPlateIndices] = useState<Set<number>>(new Set());

  const handleBookmarkIssue = async () => {
    if (isSavedToPocket) return;
    await addToPocket(uid, 'zine_card', {
      zineId: metadata.id,
      zineTitle: metadata.title,
      zineArchetype: metadata.content.archetype_identity,
      zineTone: metadata.tone,
      coverImageUrl:
        metadata.coverImageUrl ||
        metadata.content.coverMediaUrl ||
        metadata.content.pages?.[0]?.originalMediaUrl ||
        undefined,
      colors: metadata.content.analysis?.visualPalette || [],
      platePreviews: (metadata.content.pages || []).map((p, idx) => ({
        pageNumber: p.pageNumber || idx + 1,
        headline: p.headline,
        subhead: p.subhead,
        bodyCopy: p.bodyCopy,
        layoutType: p.layoutType,
        imageUrl: p.originalMediaUrl,
        imagePrompt: p.imagePrompt,
      })),
    });
    setIsSavedToPocket(true);
    setRevisionNotice(`Saved Zine "${metadata.title}" with ${metadata.content.pages.length} plates to The Pocket`);
  };

  const handleSavePlateToPocket = async (page: ZinePage, index: number) => {
    if (savedPlateIndices.has(index)) return;
    await addToPocket(uid, 'saved_plate', {
      zineId: metadata.id,
      zineTitle: metadata.title,
      zineTone: metadata.tone,
      plateNumber: page.pageNumber || index + 1,
      plateHeadline: page.headline || `Act 0${index + 1}`,
      plateLayout: page.layoutType || 'editorial-spread',
      aspectRatio: '3:4',
      imageUrl: page.originalMediaUrl,
      prompt: page.imagePrompt || page.bodyCopy || page.headline,
      colors: metadata.content.analysis?.visualPalette || [],
    });
    setSavedPlateIndices((prev) => {
      const next = new Set(prev);
      next.add(index);
      return next;
    });
    setRevisionNotice(`Saved Plate 0${index + 1} (“${page.headline || metadata.title}”) to The Pocket`);
  };

  const saveCheckpoint = async (label: string, content: ZineContent) => {
    try {
      if (metadata.userId !== uid) throw new Error('Create a companion issue to edit this work.');
      const original = JSON.stringify(metadata);
      const result = await saveCompleteCheckpoint(metadata, label, content, updated => issuePersistence.saveNow(() => {
        const current = latestMetadata.current;
        if (current.id !== updated.id) throw new Error('The issue changed. The checkpoint remains in revision history.');
        return JSON.stringify(current) === original ? updated : { ...current, revisionId: updated.revisionId, revisionNumber: updated.revisionNumber };
      }));
      setMetadata(current => current.id !== result.updated.id ? current : JSON.stringify(current) === original ? result.updated : { ...current, revisionId: result.updated.revisionId, revisionNumber: result.updated.revisionNumber });
      setRevisionHistory(result.revisions); setCheckpointLabel('');
      setRevisionNotice(`Saved checkpoint "${label}" on this device.`);
    } catch (error) { setRevisionNotice(error instanceof Error ? error.message : 'Save failed. Your edits remain in this view.'); }
  };
  const handleSaveCheckpoint = () => saveCheckpoint(checkpointLabel.trim() || 'Issue checkpoint', {
    ...metadata.content, semioticTouchpoints, celestialCalibration,
  });

  const handleRestoreCheckpoint = (cp: ZineRevision) => {
    setMetadata((prev) => ({
      ...prev,
      title: cp.contentSnapshot.title,
      lifecycleState: cp.lifecycleState,
      revisionNumber: cp.revisionNumber,
      content: cp.contentSnapshot,
    }));
    setRevisionNotice(`Restored to "${cp.checkpointName}" (Rev ${cp.revisionNumber})`);
  };

  const handleForkCompanionIssue = async () => {
    try {
      const forked = await saveCompleteIssue({ ...metadata, id: `zine_fork_${crypto.randomUUID()}`, userId: uid, parentZineId: metadata.id, lifecycleState: 'composing', revisionNumber: 1 });
      setMetadata(forked); setRevisionNotice(`Branched companion issue: ${forked.title}`);
    } catch (error) { setRevisionNotice(error instanceof Error ? error.message : 'Could not save companion issue.'); }
  };

  const handleAnchorProvocation = () => {
    const now = Date.now();
    const provocationText =
      metadata.content.provocation ||
      metadata.content.structuralConclusion ||
      metadata.content.oracular_mirror;
    saveLocalAnchor(uid, {
      id: `anchor_provocation_${now}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'approved',
      visibility: 'private',
      anchorType: 'mood',
      label: `Provocation // ${metadata.title}`,
      description: provocationText,
      linkedZineIds: [metadata.id],
      linkedAssetIds: [],
      usageCount: 1,
    });
    setAnchoredProvocation(true);
  };

  const handleSavePageLayout = async (elements: EditorElement[]) => {
    if (editingPageIndex === null) return;
    const updatedPages = [...metadata.content.pages];
    updatedPages[editingPageIndex] = {
      ...updatedPages[editingPageIndex],
      customLayout: { elements },
    };
    const updatedMetadata = {
      ...metadata,
      content: { ...metadata.content, pages: updatedPages },
    };
    setMetadata(updatedMetadata);
    setEditingPageIndex(null);
    if (user) {
      try {
        await issuePersistence.saveNow(updatedMetadata);
        setRevisionNotice('Spread saved to the existing issue.');
      } catch {
        setRevisionNotice('Cloud sync failed. Your spread edits remain in this view.');
      }
    }
  };

  const handleStructuredSavePage = async (updatedPage: ZinePage, note: string) => {
    if (structuredEditingIndex === null) return;
    const pages = [...metadata.content.pages]; pages[structuredEditingIndex] = updatedPage;
    const content = { ...metadata.content, pages, semioticTouchpoints, celestialCalibration };
    setMetadata(previous => ({ ...previous, content }));
    await saveCheckpoint(note, content);
  };
  const handleSaveScreenwritePlate = async (updatedScreenwrite: typeof screenwritePlate, note: string) => {
    const content = { ...metadata.content, screenwritePlate: updatedScreenwrite, semioticTouchpoints, celestialCalibration, conclusionPlate };
    setMetadata(previous => ({ ...previous, content }));
    await saveCheckpoint(note, content);
  };

  const handleRecordAssetProvenance = (
    target: 'cover' | 'screenwrite' | number,
    record: ProcessedAssetProvenance,
    newImageUrl: string,
    imageOverride?: TreatmentRecipe | null
  ) => {
    setMetadata((prev) => {
      const nextProvenance = [
        record,
        ...(prev.content.assetProvenance || []),
      ].slice(0, 30);

      if (target === 'cover') {
        return {
          ...prev,
          coverImageUrl: newImageUrl,
          content: {
            ...prev.content,
            coverMediaUrl: newImageUrl,
            assetProvenance: nextProvenance,
          },
        };
      }
      if (target === 'screenwrite') {
        const currentSw = prev.content.screenwritePlate || screenwritePlate;
        return {
          ...prev,
          content: {
            ...prev.content,
            screenwritePlate: {
              ...currentSw,
              imageUrl: newImageUrl,
            },
            assetProvenance: nextProvenance,
          },
        };
      }
      const nextPages = [...prev.content.pages];
      if (nextPages[target]) {
        nextPages[target] = {
          ...nextPages[target],
          originalMediaUrl: newImageUrl,
          imageTreatmentOverride: imageOverride ?? nextPages[target].imageTreatmentOverride,
          lastProvenanceId: record.id,
        };
      }
      return {
        ...prev,
        content: {
          ...prev.content,
          pages: nextPages,
          assetProvenance: nextProvenance,
        },
      };
    });
  };

  const handleSaveTouchpointObject = async (obj: SemioticTouchpointObject) => {
    await addToPocket(uid, 'zine_card', {
      zineId: metadata.id,
      zineTitle: `${metadata.title} // ${obj.title}`,
      zineArchetype: obj.category,
      zineTone: metadata.tone,
      prompt: obj.description,
      imageUrl: obj.imageUrl,
    });
    saveLocalAnchor(uid, {
      id: `anchor_obj_${Date.now()}`,
      ownerId: uid,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'approved',
      visibility: 'private',
      anchorType: 'material',
      label: obj.title,
      description: `${obj.category}: ${obj.description}`,
      linkedZineIds: [metadata.id],
      linkedAssetIds: [],
      usageCount: 1,
    });
    setRevisionNotice(`Deposited artifact "${obj.title}" to The Pocket`);
  };

  const handleSaveTouchpointLexicon = async (lex: SemioticTouchpointLexicon) => {
    await addToPocket(uid, 'script', {
      zineId: metadata.id,
      zineTitle: metadata.title,
      scriptHeadline: lex.term,
      scriptBody: `${lex.partOfSpeech} · ${lex.etymologyOrCadence} — ${lex.definition}. Context: "${lex.contextualUsage}"`,
    });
    saveLocalAnchor(uid, {
      id: `anchor_lex_${Date.now()}`,
      ownerId: uid,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'approved',
      visibility: 'private',
      anchorType: 'visual_motif',
      label: lex.term,
      description: lex.definition,
      linkedZineIds: [metadata.id],
      linkedAssetIds: [],
      usageCount: 1,
    });
    setRevisionNotice(`Added "${lex.term}" to Lexicon`);
  };

  const handleExploreInScry = (inq: SemioticTouchpointInquiry) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(inq.suggestedScryQuery).catch(() => {});
    }
    setRevisionNotice(`Copied research query for Scry: "${inq.suggestedScryQuery}"`);
  };

  const handleDepositArtifactItem = async (item: ZineArtifactBoxItem) => {
    if (item.type === 'object') {
      await addToPocket(uid, 'zine_card', {
        zineId: metadata.id,
        zineTitle: `${metadata.title} // ${item.title}`,
        imageUrl: item.imageUrl,
        prompt: item.description,
      });
    } else if (item.type === 'lexicon') {
      await addToPocket(uid, 'script', {
        zineId: metadata.id,
        scriptHeadline: item.title,
        scriptBody: item.description,
      });
    } else if (item.type === 'inquiry') {
      await addToPocket(uid, 'omen', {
        zineId: metadata.id,
        omenText: `${item.title}: ${item.description}`,
      });
    } else {
      await addToPocket(uid, 'image', {
        zineId: metadata.id,
        imageUrl: item.imageUrl,
        prompt: item.description,
      });
    }
    setRevisionNotice(`Saved specimen "${item.title}" to Pocket`);
  };

  const handleToggleCelestialIncluded = (included: boolean) => {
    const updatedCelestial = {
      ...celestialCalibration,
      enabled: true,
      isUserAuthorized: true,
      includedInPublication: Boolean(included),
    };
    const updatedContent: ZineContent = {
      ...metadata.content,
      celestialCalibration: updatedCelestial,
      semioticTouchpoints,
    };
    const note = updatedCelestial.includedInPublication
      ? 'Included Celestial Calibration Plate in Publication'
      : 'Hidden Celestial Calibration Plate from Publication';
    const { updatedZine, revisions, writeResult } = saveLocalZineRevisionCheckpoint(
      metadata.id,
      note,
      updatedContent,
      metadata.lifecycleState || 'composing',
      uid
    );
    setRevisionHistory(revisions);
    if (updatedZine) {
      setMetadata(updatedZine);
    } else {
      setMetadata((prev) => ({
        ...prev,
        content: updatedContent,
      }));
    }
    setRevisionNotice(
      writeResult.ok
        ? note
        : `Storage failure (${writeResult.error?.reason || 'write_failed'}): previous saved state retained.`
    );
  };

  const handleUpdateCelestialPlate = (updatedCelestial: CelestialPlateType) => {
    const updatedContent: ZineContent = {
      ...metadata.content,
      celestialCalibration: updatedCelestial,
      semioticTouchpoints,
      screenwritePlate,
      conclusionPlate,
    };
    const { updatedZine, revisions, writeResult } = saveLocalZineRevisionCheckpoint(
      metadata.id,
      'Recalibrated Celestial Ephemeris & Chromatic Palette',
      updatedContent,
      metadata.lifecycleState || 'composing',
      uid
    );
    setRevisionHistory(revisions);
    if (updatedZine) {
      setMetadata(updatedZine);
    } else {
      setMetadata((prev) => ({
        ...prev,
        content: updatedContent,
      }));
    }
    setRevisionNotice(
      writeResult.ok
        ? 'Updated 3-Layer Celestial Calibration'
        : `Storage failure (${writeResult.error?.reason || 'write_failed'}): previous saved Celestial state retained.`
    );
  };

  const handleUpdateSemioticPlate = (updatedSemiotic: typeof semioticTouchpoints) => {
    const updatedContent: ZineContent = {
      ...metadata.content,
      semioticTouchpoints: updatedSemiotic,
      celestialCalibration,
      screenwritePlate,
      conclusionPlate,
    };
    const { updatedZine, revisions, writeResult } = saveLocalZineRevisionCheckpoint(
      metadata.id,
      'Updated Semiotic Touchpoints Trio',
      updatedContent,
      metadata.lifecycleState || 'composing',
      uid
    );
    setRevisionHistory(revisions);
    if (updatedZine) {
      setMetadata(updatedZine);
    } else {
      setMetadata((prev) => ({
        ...prev,
        content: updatedContent,
      }));
    }
    setRevisionNotice(
      writeResult.ok
        ? 'Updated Semiotic Touchpoints (Object · Lexicon · Inquiry)'
        : `Storage failure (${writeResult.error?.reason || 'write_failed'}): previous saved Semiotic state retained.`
    );
  };

  const handlePromoteVoiceComment = (comment: PlateVoiceComment) => {
    const parsedNum = parseInt(comment.plateId.replace(/[^0-9]/g, ''), 10) || 1;
    const pageIdx = Math.max(0, Math.min(metadata.content.pages.length - 1, parsedNum - 1));
    const updatedPages = [...metadata.content.pages];
    const targetPage = updatedPages[pageIdx];
    if (targetPage) {
      updatedPages[pageIdx] = {
        ...targetPage,
        bodyCopy: `${targetPage.bodyCopy}\n\n[CURATORIAL VOICE MARGINALIA]: “${comment.transcript}”`,
      };
      const updatedContent: ZineContent = {
        ...metadata.content,
        pages: updatedPages,
        semioticTouchpoints,
        celestialCalibration,
        screenwritePlate,
        conclusionPlate,
      };
      setMetadata((prev) => ({ ...prev, content: updatedContent }));
      setRevisionNotice(`Promoted voice memo to Plate 0${pageIdx + 1} narrative`);
    }
  };

  const handleTriggerContinuum = () => {
    const followUp = buildContinuumFollowUpPrompt(
      metadata.title,
      metadata.content.structuralConclusion || metadata.content.oracular_mirror,
      metadata.content.seedPrompt
    );
    if (onBeginContinuum) {
      onBeginContinuum(followUp, metadata.tone);
    }
  };

  return (
    <div
      className="w-full min-h-screen pb-48 bg-nous-base text-nous-text relative"
      style={activeCustomFont ? { fontFamily: `"${activeCustomFont}", var(--font-serif), serif` } : undefined}
    >
      {issuePersistence.error && <p role="alert">{issuePersistence.error}</p>}
      {!issuePersistence.ready && <p role="status">Restoring saved issue…</p>}
      <fieldset disabled={!issuePersistence.ready} className="contents">
      {generationError && generationError.source === 'regenerate' && (
        <div
          role="alert"
          data-testid="regeneration-error-banner"
          className="border-b border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/30 px-4 py-3 text-sm font-sans flex flex-wrap items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-800 dark:text-amber-300 font-semibold">
              Regeneration Failed ({generationError.code}) · Existing Issue Preserved
            </p>
            <p className="text-xs text-nous-text">
              {generationError.message}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onRetryGeneration && (
              <button
                type="button"
                onClick={onRetryGeneration}
                className="px-3 py-1 rounded-full bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-[0.16em]"
              >
                Retry Regeneration
              </button>
            )}
            {onCreateFallbackDraft && (
              <button
                type="button"
                onClick={onCreateFallbackDraft}
                className="px-3 py-1 rounded-full border border-nous-border bg-white/80 dark:bg-white/5 text-nous-text font-mono text-[10px] uppercase tracking-[0.16em]"
              >
                Open Local Template Draft
              </button>
            )}
            {onDismissGenerationError && (
              <button
                type="button"
                onClick={onDismissGenerationError}
                className="px-2 py-1 text-xs font-mono text-nous-subtle hover:text-nous-text"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}
      {metadata.content.generationMode === 'local-template' && (
        <p role="status" className="border-b border-nous-border p-4 text-sm font-sans text-nous-subtle">
          Local template draft · AI generation was unavailable. Your words are preserved; the editorial copy is a template.
        </p>
      )}
      {/* Freeform Layout Editor */}
      {editingPageIndex !== null && (
        <ZineLayoutEditor
          page={metadata.content.pages[editingPageIndex]}
          tone={metadata.tone}
          onSave={handleSavePageLayout}
          onCancel={() => setEditingPageIndex(null)}
        />
      )}

      {/* Structured Plate Editor Modal */}
      {structuredEditingIndex !== null && (
        <StructuredPlateEditorModal
          isOpen={structuredEditingIndex !== null}
          onClose={() => setStructuredEditingIndex(null)}
          page={metadata.content.pages[structuredEditingIndex]}
          pageIndex={structuredEditingIndex}
          zineId={metadata.id}
          zineTitle={metadata.title}
          zineSeedPrompt={metadata.content.seedPrompt || metadata.content.oracular_mirror}
          zineTreatment={metadata.content.activeTreatment || accountDefaultTreatment || null}
          onSavePage={handleStructuredSavePage}
        />
      )}

      {/* Dedicated Screenwrite Editor Modal */}
      {isEditingScreenwrite && (
        <ScreenwriteEditorModal
          isOpen={isEditingScreenwrite}
          onClose={() => setIsEditingScreenwrite(false)}
          plate={screenwritePlate}
          zineTitle={metadata.title}
          onSavePlate={handleSaveScreenwritePlate}
        />
      )}

      {/* Zine Signal Modal (Decoupled from Sentinel) */}
      <ZineSignalModal
        isOpen={showSignalModal}
        onClose={() => setShowSignalModal(false)}
        zine={metadata}
        activePlateIndex={typeof readerTab === 'number' ? readerTab : 'continuum'}
      />

      {/* Artifact Box Drawer */}
      <ArtifactBoxDrawer
        isOpen={showArtifactDrawer}
        onClose={() => setShowArtifactDrawer(false)}
        items={artifactBoxItems}
        zineTitle={metadata.title}
        onDepositItem={handleDepositArtifactItem}
        onPromoteVoiceComment={handlePromoteVoiceComment}
      />

      {/* UNIFIED SLIM HEADER BAR: Studio Back + Primary Views + Sections Dropdown + Reading Controls */}
      <div className="sticky top-16 z-20 px-4 md:px-12 pt-3 pointer-events-none">
        <div className="max-w-5xl mx-auto pointer-events-auto flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 rounded-2xl bg-nous-surface/95 backdrop-blur-xl border border-nous-border shadow-sm">
          <div className="flex flex-wrap items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={onReset}
              aria-label="Return to Studio"
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-nous-text hover:text-[#109E6C] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ChevronLeft size={14} />
              <span>Studio</span>
            </button>

            <span className="h-4 w-px bg-nous-border mx-1" />

            {(
              [
                { id: 'continuum', label: 'Full Issue' },
                { id: 'poster', label: 'Poster' },
                { id: 'atlas', label: 'Atlas' },
                { id: 'screenwrite', label: 'Script' },
                { id: 'carousel', label: 'Carousel' },
              ] as const
            ).map((view) => (
              <button
                key={view.id}
                type="button"
                onClick={() => {
                  setReaderTab(view.id);
                  setShowSectionsMenu(false);
                }}
                className={`px-2.5 py-1.5 rounded-xl font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition-all whitespace-nowrap cursor-pointer ${
                  readerTab === view.id
                    ? 'bg-nous-text text-nous-base'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                {view.label}
              </button>
            ))}

            {/* Sections Dropdown for Cover, Acts, Lenses & Epilogue */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSectionsMenu((prev) => !prev)}
                aria-expanded={showSectionsMenu}
                className={`px-2.5 py-1.5 rounded-xl font-mono text-[10px] font-semibold uppercase tracking-[0.12em] flex items-center gap-1 transition-all whitespace-nowrap cursor-pointer ${
                  typeof readerTab === 'number' ||
                  ['cover', 'semiotic', 'biosemiotics', 'mirror', 'celestial', 'conclusion'].includes(
                    String(readerTab)
                  )
                    ? 'bg-[#109E6C] text-white'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                <span>
                  {typeof readerTab === 'number'
                    ? `Act ${readerTab + 1}`
                    : readerTab === 'cover'
                    ? 'Cover'
                    : readerTab === 'semiotic'
                    ? 'Semiotics'
                    : readerTab === 'biosemiotics'
                    ? 'Biosemiotics'
                    : readerTab === 'mirror'
                    ? 'Mirror'
                    : readerTab === 'celestial'
                    ? 'Celestial'
                    : readerTab === 'conclusion'
                    ? 'Conclusion'
                    : 'Sections'}
                </span>
                <ChevronDown size={11} />
              </button>

              {showSectionsMenu && (
                <div className="absolute left-0 mt-1.5 w-48 z-40 rounded-xl border border-nous-border bg-[#FAF8F5] dark:bg-zinc-900 shadow-lg p-1.5 space-y-0.5 max-h-96 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setReaderTab('cover');
                      setShowSectionsMenu(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                      readerTab === 'cover' ? 'bg-nous-text text-nous-base' : 'text-nous-text hover:bg-black/5'
                    }`}
                  >
                    Cover
                  </button>
                  {metadata.content.pages.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setReaderTab(idx);
                        setShowSectionsMenu(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                        readerTab === idx ? 'bg-nous-text text-nous-base' : 'text-nous-text hover:bg-black/5'
                      }`}
                    >
                      Act {idx + 1}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setReaderTab('semiotic');
                      setShowSectionsMenu(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                      readerTab === 'semiotic' ? 'bg-nous-text text-nous-base' : 'text-nous-text hover:bg-black/5'
                    }`}
                  >
                    Semiotics
                  </button>
                  {metadata.content.biosemioticsPlate && (
                    <button
                      type="button"
                      onClick={() => {
                        setReaderTab('biosemiotics');
                        setShowSectionsMenu(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                        readerTab === 'biosemiotics' ? 'bg-[#109E6C] text-white' : 'text-nous-text hover:bg-black/5'
                      }`}
                    >
                      Biosemiotics
                    </button>
                  )}
                  {metadata.content.mirrorSpecimenPlate && (
                    <button
                      type="button"
                      onClick={() => {
                        setReaderTab('mirror');
                        setShowSectionsMenu(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                        readerTab === 'mirror' ? 'bg-nous-text text-nous-base' : 'text-nous-text hover:bg-black/5'
                      }`}
                    >
                      Mirror Specimen
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setReaderTab('celestial');
                      setShowSectionsMenu(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                      readerTab === 'celestial' ? 'bg-nous-text text-nous-base' : 'text-nous-text hover:bg-black/5'
                    }`}
                  >
                    Celestial
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReaderTab('conclusion');
                      setShowSectionsMenu(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                      readerTab === 'conclusion' ? 'bg-nous-text text-nous-base' : 'text-nous-text hover:bg-black/5'
                    }`}
                  >
                    Conclusion
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                setFontSizeScale((prev) => (prev === 'normal' ? 'large' : 'normal'))
              }
              title="Toggle text size"
              className={`px-2 py-1.5 rounded-xl font-serif italic font-bold text-xs transition-colors cursor-pointer ${
                fontSizeScale === 'large'
                  ? 'bg-[#E6F7F0] text-[#0D7A53]'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              Aa
            </button>
            <button
              type="button"
              data-testid="analysis-reading-mode-toggle"
              onClick={() =>
                handleNonDestructiveRestyle({
                  ...activePresentation,
                  readingMode: activePresentation.readingMode === 'spread' ? 'scroll' : 'spread',
                })
              }
              title={
                activePresentation.readingMode === 'spread'
                  ? 'Switch to vertical Scroll reading'
                  : 'Switch to Spread / Flip reading'
              }
              className={`px-2.5 py-1.5 rounded-xl font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                activePresentation.readingMode === 'spread'
                  ? 'bg-[#141413] text-[#FAF8F5]'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              {activePresentation.readingMode === 'spread' ? 'Spread' : 'Scroll'}
            </button>
            <button
              type="button"
              onClick={() => setIsReadingMode((prev) => !prev)}
              title={isReadingMode ? 'Exit reading mode' : 'Pure reading mode'}
              className={`px-2.5 py-1.5 rounded-xl font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                isReadingMode
                  ? 'bg-[#109E6C] text-white'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              {isReadingMode ? 'Reading' : 'Focus'}
            </button>
            <button
              type="button"
              onClick={() => setShowArtifactDrawer(true)}
              title="Open Artifact Box"
              className="px-2.5 py-1.5 rounded-xl font-mono text-[10px] uppercase tracking-[0.12em] text-nous-subtle hover:text-nous-text flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Box size={11} />
              <span className="hidden sm:inline">Artifacts</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRevisionDrawer(!showRevisionDrawer)}
              className={`px-2.5 py-1.5 rounded-xl font-mono text-[10px] font-semibold uppercase tracking-[0.12em] flex items-center gap-1 transition-all cursor-pointer ${
                showRevisionDrawer
                  ? 'bg-[#109E6C] text-white'
                  : 'text-[#0D7A53] hover:bg-[#E6F7F0]/50'
              }`}
            >
              <History size={11} />
              <span>Rev {metadata.revisionNumber || 1}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Floating Selection Pin for Instant Text Passage Annotation */}
      <FloatingSelectionPin
        containerRef={zineContainerRef}
        onPinQuote={(quote) =>
          openInlineComposer({
            targetQuote: quote,
            pageIndex: typeof readerTab === 'number' ? readerTab : undefined,
          })
        }
      />

      <div
        ref={zineContainerRef}
        className="max-w-5xl mx-auto px-4 sm:px-6 md:px-12 pt-6 sm:pt-8 space-y-14 sm:space-y-20"
      >
        {/* REVEALED OUTPUT ACTIONS BAR (Refine · Regenerate · Compare · Save · Export · Publish) */}
        <section
          data-testid="revealed-output-actions"
          className="border border-nous-border rounded-2xl bg-white/75 dark:bg-zinc-900/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
            <span className="font-semibold text-nous-text">
              {(
                metadata.content.sessionProvenance?.effortMode ||
                metadata.content.studioConfig?.studio?.mode ||
                (metadata.isDeepThinking ? 'deep' : 'normal')
              ).toUpperCase()}
            </span>
            <span>·</span>
            <span>
              {(
                metadata.content.sessionProvenance?.outputType ||
                metadata.content.studioConfig?.studio?.generation?.outputType ||
                'zine'
              ).toUpperCase()}
            </span>
            <span>·</span>
            <span>
              {(
                metadata.content.sessionProvenance?.privacy ||
                metadata.content.studioConfig?.studio?.governance?.privacy ||
                'private'
              ).toUpperCase()}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 relative">
            <button
              type="button"
              data-testid="revealed-action-refine"
              onClick={() => {
                if (onRefineInStudio) {
                  onRefineInStudio(metadata);
                } else {
                  try {
                    localStorage.setItem(
                      'mimi_pending_studio_refine',
                      JSON.stringify({
                        text: metadata.content.seedPrompt || metadata.title,
                        tone: metadata.tone,
                        studioConfig: metadata.content.studioConfig,
                      })
                    );
                  } catch {}
                  onReset();
                }
              }}
              className="px-2.5 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text flex items-center gap-1.5 transition-colors"
            >
              <SlidersHorizontal size={11} />
              <span>Refine</span>
            </button>

            <button
              type="button"
              data-testid="revealed-action-regenerate"
              onClick={() => onRegenerateZine?.(metadata)}
              disabled={!onRegenerateZine}
              className="px-2.5 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text flex items-center gap-1.5 transition-colors disabled:opacity-45"
            >
              <RefreshCw size={11} />
              <span>Regenerate</span>
            </button>

            <button
              type="button"
              data-testid="revealed-action-restyle"
              onClick={() => setShowRestyleDrawer((prev) => !prev)}
              className={`px-2.5 py-1.5 border font-mono text-[9.5px] uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors cursor-pointer ${
                showRestyleDrawer
                  ? 'border-[#141413] bg-[#141413] text-white'
                  : 'border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] text-nous-text'
              }`}
            >
              <SlidersHorizontal size={11} />
              <span>Restyle Layout</span>
            </button>

            <button
              type="button"
              data-testid="revealed-action-compare"
              onClick={() => setShowComparePanel((prev) => !prev)}
              className={`px-2.5 py-1.5 border font-mono text-[9.5px] uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors ${
                showComparePanel
                  ? 'border-[#109E6C] bg-[#E6F7F0] text-[#0D7A53]'
                  : 'border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] text-nous-text'
              }`}
            >
              <Layers size={11} />
              <span>Compare{previousVariant ? ' (2)' : ''}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                data-testid="revealed-action-save"
                onClick={() => setShowSaveMenu((prev) => !prev)}
                className="px-2.5 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text flex items-center gap-1.5 transition-colors"
              >
                <Bookmark size={11} />
                <span>Save</span>
              </button>

              {showSaveMenu && (
                <div className="absolute right-0 mt-1.5 w-56 z-40 border border-nous-border bg-[#FAF8F5] dark:bg-zinc-900 shadow-lg p-1.5 space-y-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleBookmarkIssue();
                      setShowSaveMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 text-[10px] font-mono uppercase tracking-[0.14em] hover:bg-black/5 dark:hover:bg-white/10 text-nous-text flex items-center justify-between"
                  >
                    <span>{isSavedToPocket ? 'Saved to Pocket' : 'Save to Pocket'}</span>
                    {isSavedToPocket && <Check size={11} className="text-[#109E6C]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isSavedAsAnchor) {
                        saveLocalAnchor(uid, {
                          id: `anc_zine_${metadata.id}`,
                          ownerId: uid,
                          anchorType: 'visual_motif',
                          label: metadata.title,
                          description:
                            metadata.content.oracular_mirror ||
                            metadata.content.structuralConclusion ||
                            metadata.title,
                          approvalState: 'approved',
                          visibility:
                            metadata.content.studioConfig?.studio?.governance?.privacy === 'public'
                              ? 'public'
                              : 'private',
                          createdAt: Date.now(),
                          updatedAt: Date.now(),
                        });
                        setIsSavedAsAnchor(true);
                        setRevisionNotice(`Promoted "${metadata.title}" to Anchors`);
                      }
                      setShowSaveMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 text-[10px] font-mono uppercase tracking-[0.14em] hover:bg-black/5 dark:hover:bg-white/10 text-nous-text flex items-center justify-between"
                  >
                    <span>{isSavedAsAnchor ? 'Promoted to Anchor' : 'Promote to Anchor'}</span>
                    <AnchorIcon size={11} />
                  </button>
                  {onBeginContinuum && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowSaveMenu(false);
                        onBeginContinuum(
                          `Continue in Continuum from "${metadata.title}": ${metadata.content.provocation || metadata.content.oracular_mirror}`,
                          metadata.tone
                        );
                      }}
                      className="w-full text-left px-3 py-2 text-[10px] font-mono uppercase tracking-[0.14em] hover:bg-black/5 dark:hover:bg-white/10 text-nous-text flex items-center justify-between"
                    >
                      <span>Continue in Continuum</span>
                      <GitBranch size={11} />
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              data-testid="revealed-action-export-pdf"
              disabled={isExportingPdf}
              onClick={async () => {
                setIsExportingPdf(true);
                try {
                  const outcome = await exportZineAsPrintReadyPdf({ zine: metadata });
                  setRevisionNotice(outcome.message);
                } finally {
                  setIsExportingPdf(false);
                }
              }}
              title="Export current Zine as a print-ready PDF (choose A4/Letter & Portrait/Landscape)"
              className="px-2.5 py-1.5 border border-[#109E6C]/50 bg-[#E6F7F0]/70 dark:bg-[#109E6C]/15 hover:border-[#109E6C] font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#0D7A53] dark:text-[#34D399] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isExportingPdf ? <Loader2 size={11} className="animate-spin" /> : <FileText size={11} />}
              <span>{isExportingPdf ? 'PDF…' : 'PDF'}</span>
            </button>

            <button
              type="button"
              data-testid="revealed-action-export"
              onClick={() => setShowExportModal(true)}
              className="px-2.5 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text flex items-center gap-1.5 transition-colors"
            >
              <Download size={11} />
              <span>Export</span>
            </button>

            <button
              type="button"
              data-testid="revealed-action-publish"
              onClick={() => setShowCirculateModal(true)}
              title={
                (metadata.content.studioConfig?.studio?.governance?.privacy || 'private') === 'private'
                  ? 'Private session — explicit approval required before publishing'
                  : 'Circulate or publish to Proscenium'
              }
              className="px-2.5 py-1.5 bg-[#141413] text-white hover:bg-[#0D7A53] font-mono text-[9.5px] uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors"
            >
              <Shield size={11} />
              <span>Publish</span>
            </button>
          </div>
        </section>

        {revisionNotice && (
          <div className="px-4 py-2 border border-[#109E6C]/40 bg-[#E6F7F0]/60 font-mono text-[11px] text-[#0D7A53] flex items-center justify-between">
            <span>{revisionNotice}</span>
            <button
              type="button"
              onClick={() => setRevisionNotice(null)}
              aria-label="Dismiss notice"
              className="text-[#0D7A53] hover:opacity-75"
            >
              <X size={12} />
            </button>
          </div>
        )}

        {showRestyleDrawer && (
          <section data-testid="analysis-restyle-drawer" className="animate-in fade-in duration-150">
            <EditorialPresentationControl
              value={activePresentation}
              onChange={handleNonDestructiveRestyle}
              source="reader-restyle"
              title="Non-Destructive Layout Restyling"
              subtitle="Switch editorial presets, typography, paperspace, symmetry, or Scroll vs. Spread/Flip mode without regenerating approved prose or manual plate edits."
            />
          </section>
        )}

        {/* COMPARE VARIATION PANEL */}
        {showComparePanel && (
          <section
            data-testid="analysis-compare-panel"
            className="border border-nous-border bg-[#F4F0E8]/70 dark:bg-zinc-900/70 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] block">
                  OUTPUT COMPARISON
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  {previousVariant ? 'Current Edition vs. Previous Variant' : 'Current Edition Snapshot'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowComparePanel(false)}
                aria-label="Close comparison"
                className="p-1.5 text-nous-subtle hover:text-nous-text"
              >
                <X size={15} />
              </button>
            </div>

            {previousVariant ? (
              <div className="grid md:grid-cols-2 gap-4">
                {[
                  { label: `Previous (Rev ${previousVariant.revisionNumber || 1})`, item: previousVariant },
                  { label: `Current (Rev ${metadata.revisionNumber || 1})`, item: metadata },
                ].map(({ label, item }) => (
                  <div
                    key={item.id + label}
                    className="border border-nous-border bg-white/80 dark:bg-black/30 p-4 space-y-2.5"
                  >
                    <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle block">
                      {label}
                    </span>
                    <h4 className="font-serif text-xl text-nous-text">{item.title}</h4>
                    <p className="font-serif italic text-sm text-nous-subtle">
                      “{item.content.oracular_mirror}”
                    </p>
                    <p className="font-mono text-[10px] text-nous-subtle">
                      Tone: {item.tone} · Plates: {item.content.pages.length} · Effort:{' '}
                      {(
                        item.content.sessionProvenance?.effortMode ||
                        item.content.studioConfig?.studio?.mode ||
                        'normal'
                      ).toUpperCase()}
                    </p>
                    <p className="text-xs text-nous-text border-t border-nous-border/60 pt-2">
                      {item.content.structuralConclusion}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4 border border-nous-border bg-white/70 dark:bg-black/25 p-4">
                <div className="space-y-1">
                  <p className="font-serif text-base text-nous-text">
                    No prior variation staged yet for “{metadata.title}”.
                  </p>
                  <p className="font-mono text-[10px] text-nous-subtle">
                    Run Regenerate to generate a side-by-side alternative while keeping this edition intact for comparison.
                  </p>
                </div>
                {onRegenerateZine && (
                  <button
                    type="button"
                    onClick={() => onRegenerateZine(metadata)}
                    className="px-3.5 py-1.5 bg-[#141413] text-white font-mono text-[9.5px] uppercase tracking-[0.16em]"
                  >
                    Generate Comparison Variant
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {/* CONTINUUM REVISION CHECKPOINTS & BRANCHING DRAWER */}
        {showRevisionDrawer && (
          <section className="mimi-card p-6 sm:p-8 space-y-5 animate-in fade-in duration-150">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-nous-border pb-4">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53]">
                  CONTINUUM VERSIONING // NON-DESTRUCTIVE BRANCHING
                </span>
                <h3 className="font-serif italic text-3xl text-nous-text">
                  Revision Checkpoints & Companion Branching
                </h3>
              </div>

              <button
                type="button"
                onClick={handleForkCompanionIssue}
                className="px-4 py-2 rounded-full bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/35 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-1.5 hover:bg-[#109E6C] hover:text-white transition-all"
              >
                <GitBranch size={12} />
                <span>Branch into Companion Issue</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="text"
                value={checkpointLabel}
                onChange={(e) => setCheckpointLabel(e.target.value)}
                placeholder="Named checkpoint label (e.g. Pre-Darkroom Pass)..."
                className="flex-1 rounded-xl bg-[#F4F0E8] border border-nous-border px-4 py-2.5 font-serif text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
              <button
                type="button"
                onClick={handleSaveCheckpoint}
                className="px-6 py-2.5 rounded-full bg-[#141413] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em]"
              >
                Save Checkpoint
              </button>
            </div>

            {revisionNotice && (
              <p className="font-mono text-xs text-[#0D7A53]">{revisionNotice}</p>
            )}

            {revisionHistory.length > 0 && (
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
                {revisionHistory.map((cp) => (
                  <div
                    key={cp.id}
                    className="p-4 rounded-2xl bg-[#F4F0E8] border border-nous-border flex flex-col justify-between space-y-2"
                  >
                    <div>
                      <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                        REV {cp.revisionNumber} · {cp.lifecycleState.toUpperCase()}
                      </span>
                      <h4 className="font-serif italic text-lg text-nous-text">
                        {cp.checkpointName}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreCheckpoint(cp)}
                      className="text-left font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] hover:underline"
                    >
                      Restore Snapshot →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 5-PLATE CAROUSEL GRAMMAR & ACCESSION INTEGRITY VIEW (Shown when '5-PLATE CAROUSEL' tab is selected) */}
        {readerTab === 'carousel' && (
          <section className="mimi-card p-5 sm:p-8 space-y-6 border border-nous-border overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-nous-border pb-4">
              <div className="min-w-0">
                <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] block">
                  PORTABLE EDITORIAL ARTIFACT · 5-PLATE CAROUSEL GRAMMAR
                </span>
                <h2 className="font-serif italic text-2xl sm:text-3xl text-nous-text break-words">
                  {toEditorialTitleCase(metadata.title || metadata.content.editorialDocument?.title)}
                </h2>
                <p className="font-serif italic text-sm text-nous-subtle break-words">
                  {normalizeEditorialSentenceCase(metadata.content.oracular_mirror || metadata.content.editorialDocument?.subtitle)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeTreatmentPresentation && (
                  <span
                    data-testid="reader-carousel-treatment-badge"
                    className="px-3 py-1 rounded-lg bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/35 font-mono text-[9px] uppercase tracking-widest"
                  >
                    LOOK: {activeTreatmentPresentation.badgeLabel}
                  </span>
                )}
                {metadata.content.editorialDocument?.disclosure && (
                  <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300 font-mono text-[9px] uppercase tracking-widest">
                    {(typeof metadata.content.editorialDocument.disclosure === 'string'
                      ? metadata.content.editorialDocument.disclosure
                      : metadata.content.editorialDocument.disclosure.relationshipType ||
                        metadata.content.editorialDocument.disclosure.disclosureStatement ||
                        'INDEPENDENT'
                    ).toUpperCase()}
                  </span>
                )}
              </div>
            </div>

            {/* 5-Plate Sequence Selector */}
            {(() => {
              const docPlates = metadata.content.editorialDocument?.plates;
              const carouselPlates =
                Array.isArray(docPlates) && docPlates.length === 5
                  ? docPlates
                  : buildFivePlateCarousel(
                      metadata.content,
                      metadata.content.oracular_mirror || metadata.title
                    );
              const activePlate: any = carouselPlates[activeCarouselIdx] || carouselPlates[0];
              const usageLedger: any[] =
                metadata.content.editorialDocument?.accessionUsage ||
                metadata.content.accessionUsage ||
                (metadata.content as any).accessionUsageLedger ||
                [];
              return (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {Object.entries(CAROUSEL_ROLE_META).map(([roleKey, meta], idx) => {
                      const isCurrent = activeCarouselIdx === idx;
                      return (
                        <button
                          key={roleKey}
                          type="button"
                          onClick={() => setActiveCarouselIdx(idx)}
                          className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                            isCurrent
                              ? 'bg-[#141413] text-[#FAF8F5] border-[#141413]'
                              : 'bg-nous-base/60 border-nous-border text-nous-text hover:border-nous-text/40'
                          }`}
                        >
                          <span className="block font-mono text-[9px] uppercase tracking-widest opacity-75">
                            {meta.code}
                          </span>
                          <span className="block font-serif italic text-xs mt-0.5 line-clamp-1 opacity-90">
                            {meta.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {activePlate && (() => {
                    const plateOrder = activePlate.sequenceNumber ?? activePlate.order ?? activeCarouselIdx + 1;
                    const plateRoleLabel = String(
                      activePlate.roleTitle || activePlate.carouselRole || activePlate.role || 'THRESHOLD'
                    ).toUpperCase();
                    const plateMediaUrl = activePlate.imageUrl || activePlate.mediaUrl;
                    const plateAuthorship = activePlate.authorshipOrigin || activePlate.authorship || 'user';
                    const plateBody = activePlate.bodyCopy || activePlate.body || '';
                    return (
                      <div className="grid md:grid-cols-12 gap-6 items-center p-4 sm:p-5 rounded-2xl bg-nous-base/50 border border-nous-border">
                        <div className="md:col-span-5">
                          {plateMediaUrl ? (
                            <div className="relative overflow-hidden rounded-xl border border-nous-border">
                              <img
                                src={plateMediaUrl}
                                alt={activePlate.headline || plateRoleLabel}
                                className={`w-full aspect-[4/5] object-cover ${
                                  activeTreatmentPresentation?.imageFilterClass || ''
                                }`}
                              />
                              {activeTreatmentPresentation && (
                                <div
                                  aria-hidden="true"
                                  className={`pointer-events-none absolute inset-0 ${activeTreatmentPresentation.overlayTintClass}`}
                                />
                              )}
                            </div>
                          ) : (
                            <div className="w-full aspect-[4/5] rounded-xl border border-nous-border bg-nous-surface flex items-center justify-center p-6 text-center font-serif italic text-nous-subtle">
                              Editorial Plate 0{plateOrder} · {plateRoleLabel}
                            </div>
                          )}
                        </div>
                        <div className="md:col-span-7 space-y-4 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53]">
                              PLATE 0{plateOrder} // {plateRoleLabel}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/30 font-mono text-[9px] uppercase tracking-widest">
                              {plateAuthorship === 'user'
                                ? 'AUTHORED BY YOU'
                                : plateAuthorship === 'hybrid' || plateAuthorship === 'assisted'
                                ? 'CURATOR + MIMI ASSISTED'
                                : 'MIMI INTERPRETATION'}
                            </span>
                          </div>
                          <h3 className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight break-words">
                            {toEditorialTitleCase(activePlate.headline)}
                          </h3>
                          <p className="font-serif text-base sm:text-lg text-nous-text leading-relaxed break-words">
                            {normalizeEditorialSentenceCase(plateBody)}
                          </p>
                          {activePlate.pullQuote && (
                            <blockquote className="pl-4 border-l-2 border-[#109E6C] font-serif italic text-sm text-nous-subtle">
                              “{normalizeEditorialSentenceCase(activePlate.pullQuote)}”
                            </blockquote>
                          )}
                          {activePlate.caption && (
                            <p className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle pt-2 border-t border-nous-border/60">
                              {activePlate.caption}
                            </p>
                          )}
                          {(activePlate.treatmentNegative ||
                            metadata.content.treatmentNegative ||
                            metadata.content.activeTreatment?.catalogueCode) && (
                            <p
                              data-testid="plate-treatment-negative-disclosure"
                              className="font-mono text-[10px] tabular-nums text-[#0D7A53]"
                            >
                              Treatment Negative{' '}
                              {activePlate.treatmentNegative?.catalogueCode ||
                                metadata.content.treatmentNegative?.catalogueCode ||
                                metadata.content.activeTreatment?.catalogueCode}{' '}
                              · v
                              {activePlate.treatmentNegative?.treatmentVersion ||
                                metadata.content.treatmentNegative?.treatmentVersion ||
                                metadata.content.activeTreatment?.version ||
                                1}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Accession-to-Zine Usage Receipt */}
                  {usageLedger.length > 0 && (
                    <div className="pt-3 border-t border-nous-border/70 space-y-2">
                      <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-nous-subtle">
                        ACCESSION-TO-ZINE TRACEABILITY RECEIPT ({usageLedger.length} ASSETS VERIFIED)
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {usageLedger.map((u, uIdx) => {
                          const code = u.accessionCode || u.accessionId || `ACC.00${uIdx + 1}`;
                          const placementList: string[] = Array.isArray(u.placedInPlateIds)
                            ? u.placedInPlateIds
                            : Array.isArray(u.usedIn)
                            ? u.usedIn
                            : [];
                          const placementSummary =
                            placementList.length > 0
                              ? placementList.join(' + ').toUpperCase()
                              : u.analyzed
                              ? 'ANALYTICAL EVIDENCE ONLY'
                              : 'EXCLUDED';
                          return (
                            <span
                              key={u.accessionId || uIdx}
                              className="px-3 py-1 rounded-full bg-nous-base border border-nous-border font-mono text-[9px] text-nous-text"
                              title={u.exclusionReason || u.notes || u.title || ''}
                            >
                              {code} · {placementSummary}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </section>
        )}

        {/* COVER, HERO TITLE & ELEVATED REFRACTION SUMMARY */}
        {(readerTab === 'continuum' || readerTab === 'cover') && (
          <>
            <header className="space-y-8 sm:space-y-10 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-nous-border/60 pb-3">
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-nous-subtle">
                    Editorial Issue · No. {metadata.content.coverComposite?.issueNumeral || '01'}
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  {profile?.currentSeason && (
                    <span className="font-serif italic text-base text-nous-subtle">
                      {profile.currentSeason}
                    </span>
                  )}
                  {!isReadingMode && (
                    <button
                      type="button"
                      data-testid="masthead-edit-title-button"
                      onClick={() => setShowTitleComposer((prev) => !prev)}
                      className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Type size={11} />
                      <span>{showTitleComposer ? 'Close Title' : 'Edit Title'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Editorial Masthead Title & Style Composer */}
              {!isReadingMode && showTitleComposer && (
                <div
                  data-testid="masthead-title-composer"
                  className="p-4 sm:p-5 rounded-2xl border border-nous-border bg-nous-surface space-y-4 animate-in fade-in duration-150"
                >
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="space-y-1 block">
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block">
                        Edition Title
                      </span>
                      <input
                        type="text"
                        data-testid="masthead-title-input"
                        value={draftTitleText}
                        onChange={(e) => setDraftTitleText(e.target.value)}
                        placeholder="Enter custom zine title..."
                        maxLength={120}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-nous-base text-nous-text font-serif italic text-xl focus:outline-none focus:border-[#109E6C]"
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block">
                        Subtitle / Cover Deck (Optional)
                      </span>
                      <input
                        type="text"
                        data-testid="masthead-subtitle-input"
                        value={draftSubtitleText}
                        onChange={(e) => setDraftSubtitleText(e.target.value)}
                        placeholder="Optional editorial deck..."
                        maxLength={140}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-nous-base text-nous-text font-sans text-sm focus:outline-none focus:border-[#109E6C]"
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block">
                      Display Typography Style
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {EDITORIAL_TITLE_STYLE_OPTIONS.map((opt) => {
                        const active = draftTitleStyle === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setDraftTitleStyle(opt.id)}
                            className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-nous-text text-nous-base border-nous-text'
                                : 'bg-nous-base border-nous-border text-nous-text hover:border-[#109E6C]'
                            }`}
                          >
                            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] block">
                              {opt.shortLabel}
                            </span>
                            <span className="font-sans text-[10px] opacity-75 block mt-0.5 leading-snug">
                              {opt.description}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftTitleText(metadata.title);
                        setDraftSubtitleText(metadata.subtitle || '');
                        setDraftTitleStyle(
                          resolveEditorialTitleStyle(
                            metadata.content.editorialTitleStyle,
                            metadata.tone
                          )
                        );
                        setShowTitleComposer(false);
                      }}
                      className="px-3.5 py-2 rounded-xl border border-nous-border font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle hover:text-nous-text cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      data-testid="masthead-save-title-button"
                      onClick={() => {
                        handleUpdateZineTitle(draftTitleText, draftSubtitleText, draftTitleStyle);
                        setShowTitleComposer(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-bold uppercase tracking-[0.18em] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check size={12} />
                      <span>Save Title</span>
                    </button>
                  </div>
                </div>
              )}

              <EditorialZineMasthead
                title={showTitleComposer ? draftTitleText || metadata.title : metadata.title}
                subtitle={showTitleComposer ? draftSubtitleText : metadata.subtitle}
                style={showTitleComposer ? draftTitleStyle : metadata.content.editorialTitleStyle}
                tone={metadata.tone}
                issueNumber={metadata.content.coverComposite?.issueNumeral || '01'}
                variant="hero"
                className="text-nous-text"
              />

              <blockquote className="font-serif italic text-xl sm:text-2xl md:text-4xl text-nous-subtle leading-relaxed max-w-3xl">
                “{normalizeEditorialSentenceCase(metadata.content.oracular_mirror)}”
              </blockquote>

              <div className="flex flex-wrap items-center justify-between gap-4 sm:gap-6 pt-4 border-t border-nous-border">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-nous-surface border border-nous-border flex items-center justify-center font-serif italic text-base text-nous-text">
                    {(metadata.userHandle || 'S')[0].toUpperCase()}
                  </div>
                  <span className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-nous-text">
                    @{metadata.userHandle || profile?.handle || 'subject_01'}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                    · {metadata.tone}
                  </span>
                  {activeTreatmentPresentation && (
                    <span
                      data-testid="reader-active-treatment-badge"
                      className="px-2.5 py-0.5 rounded-md bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/35 font-mono text-[9.5px] uppercase tracking-wider"
                    >
                      Look: {activeTreatmentPresentation.badgeLabel}
                    </span>
                  )}
                  {activeLensBadges.length > 0 && (
                    <span
                      data-testid="reader-active-lenses-badge"
                      className="px-2.5 py-0.5 rounded-md bg-nous-surface border border-nous-border font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle"
                    >
                      Lenses: {activeLensBadges.join(' · ')}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={toggleVoiceover}
                    disabled={isLoadingVoiceover}
                    className="px-5 py-2.5 rounded-full border border-nous-text/35 hover:border-nous-text bg-white/60 dark:bg-white/5 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-text flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    {isLoadingVoiceover ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : isPlayingVoiceover ? (
                      <Square size={12} className="text-red-600" />
                    ) : (
                      <Volume2 size={14} className="text-[#109E6C]" />
                    )}
                    <span>
                      {isPlayingVoiceover ? 'Stop Listening' : 'Listen'}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5 rounded-full border border-nous-border bg-white/50 dark:bg-white/5 px-3 py-1.5">
                    <select
                      aria-label="Soundtrack Length"
                      value={musicDurationType}
                      onChange={(e) => setMusicDurationType(e.target.value as 'clip' | 'full')}
                      className="bg-transparent text-[10px] font-mono uppercase tracking-wider text-nous-text focus:outline-none cursor-pointer"
                    >
                      <option value="clip">30s</option>
                      <option value="full">Full</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleComposeSoundtrack}
                      disabled={isGeneratingMusic}
                      className="px-3 py-1 rounded-full bg-nous-text text-nous-base text-[10px] font-mono uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                    >
                      {isGeneratingMusic ? (
                        <Loader2 size={11} className="animate-spin" />
                      ) : (
                        <Music size={11} />
                      )}
                      <span>Soundtrack</span>
                    </button>
                  </div>

                  <div className="relative">
                    <button
                      type="button"
                      data-testid="zine-metadata-share-button"
                      aria-label="Share"
                      aria-expanded={showSocialFallbackMenu}
                      disabled={isPublishingShare}
                      onClick={handleShareZineMetadata}
                      className="px-4 py-2.5 rounded-full border border-nous-text/35 hover:border-nous-text bg-white/60 dark:bg-white/5 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-text flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isPublishingShare ? (
                        <Loader2 size={14} className="animate-spin text-[#109E6C]" />
                      ) : shareFeedback === 'idle' ? (
                        <Share2 size={14} className="text-[#109E6C]" />
                      ) : (
                        <Check size={14} className="text-[#109E6C]" />
                      )}
                      <span>
                        {isPublishingShare
                          ? 'Publishing…'
                          : shareFeedback === 'shared'
                          ? 'Shared'
                          : shareFeedback === 'copied'
                          ? 'Copied'
                          : 'Share'}
                      </span>
                    </button>

                    {showSocialFallbackMenu && (
                      <div
                        data-testid="zine-share-fallback-popover"
                        className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] z-40 rounded-2xl border border-nous-border bg-[#FAF8F5] dark:bg-zinc-900 shadow-xl p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-nous-border/70 pb-2">
                          <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#0D7A53] font-bold">
                            LIVE SHAREABLE ZINE LINK
                          </span>
                          <button
                            type="button"
                            aria-label="Close share menu"
                            onClick={() => setShowSocialFallbackMenu(false)}
                            className="p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        </div>

                        <div className="flex items-center gap-2 p-2 rounded-xl border border-nous-border bg-white dark:bg-black/30">
                          <span className="flex-1 min-w-0 font-mono text-[10px] text-nous-text truncate select-all">
                            {publicZineUrl}
                          </span>
                          <button
                            type="button"
                            aria-label="Copy public URL"
                            onClick={async () => {
                              try {
                                await navigator.clipboard?.writeText(publicZineUrl);
                                setShareFeedback('copied');
                                setTimeout(() => setShareFeedback('idle'), 2200);
                              } catch {}
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#141413] text-white font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            {shareFeedback === 'copied' ? <Check size={10} /> : <Copy size={10} />}
                            <span>{shareFeedback === 'copied' ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setShowSocialFallbackMenu(false);
                              try {
                                const parsed = new URL(publicZineUrl);
                                window.history.pushState({}, '', `${parsed.pathname}${parsed.search}`);
                                window.dispatchEvent(new PopStateEvent('popstate'));
                              } catch {}
                            }}
                            className="flex-1 px-3 py-2 rounded-lg border border-[#109E6C] bg-[#E6F7F0] text-[#0D7A53] hover:bg-[#109E6C] hover:text-white font-mono text-[9.5px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <span>Open Live Reader</span>
                            <ExternalLink size={11} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowSocialFallbackMenu(false);
                              setShowExportModal(true);
                            }}
                            className="px-3 py-2 rounded-lg border border-nous-border bg-white/80 dark:bg-white/5 hover:border-nous-text font-mono text-[9.5px] uppercase tracking-wider text-nous-text cursor-pointer"
                          >
                            Permissions
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          {socialShareTargets.map((target) => (
                            <a
                              key={target.id}
                              href={target.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-lg border border-nous-border bg-white/80 dark:bg-white/5 hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-wider text-nous-text flex items-center justify-between gap-1 transition-colors"
                            >
                              <span>{target.label}</span>
                              <ExternalLink size={10} className="text-[#0D7A53]" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {musicUrl && (
                <div className="p-4 rounded-2xl border border-nous-border bg-white/70 dark:bg-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle font-bold block">
                      LYRIA AMBIENT SCORE // {metadata.content.ambientDirection || metadata.title}
                    </span>
                    <p className="font-serif italic text-xs text-nous-subtle">
                      Curated for {metadata.title} ({metadata.content.archetype_identity || metadata.tone})
                    </p>
                  </div>
                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <audio src={musicUrl} controls className="h-9 flex-1 sm:w-64" />
                    <button
                      type="button"
                      onClick={handleSaveJingleToPocket}
                      disabled={isJingleSaved}
                      className="px-3.5 py-1.5 rounded-full bg-[#109E6C] text-white font-mono text-[9px] uppercase font-bold tracking-wider hover:bg-[#0D7A53] disabled:opacity-50 transition-colors shrink-0 flex items-center gap-1"
                    >
                      {isJingleSaved ? <Check size={11} /> : <Bookmark size={11} />}
                      <span>{isJingleSaved ? 'JINGLE SAVED' : 'SAVE JINGLE'}</span>
                    </button>
                  </div>
                </div>
              )}
            </header>

            {/* HERO COVER IMAGE PLATE + ELEVATED REFRACTION SUMMARY */}
            <section className="py-8 border-t border-b border-nous-border space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
                <span>Cover</span>
                <div className="flex items-center gap-4">
                  {!isReadingMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowTitleComposer(true);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="font-mono text-[10px] text-nous-text hover:text-[#0D7A53] hover:underline tracking-wider cursor-pointer"
                    >
                      Customize title
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowCoverCovenantInspector((prev) => !prev)}
                    title="Inspect cover placement across plates"
                    className="font-mono text-[10px] text-[#0D7A53] hover:underline tracking-wider cursor-pointer"
                  >
                    {showCoverCovenantInspector ? 'Hide cover map' : 'Cover map'}
                  </button>
                </div>
              </div>

              {showCoverCovenantInspector && (
                <div className="p-5 rounded-2xl border border-[#109E6C]/40 bg-[#F4F0E8]/90 dark:bg-white/[0.03] space-y-4 animate-in fade-in duration-150">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border pb-3">
                    <div>
                      <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#0D7A53] font-bold block">
                        MOTIF 01 // THE COVER COVENANT · SOURCE-TO-OUTPUT ACCOUNTING
                      </span>
                      <h4 className="font-serif italic text-xl text-nous-text">
                        {COVER_COVENANT_MODE_META[coverCovenantReceipt.mode]?.label || 'Cover Covenant'} — {coverCovenantReceipt.facadeTitle}
                      </h4>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#141413] text-white font-mono text-[9px] uppercase tracking-widest">
                      OUTCOME: {(coverCovenantReceipt.outcome || 'registered').replace(/_/g, ' ').toUpperCase()}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {(coverCovenantReceipt.plateAllocations || []).map((alloc) => (
                      <div
                        key={alloc.plateCode}
                        className={`p-2.5 rounded-xl border font-mono text-[9px] ${
                          alloc.inheritsCoverDirection
                            ? 'bg-[#E6F7F0] border-[#109E6C] text-[#0D7A53]'
                            : 'bg-white/70 dark:bg-zinc-900 border-nous-border text-nous-subtle'
                        }`}
                      >
                        <div className="font-bold flex items-center justify-between">
                          <span>{alloc.plateCode}</span>
                          <span>{alloc.inheritsCoverDirection ? '╬ INHERITED' : '— INDEPENDENT'}</span>
                        </div>
                        <span className="block text-[8px] mt-1 opacity-80">
                          {alloc.inheritsCoverDirection
                            ? `Authorized ${alloc.appliedMode?.replace('_', ' ')}`
                            : 'No cover override'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                <div className="lg:col-span-5 space-y-2">
                  <div className="rounded-3xl overflow-hidden border border-nous-border bg-nous-surface shadow-xl">
                    <Visualizer
                      prompt={metadata.coverImagePrompt || metadata.content.pages[0]?.imagePrompt || metadata.title}
                      initialImageUrl={metadata.coverImageUrl || metadata.content.pages[0]?.originalMediaUrl}
                      defaultAspectRatio="3:4"
                      zineId={metadata.id}
                      zineTitle={metadata.title}
                      zineTone={metadata.tone}
                      treatmentPresentation={activeTreatmentPresentation}
                      treatment={metadata.content.activeTreatment}
                      accountDefaultTreatment={accountDefaultTreatment}
                      treatmentIntensity={metadata.content.treatmentIntensity}
                      treatmentExecutionMode={metadata.content.treatmentExecutionMode}
                      treatmentScope={metadata.content.treatmentScope}
                      treatmentSelectedPlates={metadata.content.treatmentSelectedPlates}
                      onProvenanceRecorded={(rec, url, imgOverride) =>
                        handleRecordAssetProvenance('cover', rec, url, imgOverride)
                      }
                    />
                  </div>
                  {!isReadingMode && (
                    <InlineStickyTray
                      anchorType="media"
                      anchorLabel={`Cover Plate // ${metadata.title}`}
                      annotations={annotations.filter(
                        (a) => a.mediaAnchorId === 'cover-media'
                      )}
                      onOpenComposer={() =>
                        openInlineComposer({
                          mediaAnchor: {
                            id: 'cover-media',
                            label: `Cover Plate // ${metadata.title}`,
                          },
                        })
                      }
                      onDeleteAnnotation={handleDeleteAnnotation}
                      className="px-1"
                    />
                  )}
                </div>

                {/* ELEVATED THE REFRACTION (ZINE SUMMARY) IMMEDIATELY ALONGSIDE HERO COVER */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="space-y-2">
                    <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.28em] text-[#0D7A53]">
                      THE REFRACTION // EDITORIAL SYNTHESIS
                    </span>
                    <div className="w-16 h-0.5 bg-nous-text" />
                  </div>

                  <p
                    className={`font-serif italic text-nous-text leading-[1.6] ${
                      fontSizeScale === 'large'
                        ? 'text-2xl md:text-4xl'
                        : 'text-xl md:text-3xl'
                    }`}
                  >
                    {normalizeEditorialSentenceCase(metadata.content.expanded_reflection)}
                  </p>

                  {!isReadingMode && (
                    <InlineStickyTray
                      anchorType="text"
                      anchorLabel="Editorial Synthesis"
                      annotations={annotations.filter(
                        (a) =>
                          a.pageIndex === undefined &&
                          (!a.mediaAnchorId || a.targetType === 'text')
                      )}
                      onOpenComposer={() =>
                        openInlineComposer({
                          targetQuote: metadata.content.expanded_reflection?.slice(0, 160),
                        })
                      }
                      onDeleteAnnotation={handleDeleteAnnotation}
                      className="pt-2"
                    />
                  )}
                </div>
              </div>
            </section>

            {/* COMPACT METADATA TOMBSTONE & ARCHETYPE ANCHOR INDEX BELOW THE REFRACTION */}
            {(() => {
              const anchorModel = buildArchetypeAnchorList({
                archetypeIdentity: metadata.content.archetype_identity,
                boundAnchorLabels: metadata.content.sessionProvenance?.boundAnchorLabels,
                boundSpecimenLabels: metadata.content.sessionProvenance?.boundSpecimenLabels,
                vibeIndex: metadata.content.analysis?.vibeIndex,
                recurringThemes: metadata.content.analysis?.recurringThemes,
                tone: metadata.tone,
              });

              return (
                <section
                  data-testid="metadata-tombstone-and-archetype"
                  className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch pt-4"
                >
                  {/* 01 · METADATA TOMBSTONE (ACCESSION LEDGER) */}
                  <article
                    data-testid="metadata-tombstone-card"
                    className="lg:col-span-6 min-w-0 overflow-hidden p-5 sm:p-7 rounded-2xl border border-nous-border bg-nous-surface/70 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-4 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-nous-border/70">
                        <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-nous-subtle">
                          Metadata Tombstone
                        </h2>
                        <button
                          type="button"
                          data-testid="tombstone-share-button"
                          onClick={handleShareZineMetadata}
                          className="px-3 py-1.5 rounded-full border border-nous-border bg-white/70 dark:bg-white/5 hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {shareFeedback === 'idle' ? <Share2 size={11} /> : <Check size={11} />}
                          <span>
                            {shareFeedback === 'shared'
                              ? 'Shared'
                              : shareFeedback === 'copied'
                              ? 'URL Copied'
                              : 'Share Public URL'}
                          </span>
                        </button>
                      </div>

                      <dl className="divide-y divide-nous-border/60 min-w-0">
                        <div className="py-3 first:pt-0 space-y-1 min-w-0">
                          <dt className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle">
                            Components
                          </dt>
                          <dd className="font-serif italic text-[15px] sm:text-base text-nous-text leading-relaxed break-words">
                            {metadata.content.tombstone?.materials ||
                              'Archival paper, silver-halide grain, editorial marginalia'}
                          </dd>
                        </div>

                        <div className="py-3 grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
                          <div className="space-y-1 min-w-0">
                            <dt className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle">
                              Temporal
                            </dt>
                            <dd className="font-serif italic text-[15px] sm:text-base text-nous-text leading-snug break-words">
                              {metadata.content.tombstone?.temporal_range || 'Contemporary Continuum'}
                            </dd>
                          </div>

                          <div className="space-y-1 min-w-0">
                            <dt className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle">
                              Origin
                            </dt>
                            <dd className="font-serif italic text-[15px] sm:text-base text-nous-text leading-snug break-words">
                              {metadata.content.tombstone?.source || 'Mimi Editorial Atelier'}
                            </dd>
                          </div>
                        </div>
                      </dl>
                    </div>

                    <div className="pt-3.5 border-t border-nous-border/70 space-y-1 min-w-0">
                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle">
                        Public URL
                      </span>
                      <span
                        data-testid="tombstone-public-url"
                        title={publicZineUrl}
                        className="block w-full min-w-0 font-mono text-[11px] leading-snug text-nous-text/85 truncate select-all"
                      >
                        {publicZineUrl}
                      </span>
                    </div>
                  </article>

                  {/* 02 · ARCHETYPE & ANCHOR INDEX */}
                  <article
                    data-testid="archetype-anchor-card"
                    className="lg:col-span-6 min-w-0 overflow-hidden p-5 sm:p-7 rounded-2xl border border-nous-border bg-nous-surface/70 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-4 min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pb-3 border-b border-nous-border/70">
                        <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-nous-subtle">
                          Archetype & Anchor Index
                        </h2>
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 whitespace-nowrap shrink-0">
                          Scry Linked
                        </span>
                      </div>

                      {/* Primary Archetype Heading (interactive when Scry is connected) */}
                      <div className="pb-4 border-b border-nous-border/60 space-y-1.5 min-w-0">
                        <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle">
                          Archetype
                        </span>
                        {onLaunchScry ? (
                          <button
                            type="button"
                            onClick={() => onLaunchScry(anchorModel.archetypeTitle)}
                            title={`Explore "${anchorModel.archetypeTitle}" in Scry`}
                            className="group w-full text-left flex items-start justify-between gap-3 cursor-pointer"
                          >
                            <span className="font-serif italic text-xl sm:text-2xl text-nous-text group-hover:text-[#0D7A53] dark:group-hover:text-emerald-400 leading-snug break-words transition-colors min-w-0">
                              {anchorModel.archetypeTitle}
                            </span>
                            <ArrowRight
                              size={15}
                              className="text-nous-subtle group-hover:text-[#109E6C] group-hover:translate-x-0.5 transition-all shrink-0 mt-1.5"
                            />
                          </button>
                        ) : (
                          <p className="font-serif italic text-xl sm:text-2xl text-nous-text leading-snug break-words">
                            {anchorModel.archetypeTitle}
                          </p>
                        )}
                      </div>

                      {/* Connected Anchors (deduplicated, cleanly wrapped, Scry interactive) */}
                      <div className="space-y-2.5 min-w-0">
                        <div className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
                          <Compass size={11} className="text-[#109E6C] shrink-0" />
                          <span>Connected Anchors · Select to Scry</span>
                        </div>
                        <div className="flex flex-wrap gap-2 min-w-0">
                          {anchorModel.anchors.map((tag) => (
                            <button
                              key={tag.toLowerCase()}
                              type="button"
                              onClick={() => onLaunchScry && onLaunchScry(tag)}
                              title={`Explore "${tag}" in Scry`}
                              className="max-w-full px-3 py-1.5 rounded-lg bg-nous-base/80 border border-nous-border/90 hover:border-[#109E6C] hover:text-[#0D7A53] dark:hover:text-emerald-400 font-serif italic text-[13px] leading-snug text-nous-text transition-colors text-left break-words cursor-pointer"
                            >
                              {tag}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </article>
                </section>
              );
            })()}
          </>
        )}

        {/* POSTER MONOGRAPH VIEW (US 3:4 FORMAT) */}
        {readerTab === 'poster' && (
          <section className="py-8 animate-in fade-in duration-200">
            <CoverCompositeMonograph
              composite={
                metadata.content.coverComposite ||
                buildCoverCompositeMonograph({
                  title: metadata.title,
                  subtitle: metadata.content.tombstone?.temporal_range,
                  issueNumeral: '01',
                  handle: metadata.userHandle || profile?.handle,
                  coverMediaUrl: metadata.coverImageUrl || metadata.content.coverMediaUrl,
                  intelligence: metadata.content.researchIntelligence,
                  tone: metadata.tone,
                })
              }
              zineTitle={metadata.title}
              zineSubtitle={metadata.subtitle}
              zineTone={metadata.tone}
              titleStyle={metadata.content.editorialTitleStyle}
              onUpdateTitle={!isReadingMode ? handleUpdateZineTitle : undefined}
              isPlayingVoiceover={isPlayingVoiceover}
              onToggleVoiceover={toggleVoiceover}
              isLoadingVoiceover={isLoadingVoiceover}
              lyriaMusicUrl={musicUrl || undefined}
              isGeneratingMusic={isGeneratingMusic}
              onGenerateLyriaScore={handleComposeSoundtrack}
              activeCoverMediaUrl={metadata.coverImageUrl || metadata.content.pages[0]?.originalMediaUrl || metadata.content.coverMediaUrl}
              onUpdateCoverMediaUrl={(newUrl) => {
                setMetadata((prev) => ({
                  ...prev,
                  coverImageUrl: newUrl,
                  content: { ...prev.content, coverMediaUrl: newUrl },
                }));
              }}
            />
          </section>
        )}

        {/* CULTURAL & CONCEPTUAL ATLAS VIEW */}
        {readerTab === 'atlas' && (
          <section className="py-8 animate-in fade-in duration-200">
            <CulturalAtlasView
              atlas={
                metadata.content.culturalAtlas ||
                generateCulturalAtlasData({
                  title: metadata.title,
                  rawInquiry: metadata.content.seedPrompt || metadata.title,
                  tone: metadata.tone,
                  intelligence: metadata.content.researchIntelligence,
                })
              }
            />
          </section>
        )}

        {/* PLATE 02: SCREENWRITE PLATE (DRAMATIC / CINEMATIC FRAMING) */}
        {(readerTab === 'continuum' || readerTab === 'screenwrite') && (
          <section className="py-16 md:py-20 border-t border-nous-border/70 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5">
                <span className="block font-mono text-[10px] uppercase tracking-[0.3em] text-[#0D7A53] font-bold">
                  PLATE 02 // SCREENWRITE · DRAMATIC TREATMENT
                </span>
                <h3 className="font-serif italic text-3xl md:text-5xl text-nous-text tracking-tight leading-none">
                  {toEditorialTitleCase(screenwritePlate.sceneHeading)}
                </h3>
                <p className="font-mono text-[10px] tracking-[0.14em] text-nous-subtle">
                  {screenwritePlate.setting}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingScreenwrite(true)}
                className="px-4 py-2 rounded-full border border-nous-border bg-white/60 dark:bg-white/5 text-[10px] font-sans uppercase tracking-[0.2em] flex items-center gap-1.5 hover:border-nous-text transition-colors shrink-0"
              >
                <Edit3 size={12} />
                <span>Edit Screenwrite</span>
              </button>
            </div>

            <div className="grid lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-nous-border bg-nous-surface shadow-sm">
                <Visualizer
                  prompt={screenwritePlate.visualPrompt || screenwritePlate.sceneHeading}
                  initialImageUrl={screenwritePlate.imageUrl}
                  defaultAspectRatio="4:3"
                  zineId={metadata.id}
                  zineTitle={metadata.title}
                  zineTone={metadata.tone}
                  treatmentPresentation={activeTreatmentPresentation}
                  treatment={metadata.content.activeTreatment}
                  accountDefaultTreatment={accountDefaultTreatment}
                  treatmentIntensity={metadata.content.treatmentIntensity}
                  treatmentExecutionMode={metadata.content.treatmentExecutionMode}
                  treatmentScope={metadata.content.treatmentScope}
                  treatmentSelectedPlates={metadata.content.treatmentSelectedPlates}
                  onProvenanceRecorded={(rec, url, imgOverride) =>
                    handleRecordAssetProvenance('screenwrite', rec, url, imgOverride)
                  }
                />
              </div>

              <div className="lg:col-span-7 p-6 sm:p-8 rounded-3xl border border-nous-border bg-[#F4F0E8]/80 dark:bg-white/[0.02] space-y-6 font-mono">
                <div className="space-y-2">
                  <span className="text-[9px] uppercase tracking-[0.24em] text-[#0D7A53] font-bold block">
                    STAGE ACTION & BLOCKING
                  </span>
                  <p className="font-serif italic text-lg sm:text-xl text-nous-text leading-relaxed">
                    {screenwritePlate.action}
                  </p>
                </div>

                {screenwritePlate.dialogue && screenwritePlate.dialogue.length > 0 && (
                  <div className="space-y-4 pt-4 border-t border-nous-border/60">
                    {screenwritePlate.dialogue.map((d, idx) => (
                      <div key={idx} className="max-w-lg mx-auto text-center space-y-1">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.26em] text-nous-text block">
                          {d.character}
                        </span>
                        {d.parenthetical && (
                          <span className="font-mono text-[9.5px] italic text-nous-subtle block">
                            ({d.parenthetical})
                          </span>
                        )}
                        <p className="font-serif italic text-base sm:text-lg text-nous-text leading-relaxed">
                          “{d.line}”
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-4 border-t border-nous-border/60 flex items-center justify-between text-[9.5px] uppercase tracking-wider text-nous-subtle">
                  <span>ATMOSPHERE: {screenwritePlate.sensoryAtmosphere}</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleSelectiveInstrumentRefresh('screenwrite')}
                      className="text-[#0D7A53] hover:underline cursor-pointer"
                    >
                      Refresh Screenwrite Only
                    </button>
                    <span>MIMI SCREENPLAY ENGINE</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ACT SPREADS (Scroll or Spread/Flip Mode) */}
        {activePresentation.readingMode === 'spread' && readerTab === 'continuum' ? (
          <section
            data-testid="analysis-spread-reader"
            className="border border-nous-border bg-[#FAF8F5] dark:bg-zinc-900/50 p-4 sm:p-6 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
                Spread / Flip Mode · Plate {Math.min(spreadPageCursor + 1, metadata.content.pages.length)} of{' '}
                {metadata.content.pages.length}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={spreadPageCursor <= 0}
                  onClick={() => setSpreadPageCursor((prev) => Math.max(0, prev - 1))}
                  className="px-3 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 font-mono text-[10px] uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                >
                  ← Prev Plate
                </button>
                <button
                  type="button"
                  disabled={spreadPageCursor >= metadata.content.pages.length - 1}
                  onClick={() =>
                    setSpreadPageCursor((prev) =>
                      Math.min(metadata.content.pages.length - 1, prev + 1)
                    )
                  }
                  className="px-3 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 font-mono text-[10px] uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                >
                  Next Plate →
                </button>
              </div>
            </div>
            {metadata.content.pages[spreadPageCursor] && (
              <ActSpread
                key={spreadPageCursor}
                page={metadata.content.pages[spreadPageCursor]}
                index={spreadPageCursor}
                zineId={metadata.id}
                zineTitle={metadata.title}
                zineTone={metadata.tone}
                fontSizeScale={fontSizeScale}
                isReadingMode={isReadingMode}
                editorialPresentation={activePresentation}
                onEdit={(idx) => setStructuredEditingIndex(idx)}
                onSavePlateToPocket={handleSavePlateToPocket}
                isPlateSaved={savedPlateIndices.has(spreadPageCursor)}
                annotations={annotations}
                treatmentPresentation={activeTreatmentPresentation}
                treatment={zineTreatmentObject}
                accountDefaultTreatment={accountDefaultTreatment}
                treatmentIntensity={metadata.content.treatmentIntensity}
                treatmentExecutionMode={metadata.content.treatmentExecutionMode}
                treatmentScope={metadata.content.treatmentScope}
                treatmentSelectedPlates={metadata.content.treatmentSelectedPlates}
                onProvenanceRecorded={(idx, rec, url, imgOverride) =>
                  handleRecordAssetProvenance(idx, rec, url, imgOverride)
                }
                onOpenComposer={openInlineComposer}
                onDeleteAnnotation={handleDeleteAnnotation}
              />
            )}
          </section>
        ) : (
          <div className="space-y-4">
            {metadata.content.pages.map((page, i) => {
              if (readerTab !== 'continuum' && readerTab !== i) return null;
              return (
                <ActSpread
                  key={i}
                  page={page}
                  index={i}
                  zineId={metadata.id}
                  zineTitle={metadata.title}
                  zineTone={metadata.tone}
                  fontSizeScale={fontSizeScale}
                  isReadingMode={isReadingMode}
                  editorialPresentation={activePresentation}
                  onEdit={(idx) => setStructuredEditingIndex(idx)}
                  onSavePlateToPocket={handleSavePlateToPocket}
                  isPlateSaved={savedPlateIndices.has(i)}
                  annotations={annotations}
                  treatmentPresentation={activeTreatmentPresentation}
                  treatment={zineTreatmentObject}
                  accountDefaultTreatment={accountDefaultTreatment}
                  treatmentIntensity={metadata.content.treatmentIntensity}
                  treatmentExecutionMode={metadata.content.treatmentExecutionMode}
                  treatmentScope={metadata.content.treatmentScope}
                  treatmentSelectedPlates={metadata.content.treatmentSelectedPlates}
                  onProvenanceRecorded={(idx, rec, url, imgOverride) =>
                    handleRecordAssetProvenance(idx, rec, url, imgOverride)
                  }
                  onOpenComposer={openInlineComposer}
                  onDeleteAnnotation={handleDeleteAnnotation}
                />
              );
            })}
          </div>
        )}

        {/* PLATE 06: SEMIOTIC TOUCHPOINTS (Object, Lexicon, Inquiry) */}
        {(readerTab === 'continuum' || readerTab === 'semiotic') && (
          <SemioticTouchpointsPlate
            plate={semioticTouchpoints}
            zineId={metadata.id}
            zineTitle={metadata.title}
            onEdit={() => setStructuredEditingIndex(0)}
            onUpdatePlate={handleUpdateSemioticPlate}
            onSaveObjectToPocket={handleSaveTouchpointObject}
            onSaveLexiconToPocket={handleSaveTouchpointLexicon}
            onExploreInScry={handleExploreInScry}
          />
        )}

        {/* PLATE: BIOSEMIOTICS & SIGN PROCESS */}
        {(readerTab === 'continuum' || readerTab === 'biosemiotics') && metadata.content.biosemioticsPlate && (
          <BiosemioticsPlateComponent
            plate={metadata.content.biosemioticsPlate}
            zineTitle={metadata.title}
            userHandle={profile?.handle || 'subject_01'}
            onSaveToPocket={async (bioPlate) => {
              await addToPocket(uid, 'zine_card', {
                zineId: metadata.id,
                zineTitle: `${metadata.title} // Biosemiotics`,
                prompt: bioPlate.concept || bioPlate.biologicalDefinition,
                imageUrl: bioPlate.imageUrl,
              });
              setRevisionNotice('Saved Biosemiotics Plate to Pocket');
            }}
          />
        )}

        {/* PLATE: OBSIDIAN MIRROR SPECIMEN */}
        {(readerTab === 'continuum' || readerTab === 'mirror') && metadata.content.mirrorSpecimenPlate && (
          <MirrorSpecimenPlateComponent
            plate={metadata.content.mirrorSpecimenPlate}
            zineTitle={metadata.title}
            userHandle={profile?.handle || 'subject_01'}
            onSaveToPocket={async (mirrorPlate) => {
              await addToPocket(uid, 'zine_card', {
                zineId: metadata.id,
                zineTitle: `${metadata.title} // Mirror Specimen`,
                prompt: mirrorPlate.motifTitle || mirrorPlate.reflectiveInterpretation,
              });
              setRevisionNotice('Saved Mirror Specimen Plate to Pocket');
            }}
          />
        )}

        {/* PLATE 07: CELESTIAL CALIBRATION */}
        {(readerTab === 'continuum' || readerTab === 'celestial') && (
          <CelestialCalibrationPlate
            plate={celestialCalibration}
            onToggleInclude={handleToggleCelestialIncluded}
            onUpdatePlate={handleUpdateCelestialPlate}
            zineTitle={metadata.title}
            zineArchetype={metadata.content.archetype_identity}
            createdAtMs={metadata.timestamp}
            isReadingMode={isReadingMode}
            defaultExpanded={false}
            savedProfileCelestial={
              hasConfiguredCelestialProfile(profile?.celestialProfile)
                ? profile!.celestialProfile
                : null
            }
          />
        )}

        {/* PLATE 08: CONCLUSION PLATE (SYNTHESIS & PROSPECTIVE OUTLOOK) */}
        {(readerTab === 'continuum' || readerTab === 'conclusion') && (
          <section className="py-16 md:py-20 border-t border-nous-border/70 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5">
                <span className="block font-mono text-[10px] uppercase tracking-[0.3em] text-[#0D7A53] font-bold">
                  PLATE 08 // CONCLUSION · EDITORIAL SYNTHESIS
                </span>
                <h3 className="font-serif italic text-3xl md:text-5xl text-nous-text tracking-tight leading-none">
                  {toEditorialTitleCase(conclusionPlate.title)}
                </h3>
              </div>
              {!isReadingMode && (
                <button
                  type="button"
                  onClick={() => handleSelectiveInstrumentRefresh('conclusion')}
                  className="px-3 py-1.5 border border-nous-border bg-white/80 dark:bg-zinc-900 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#0D7A53] hover:border-[#109E6C] cursor-pointer"
                >
                  Refresh Conclusion Only
                </button>
              )}
            </div>

            <div className="p-6 sm:p-8 rounded-3xl border border-nous-border bg-white/75 dark:bg-white/[0.03] space-y-6">
              <div className="space-y-2">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-nous-subtle font-bold block">
                  CENTRAL QUESTION REVISITED
                </span>
                <p className="font-serif italic text-xl sm:text-2xl text-nous-text leading-relaxed">
                  {conclusionPlate.centralQuestionRevisited}
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-6 pt-4 border-t border-nous-border/60">
                <div className="space-y-2.5">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold block">
                    KEY DISCOVERIES across PLATES
                  </span>
                  <ul className="space-y-2">
                    {(conclusionPlate.keyDiscoveries || []).map((disc, idx) => (
                      <li
                        key={idx}
                        className="font-serif italic text-base text-nous-text flex items-start gap-2"
                      >
                        <span className="font-mono text-xs text-[#109E6C] mt-1">0{idx + 1}</span>
                        <span>{disc}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2.5">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-amber-800 dark:text-amber-300 font-bold block">
                    UNRESOLVED DIALECTICAL TENSIONS
                  </span>
                  <ul className="space-y-2">
                    {(conclusionPlate.unresolvedTensions || []).map((ten, idx) => (
                      <li
                        key={idx}
                        className="font-serif italic text-base text-nous-subtle flex items-start gap-2"
                      >
                        <span className="font-mono text-xs text-amber-600 mt-1">•</span>
                        <span>{ten}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-nous-border/60 space-y-1.5">
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold block">
                  FINAL EDITORIAL OBSERVATION
                </span>
                <p className="font-serif italic text-lg sm:text-xl text-nous-text leading-relaxed">
                  “{normalizeEditorialSentenceCase(conclusionPlate.finalEditorialObservation)}”
                </p>
              </div>
            </div>
          </section>
        )}

        {/* DEDICATED REFERENCE LEDGER (Search Grounding Citations) */}
        {metadata.content.referenceLedger && metadata.content.referenceLedger.length > 0 && (
          <section className="py-12 md:py-16 border-t border-nous-border/70 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#0D7A53] font-semibold">
                    REFERENCE LEDGER // VERIFIED GROUNDING
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#109E6C]" />
                  <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                    GOOGLE SEARCH CITATIONS
                  </span>
                </div>
                <h3 className="font-serif italic text-3xl md:text-5xl text-nous-text tracking-tight leading-none">
                  Verified Field Evidence & Citations
                </h3>
                <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.24em] text-nous-subtle">
                  External coordinates discovered via live Google Search grounding
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {metadata.content.referenceLedger.map((ref, idx) => (
                <a
                  key={idx}
                  href={ref.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-5 rounded-2xl border border-nous-border bg-white/70 dark:bg-white/5 hover:border-nous-text transition-all group flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9px] uppercase tracking-widest text-[#0D7A53]">
                        {ref.domain || `REF_${idx + 1}`}
                      </span>
                      <ExternalLink size={12} className="text-nous-subtle group-hover:text-nous-text transition-colors" />
                    </div>
                    <h4 className="font-serif italic text-lg text-nous-text group-hover:text-[#109E6C] transition-colors line-clamp-2">
                      {ref.title}
                    </h4>
                    {ref.snippet && (
                      <p className="font-sans text-xs text-nous-subtle line-clamp-3 leading-relaxed">
                        {ref.snippet}
                      </p>
                    )}
                  </div>
                  <span className="font-mono text-[9px] text-nous-subtle truncate block pt-1 border-t border-nous-border/40">
                    {ref.uri}
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* MIMI'S PROVOCATION Card */}
        <section className="mimi-card p-8 sm:p-12 space-y-6 border border-nous-border">
          <div className="flex items-center justify-between">
            <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.28em] text-[#0D7A53]">
              MIMI’S PROVOCATION
            </span>
            <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
              CONTINUUM CATALYST
            </span>
          </div>

          <blockquote className="font-serif italic text-2xl sm:text-3xl md:text-4xl text-nous-text leading-relaxed">
            “{metadata.content.provocation ||
              'What if your compulsion to edit the experience while you are still inside it is the exact mechanism keeping you from ever being touched by it?'}”
          </blockquote>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={handleAnchorProvocation}
              disabled={anchoredProvocation}
              className="px-6 py-3 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.24em] flex items-center gap-2 transition-all shadow-sm"
            >
              {anchoredProvocation ? <Check size={13} /> : null}
              <span>
                {anchoredProvocation
                  ? 'PROVOCATION ANCHORED TO VAULT'
                  : 'ANCHOR PROVOCATION'}
              </span>
              {!anchoredProvocation && <ArrowRight size={13} />}
            </button>

            <button
              type="button"
              onClick={handleTriggerContinuum}
              className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle hover:text-nous-text underline"
            >
              Respond in Sequel Issue →
            </button>
          </div>
        </section>

        {/* STRUCTURAL CONCLUSION & BEGIN CONTINUUM */}
        <section className="py-20 border-t border-nous-border text-center space-y-14">
          <div className="space-y-6 max-w-3xl mx-auto">
            <div className="flex items-center justify-center gap-4 text-[10px] font-mono uppercase tracking-[0.3em] text-nous-subtle">
              <span className="w-12 h-px bg-nous-border" />
              <span>STRUCTURAL CONCLUSION</span>
              <span className="w-12 h-px bg-nous-border" />
            </div>

            <p className="font-serif italic text-2xl md:text-4xl text-nous-text leading-relaxed">
              {normalizeEditorialSentenceCase(
                metadata.content.structuralConclusion ||
                  'We are caught inside the metagroupthink, where the individual dissolves into the trope. When the rehearsal never ends, composure becomes the final script revision.'
              )}
            </p>
          </div>

          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={handleTriggerContinuum}
              className="group flex flex-col items-center gap-3 focus:outline-none"
            >
              <div className="w-14 h-14 rounded-full border border-nous-border bg-white/80 dark:bg-white/5 flex items-center justify-center text-nous-text group-hover:border-[#109E6C] group-hover:scale-105 transition-all shadow-md">
                <RefreshCw
                  size={18}
                  className="group-hover:rotate-180 transition-transform duration-500"
                />
              </div>
              <div className="space-y-0.5">
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.28em] text-nous-text">
                  BEGIN CONTINUUM
                </span>
                <span className="block font-mono text-[8px] uppercase tracking-[0.22em] text-nous-subtle">
                  (SEQUEL ISSUE)
                </span>
              </div>
            </button>
          </div>

          <div className="relative pt-16 pb-12 max-w-2xl mx-auto">
            <div className="flex items-center justify-center gap-3 text-[9px] font-mono uppercase tracking-[0.28em] text-nous-subtle mb-6">
              <Sparkles size={11} />
              <span>SEED_TRACE // DEBRIS ANCHOR</span>
            </div>

            <p className="font-serif italic text-lg md:text-xl text-nous-subtle/85 leading-relaxed relative z-10">
              “{metadata.content.seedPrompt || metadata.content.oracular_mirror}”
            </p>

            <div className="pt-10 select-none pointer-events-none flex flex-col items-center justify-center opacity-30">
              <MimiWordmark height={68} title="Mimi::you" className="text-nous-text mx-auto" />
              <span className="sr-only">Mimi.</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.45em] text-nous-text mt-3">
                END OF MANIFEST
              </span>
            </div>
          </div>
        </section>

        {/* Editorial Apparatus: Material Index (Wardrobe & Edit Attribution) */}
        {Array.isArray(metadata.content.materialIndex) &&
          metadata.content.materialIndex.length > 0 && (
            <MaterialIndexPanel
              entries={metadata.content.materialIndex}
              mode="creator"
            />
          )}

        {/* Editorial Apparatus: Editorial Thesis, 7-Criterion Validation Pass & Concordance Manifest */}
        {(metadata.content.editorialThesis ||
          metadata.content.editorialValidation ||
          (Array.isArray(metadata.content.concordanceManifest) &&
            metadata.content.concordanceManifest.length > 0)) && (
          <section
            data-testid="concordance-editorial-apparatus"
            className="pt-8 border-t border-nous-border/60 space-y-6"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] font-semibold block">
                  Concordance &amp; Editorial Intelligence Apparatus
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Thesis Alignment, Relevance Audit &amp; Bound Chamber Lineage
                </h3>
              </div>
              {metadata.content.editorialValidation && (
                <span className="font-mono text-[10px] tabular-nums text-nous-subtle">
                  Validation Score: {metadata.content.editorialValidation.overallScore}/100 ·{' '}
                  <span
                    className={
                      metadata.content.editorialValidation.passed
                        ? 'text-[#0D7A53] font-semibold'
                        : 'text-amber-700 dark:text-amber-400 font-semibold'
                    }
                  >
                    {metadata.content.editorialValidation.passed ? 'VERIFIED' : 'REVIEW RECOMMENDED'}
                  </span>
                </span>
              )}
            </div>

            {metadata.content.editorialThesis && (
              <div className="p-5 rounded-2xl border border-nous-border bg-nous-surface/60 space-y-2">
                <div className="font-mono text-[10px] text-nous-subtle">
                  Domain:{' '}
                  <span className="text-nous-text font-semibold">
                    {metadata.content.editorialThesis.primaryDomain.replace(/_/g, ' ')}
                  </span>
                  {' · '}
                  {metadata.content.editorialThesis.inquiryDomains.join(' · ')}
                </div>
                <p className="font-serif italic text-base text-nous-text">
                  {metadata.content.editorialThesis.conceptualTension}
                </p>
                <p className="text-xs text-nous-subtle leading-relaxed">
                  {metadata.content.editorialThesis.narrativeDirection}
                </p>
              </div>
            )}

            {metadata.content.editorialValidation && (
              <div className="space-y-3">
                {metadata.content.editorialValidation.detectedDomainLeakage.length > 0 && (
                  <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-nous-text">
                    <span className="font-mono text-[10px] uppercase tracking-wider font-semibold text-amber-800 dark:text-amber-300 block mb-1">
                      Foreign Domain Leakage Detected
                    </span>
                    <p>
                      Flagged terms: {metadata.content.editorialValidation.detectedDomainLeakage.join(', ')}.
                      {metadata.content.editorialValidation.recommendedRegenerations.length > 0
                        ? ` Recommended regeneration: ${metadata.content.editorialValidation.recommendedRegenerations.map((r) => r.instrument).join(', ')}.`
                        : ''}
                    </p>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {metadata.content.editorialValidation.criteria.map((c) => (
                    <div
                      key={c.id}
                      className="p-3.5 rounded-xl border border-nous-border bg-nous-surface/40 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
                        <span className="text-nous-text font-semibold truncate">{c.label}</span>
                        <span className={c.status === 'pass' ? 'text-[#0D7A53]' : 'text-amber-700 dark:text-amber-400'}>
                          {c.score}
                        </span>
                      </div>
                      <p className="text-[11px] text-nous-subtle leading-snug">{c.finding}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(metadata.content.concordanceManifest) &&
              metadata.content.concordanceManifest.length > 0 && (
                <div className="space-y-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                    Universal Concordance Manifest ({metadata.content.concordanceManifest.length})
                  </span>
                  <div className="divide-y divide-nous-border border border-nous-border rounded-2xl bg-nous-surface/40 px-4">
                    {metadata.content.concordanceManifest.map((entry) => (
                      <div
                        key={entry.referenceId}
                        className="py-3 flex flex-wrap items-baseline justify-between gap-2"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-mono text-[10px] tabular-nums text-nous-subtle">
                            <span className="text-[#0D7A53] font-semibold">
                              {entry.concordanceCode}
                            </span>
                            {' · '}
                            <span>{entry.chamberLabel}</span>
                            {' · '}
                            <span>v{entry.sourceVersion}</span>
                            {' · '}
                            <span>{entry.intent}</span>
                            {' · '}
                            <span>{entry.fidelity}</span>
                          </div>
                          <p className="font-serif italic text-base text-nous-text">
                            {entry.title}
                          </p>
                          <p className="text-xs text-nous-subtle">{entry.snapshotSummary}</p>
                        </div>
                        <span className="font-mono text-[9.5px] text-nous-subtle shrink-0">
                          {entry.attributionState === 'represented_in_output'
                            ? 'Represented in output'
                            : 'Included in model request'}
                          {' · '}
                          {entry.publicationPermission ? 'Public OK' : 'Private'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </section>
        )}

        {/* MINIMALIST COLOPHON / HOW THIS WAS COMPOSED DRAWER */}
        <section className="pt-8 border-t border-nous-border/60">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <MimiWordmark height={18} title={null} className="text-nous-text opacity-85" />
              <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-nous-subtle">
                COLOPHON // ARCHIVAL PROVENANCE & LINEAGE
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowColophonDrawer((prev) => !prev)}
              className="px-3.5 py-1.5 rounded-full border border-nous-border bg-white/60 dark:bg-white/5 font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-text hover:border-[#109E6C] transition-colors"
            >
              {showColophonDrawer ? 'HIDE COLOPHON' : 'HOW THIS WAS COMPOSED →'}
            </button>
          </div>

          {showColophonDrawer && (() => {
            const prov = metadata.content.sessionProvenance;
            const cfg = metadata.content.studioConfig?.studio;
            const activeLenses = prov?.activeLenses || cfg?.intelligence?.lenses || [];
            const groundingEnabled =
              prov?.groundingEnabled ?? cfg?.grounding?.enabled ?? false;
            const groundingSources =
              prov?.groundingSources || cfg?.grounding?.sources || ['library'];
            const researchDepth =
              prov?.researchDepth || cfg?.grounding?.researchDepth || 'quick';
            const effortMode =
              prov?.effortMode || cfg?.mode || (metadata.isDeepThinking ? 'deep' : 'normal');
            const outputType =
              prov?.outputType || cfg?.generation?.outputType || 'zine';
            const privacy =
              prov?.privacy || cfg?.governance?.privacy || 'private';

            return (
              <div
                data-testid="colophon-session-provenance"
                className="mt-4 p-6 rounded-2xl border border-nous-border bg-[#F4F0E8]/70 dark:bg-white/[0.02] grid sm:grid-cols-3 gap-6 font-mono text-xs animate-in fade-in duration-150"
              >
                <div className="space-y-1.5">
                  <span className="text-[9px] uppercase tracking-widest text-[#0D7A53] font-bold block">
                    STUDIO SESSION PROVENANCE
                  </span>
                  <p data-testid="pocket-used-context">
                    Used Pocket image context: {metadata.content.usedContextReceipt
                      ? `${metadata.content.usedContextReceipt.actuallyDispatchedSourceIds.length} dispatched · ${metadata.content.usedContextReceipt.model}`
                      : 'No dispatch receipt recorded'}
                  </p>
                  <p className="text-nous-text">
                    Effort: {String(effortMode).toUpperCase()} · Output: {String(outputType).toUpperCase()}
                  </p>
                  <p className="text-nous-text">
                    Grounding:{' '}
                    {groundingEnabled
                      ? `ON (${groundingSources.join('+')} · ${researchDepth})`
                      : 'OFF (Decoupled from effort)'}
                  </p>
                  <p className="text-nous-subtle text-[10px]">
                    Lenses:{' '}
                    {activeLenses.length > 0
                      ? activeLenses
                          .map(
                            (l) =>
                              `${l.id} ${Math.round(l.weight * 100)}%${
                                l.mode ? ` (${l.mode})` : ''
                              }`
                          )
                          .join(' · ')
                      : 'editorial default'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[9px] uppercase tracking-widest text-[#0D7A53] font-bold block">
                    BOUND MEMORY & INTELLIGENCE
                  </span>
                  <p className="text-nous-text">
                    Anchors: {prov?.boundAnchorLabels?.length || 0} · Specimens:{' '}
                    {prov?.boundSpecimenLabels?.length || 0} · Continuum:{' '}
                    {prov?.linkedContinuumTitles?.length || 0}
                  </p>
                  <p className="text-nous-text">
                    DNA: {prov?.tailorDnaApplied ? 'Active' : 'Bypassed'} · Idiolect:{' '}
                    {prov?.linguisticSignatureApplied ? 'Active' : 'Off'}
                  </p>
                  <p className="text-nous-subtle text-[10px]">
                    {prov?.protocolPresetName
                      ? `Protocol Preset: ${prov.protocolPresetName}`
                      : `Touchpoint Key: ${semioticTouchpoints.inquiry.noveltyKey || 'ver_01'}`}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[9px] uppercase tracking-widest text-[#0D7A53] font-bold block">
                    GOVERNANCE & EDITION INTEGRITY
                  </span>
                  <p className="text-nous-text">
                    Privacy: {String(privacy).toUpperCase()} · Rev {metadata.revisionNumber || 1}
                  </p>
                  <p className="text-nous-subtle text-[10px]">
                    Issue ID: {metadata.id} · Mode: {metadata.content.generationMode || 'editorial'}
                  </p>
                  {((prov?.addressTags?.length || 0) > 0 || (prov?.topicTags?.length || 0) > 0) && (
                    <p className="text-nous-subtle text-[10px]">
                      Addressing/Motifs: {[...(prov?.addressTags || []), ...(prov?.topicTags || [])].join(' ')}
                    </p>
                  )}
                  {(metadata.content.assetProvenance?.length || 0) > 0 && (
                    <p className="text-[#0D7A53] text-[10px]">
                      Nano Banana Derivatives: {metadata.content.assetProvenance?.length} recorded
                    </p>
                  )}
                </div>
              </div>
            );
          })()}
        </section>

        {/* Reader's Margin & Context Annotations */}
        <section className="pt-8 border-t border-nous-border/70">
          <AnnotationMargin
            zineId={metadata.id}
            authorHandle={profile?.handle || 'subject_01'}
          />
        </section>

        {/* Echo Chamber */}
        <EchoChamber zineId={metadata.id} />
      </div>

      {/* Circulate Modal (Audience Permissions: Private, Clique, Maison, Proscenium) */}
      <CirculateModal
        isOpen={showCirculateModal}
        onClose={() => setShowCirculateModal(false)}
        zine={metadata}
        authorHandle={profile?.handle || 'subject_01'}
        onSuccess={(snapshot) => {
          setRevisionNotice(`Circulated to ${snapshot.audience.toUpperCase()}`);
        }}
      />

      {/* Export Chamber & Press Proof Lightbox Modal */}
      <ExportChamber
        zine={{
          ...metadata,
          content: {
            ...metadata.content,
            semioticTouchpoints,
            celestialCalibration,
            screenwritePlate,
            conclusionPlate,
          },
        }}
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
      />

      {/* Inline Sticky Note Composer Modal */}
      <InlineStickyNoteComposer
        isOpen={isInlineComposerOpen}
        onClose={() => {
          setIsInlineComposerOpen(false);
          setComposerQuote('');
          setComposerMediaAnchor(undefined);
          setComposerPageIndex(undefined);
        }}
        zineId={metadata.id}
        authorHandle={profile?.handle || 'subject_01'}
        pageIndex={composerPageIndex}
        initialQuote={composerQuote}
        initialMediaAnchor={composerMediaAnchor}
        onCreated={() => {
          setAnnotations(getAnnotationsForZine(metadata.id));
        }}
      />
      </fieldset>
    </div>
  );
};

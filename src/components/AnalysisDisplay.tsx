import React, { useEffect, useMemo, useState, useRef } from 'react';
import { loadAccountTypography } from '../services/accountTypography';
import { useRecordDraft } from '../hooks/useRecordDraft';
import { saveCompleteIssue, saveCompleteCheckpoint, fetchCompleteRevisions, saveCompleteIdiolect } from '../services/workspaceRecords';
import { appendStandoutLineToSignature } from '../utils/idiolectPromptCompiler';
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
  PlatePromptVersion,
  PlateReference,
  AttractionCuriositySynthesis,
  MarketResearchBriefPlate,
  StudioPlateBinding,
} from '../types';
import { BiosemioticsPlateComponent } from './BiosemioticsPlateComponent';
import { MirrorSpecimenPlateComponent } from './MirrorSpecimenPlateComponent';
import { MarketResearchPlateComponent } from './MarketResearchPlateComponent';
import {
  formatCompositionalIntentShortSummary,
  isCompositionalIntentAdaptiveEmpty,
} from '../utils/compositionalIntentCompiler';
import { useUser } from '../contexts/UserContext';
import {
  generateSpeechAudioUrl,
  generateAmbientMusic,
  generateZineImage,
  generateAndTreatZineImage,
  translateVisualAssetWithProvider,
  editImageWithTreatmentSpec,
  requestMarketResearchBrief,
} from '../services/geminiService';
import {
  assignDirectionToZinePage,
  isResolvableConditioningImageUrl,
} from '../utils/studioInheritance';
import { EditionPlateProofingPanel } from './EditionPlateProofingPanel';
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
  getLocalValidatedInquiries,
  getLocalLinguisticSignature,
} from '../services/localArchive';
import { projectPublicAperture } from '../utils/publicAperture';
import {
  compileEditionContextColophon,
  extractAuthorCuratedReferences,
  setZineReferenceDisclosure,
} from '../utils/intellectualLineage';
import { getAuthorizedOperationRecords } from '../utils/editorialCheckpoint';
import {
  downloadAudioAsset,
  extractAudioFileFromDataTransfer,
  ingestDroppedAudioFile,
  persistAudioDataUrlDurably,
  resolvePlayableAudioUrl,
  resolveShareableAudioUrl,
} from '../utils/audioAssetIntake';
import {
  resolveEditionSonicColophon,
  saveEditionSonicPreference,
} from '../services/sonicSignatureService';
import { ContextColophonCard } from './ContextColophonCard';
import { ShareZineModal } from './ShareZineModal';
import { ZineCommentSection } from './ZineCommentSection';
import { ZineFeaturedLinksSection } from './ZineFeaturedLinksSection';
import { ZineLinkedEditCardsSection } from './ZineLinkedEditCardsSection';
import {
  mergeLinkedEditCardsIntoZine,
  removeLinkedEditCardFromZine,
} from '../utils/editZineBridge';
import type { ZineLinkedEditCard } from '../types';
import { resolveZineFeaturedLinks } from '../utils/zineFeaturedLinks';
import { isZineEligibleForComments } from '../utils/zineComments';
import { saveCheckpointWithControlledOverflow } from '../services/controlledOverflow';
import { sanitizeZineProvenanceAndCitations } from '../utils/zineResearchIntelligence';
import { buildArchetypeAnchorList } from '../utils/tombstoneAnchors';
import { compileImagePlateReferenceDirectives } from '../utils/specimenCabinetSync';
import { buildStarTagCatalog, StarTagCatalogItem } from '../utils/starTagLedger';
import {
  getLocalAnchors,
  getLocalDolls,
  getLocalSpecimens,
  getLocalWardrobeItems,
} from '../services/localArchive';
import { EditionReferenceColophonStrip } from './InlineStarTagText';
import { SpecimenReferenceInspectorModal } from './SpecimenReferenceInspectorModal';
import {
  type DollPassportPlateTarget,
  UseDollPassportModal,
  UseDollPassportTag,
  isOmniLoopZine,
  loadPrivatePassportCastOverrides,
  removePrivatePassportCastOverride,
  savePrivatePassportCastOverride,
} from './UseDollPassportModal';
import {
  applyAllPassportOverridesToZine,
  saveDollPassportPlateToPersonalIssue,
  stageOpenIssueInStudio,
} from '../utils/dollPassportIssueSave';
import type { InlineReferenceVisibility, ZineReferenceSnapshot } from '../types';
import {
  AlertCircle,
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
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
  ArrowDown,
  BookAudio,
  Code2,
  Film,
  Stamp,
  Upload,
  Eye,
  EyeOff,
  Quote,
  Globe,
  Plus,
} from 'lucide-react';
import {
  countRestylableStandInPlates,
  restyleZineStandInPlatesWithFoundry,
} from '../utils/foundryPlateEngine';
import {
  getLocalFoundryMotifs,
  resolveActiveFoundryPresetSync,
} from '../services/foundryStore';
import {
  ZineReadAloudPlayer,
  type ReadAloudControllerHandle,
  type ReadAloudControllerState,
} from './ZineReadAloudPlayer';
import { UnifiedReaderActionPill } from './UnifiedReaderActionPill';
import { SavedReadAloudClipsList } from './SavedReadAloudClipsList';
import { ProAtelierBadge, useProAtelierAccess } from './ProAtelierCue';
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
import { ZineOutputsSheet } from './ZineOutputsSheet';
import { ZineBundleExportModal } from './ZineBundleExportModal';
import { PrintableQrCodeModal } from './PrintableQrCodeModal';
import { ArchivistOracleModal } from './ArchivistOracleModal';
import { ZineTrailerModal } from './ZineTrailerModal';
import { QuickActionToolbar } from './QuickActionToolbar';
import { synthesisToContinuumDispatch } from '../utils/archivistOracleContext';
import {
  AnimatedSpreadStage,
  ScrollRevealPlate,
  SpreadTransitionStyle,
  TactileEditorialButton,
} from './EditorialPlateMotion';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';
import { FolderArchive, QrCode } from 'lucide-react';
import { circulateZineDraft } from '../services/publication';
import {
  computeEditionLiveSignature,
  getLiveEditionSyncState,
} from '../utils/liveEditionSync';

import { AsterismIcon } from './AsterismIcon';
import { EmbedDistributionModal } from './EmbedDistributionModal';
import { CalibratedDecisionCard } from './CalibratedDecisionCard';
import {
  runCalibratedDecisions,
  type CalibratedDecisionResult,
} from '../services/geminiService';
import { isFoundationalPublicEdition } from '../utils/embedDistribution';
import { ShareSheet } from './ShareSheet';
import { SemioticTouchpointsPlate } from './SemioticTouchpointsPlate';
import { CelestialCalibrationPlate } from './CelestialCalibrationPlate';
import { EditorialCalibrationPlate } from './EditorialCalibrationPlate';
import { TasteReadingCard } from './TasteReadingCard';
import {
  buildTasteReadingSnapshot,
  isPublishableTasteReadingPlate,
} from '../utils/tasteReading';
import {
  compileEditorialCalibration,
  mapEditorialRecordToIssueCssVars,
  type EditorialCalibrationRecord,
} from '../utils/aestheticCorrespondenceEngine';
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
import { InlineFootnoteProse } from './InlineFootnoteProse';
import { FortuneFishSeal, OracleSelfWritingText } from './OracleReveal';
import { buildEditionFootnotes, EditorialFootnote } from '../utils/editorialFootnotes';
import {
  saveHighlightToScry,
  saveLinkedDefinitionToScry,
} from '../utils/scryTrackedVectors';
import { LivingMotionCover, isMotionVideoUrl } from './LivingMotionCover';
import { QuoteCardModal } from './QuoteCardModal';
import { CirculateModal } from './CirculateModal';
import {
  getAnnotationsForZine,
  loadStickyNotesForZine,
  removeStickyNote,
} from '../services/publication';
import { EditorialPresentationControl } from './EditorialPresentationControl';
import {
  EditorialPresentation,
  ZineFontPairingId,
  ZineFontStyle,
  ZineTitlePresetId,
  ZineTitleTextAlign,
  ZineTitleTextTransform,
  ZineTitleTracking,
  applyFontPairing,
  applyTitleTypographyPreset,
  detectActiveTitleTypographyPreset,
  editorialTypographyToFontStyle,
  fontStyleToEditorialTypography,
  loadTailorPresentationDefault,
  normalizeEditorialPresentation,
  resolveEditorialPresentationTokens,
  saveTailorPresentationDefault,
} from '../utils/editorialPresentation';
import { ZineFontStyleSelector } from './ZineFontStyleSelector';
import { ZineFontPairingSelector } from './ZineFontPairingSelector';
import {
  CustomEditorialPreset,
  applyCustomEditorialPreset,
} from '../utils/customEditorialPresets';
import { ZineTitleWeightSlider } from './ZineTitleWeightSlider';
import { ZineTitleLineHeightSlider } from './ZineTitleLineHeightSlider';
import { ZineTitleTransformToggle } from './ZineTitleTransformToggle';
import { ZineTitleTrackingSelector } from './ZineTitleTrackingSelector';
import { ZineTitleAlignToggle } from './ZineTitleAlignToggle';
import { ZineTitlePresetButtons } from './ZineTitlePresetButtons';
import { ZineTitleColorPicker } from './ZineTitleColorPicker';
import { ZineTitleShadowControl } from './ZineTitleShadowControl';
import { ZineTitleBarLayoutSwitcher } from './ZineTitleBarLayoutSwitcher';
import { ZineExecutiveSummaryDrawer } from './ZineExecutiveSummaryDrawer';
import { BridgedVersionBadge } from './BridgedVersionBadge';
import { createForkedZineDraft, resolveZineContinuumBridge } from '../utils/continuumBridge';
import {
  ZineTitleBarLayoutMode,
  loadZineTitleBarLayout,
  saveZineTitleBarLayout,
} from '../utils/zineTitleBarLayout';
import { ZineTitleBarInput } from './ZineTitleBarInput';
import { validateZineTitle } from '../utils/zineTitleValidation';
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
  extractRawDebrisAndDirectives,
  resolveZineEntitlements,
  resolveZineSourceUploads,
  sanitizeEditorialCopy,
  shouldRenderCelestialModule,
} from '../utils/zineReaderHelpers';
import {
  collectZineBatchImageTargets,
  runWithConcurrency,
} from '../utils/zineBatchImages';
import { resolveEditionProvocation } from '../utils/zineCompositionDirectives';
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
  totalPlates: number;
  zineId: string;
  zineTitle: string;
  zineTone: ToneTag;
  onEdit: (idx: number) => void;
  onSavePlateToPocket?: (page: ZinePage, index: number) => void;
  isPlateSaved?: boolean;
  onSaveTextPlate?: (page: ZinePage, index: number) => void;
  isTextPlateSaved?: boolean;
  isBatchGenerating?: boolean;
  canUpscale4K?: boolean;
  fontSizeScale: 'normal' | 'large';
  isReadingMode: boolean;
  editorialPresentation?: EditorialPresentation;
  activeCustomFont?: string;
  annotations: ZineAnnotation[];
  treatmentPresentation?: VisualTreatmentPresentation | null;
  treatment?: TreatmentRecipe | null;
  accountDefaultTreatment?: TreatmentRecipe | null;
  treatmentIntensity?: number;
  treatmentExecutionMode?: TreatmentExecutionMode;
  treatmentScope?: TreatmentStudioScope;
  treatmentSelectedPlates?: number[];
  onImageChange?: (targetIndex: number, newImageUrl: string) => void;
  onPromptChange?: (targetIndex: number, nextPrompt: string) => void;
  onSavePlateTailor?: (
    targetIndex: number,
    updates: {
      prompt: string;
      headline?: string;
      subhead?: string;
      bodyCopy?: string;
      references?: PlateReference[];
      treatmentOverride?: TreatmentRecipe | null;
      promptHistory: PlatePromptVersion[];
    }
  ) => void;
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
  footnotes?: EditorialFootnote[];
  onSaveFootnoteToPocket?: (footnote: EditorialFootnote) => Promise<void> | void;
  onSaveFootnoteToScry?: (footnote: EditorialFootnote) => Promise<void> | void;
  onJumpToPlate?: (target: NonNullable<EditorialFootnote['jumpTarget']>) => void;
  referenceManifest?: ZineReferenceSnapshot[];
  fallbackStarCatalog?: StarTagCatalogItem[];
  isAuthorView?: boolean;
  onInspectReference?: (snapshot: ZineReferenceSnapshot) => void;
  isOmniLoop?: boolean;
  dollPassportOverrides?: Record<string, string>;
  onUseDollPassport?: (target: DollPassportPlateTarget) => void;
  editionSlug?: string;
}> = ({
  page,
  index,
  totalPlates,
  zineId,
  zineTitle,
  zineTone,
  onEdit,
  onSavePlateToPocket,
  isPlateSaved,
  onSaveTextPlate,
  isTextPlateSaved,
  isBatchGenerating = false,
  canUpscale4K = true,
  fontSizeScale,
  isReadingMode,
  editorialPresentation,
  activeCustomFont,
  annotations,
  treatmentPresentation,
  treatment,
  accountDefaultTreatment,
  treatmentIntensity,
  treatmentExecutionMode,
  treatmentScope,
  treatmentSelectedPlates,
  onImageChange,
  onPromptChange,
  onSavePlateTailor,
  onProvenanceRecorded,
  onOpenComposer,
  onDeleteAnnotation,
  footnotes = [],
  onSaveFootnoteToPocket,
  onSaveFootnoteToScry,
  onJumpToPlate,
  referenceManifest,
  fallbackStarCatalog,
  isAuthorView = false,
  onInspectReference,
  isOmniLoop = false,
  dollPassportOverrides,
  onUseDollPassport,
  editionSlug,
}) => {
  const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  const actRoman = romanNumerals[index] || String(index + 1);
  const tokens = resolveEditorialPresentationTokens(editorialPresentation);
  const plateGrid = tokens.getPlateGridSpans(index);
  const mediaColClass = plateGrid.mediaColClass;
  const proseColClass = plateGrid.proseColClass;
  const headingFontStyle = activeCustomFont
    ? {
        fontSize: tokens.optical.plateHeadlineStyle.fontSize,
        lineHeight: tokens.optical.plateHeadlineStyle.lineHeight,
        letterSpacing: tokens.optical.plateHeadlineStyle.letterSpacing,
      }
    : tokens.optical.plateHeadlineStyle;
  const bodyScaleBoost = fontSizeScale === 'large' ? 1.14 : 1;
  const bodyFontStyle = {
    ...(activeCustomFont ? {} : { fontFamily: tokens.optical.bodyStyle.fontFamily }),
    fontSize:
      bodyScaleBoost === 1
        ? tokens.optical.bodyStyle.fontSize
        : `${(tokens.optical.bodyRem * bodyScaleBoost).toFixed(3)}rem`,
    lineHeight: tokens.optical.bodyStyle.lineHeight,
    letterSpacing: tokens.optical.bodyStyle.letterSpacing,
    maxWidth: tokens.optical.bodyStyle.maxWidth,
  };

  const cleanHeadline = sanitizeEditorialCopy(page.headline);
  const cleanSubhead = sanitizeEditorialCopy(page.subhead);
  const cleanBodyCopy = sanitizeEditorialCopy(page.bodyCopy);
  const plateCaptionFooter = `Plate ${index + 1} of ${totalPlates} · ${String(zineTone || 'Editorial')}`;

  return (
    <section
      data-testid={`editorial-plate-spread-${index + 1}`}
      data-editorial-preset={tokens.presentation.preset}
      data-optical-scale={tokens.optical.scalePct}
      data-margin-preset={tokens.margins.preset}
      data-plate-variant={plateGrid.variant}
      data-media-span={plateGrid.mediaSpan}
      style={tokens.margins.platePaddingStyle}
      className="border-t border-nous-border/60 space-y-8 break-inside-avoid transition-[padding] duration-300"
    >
      <div className="grid md:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Framed Editorial Visual Plate */}
        <div className={`${mediaColClass} space-y-3`}>
          {(() => {
            const platePassportKey = `${editionSlug || zineId || 'omni'}-plate-${index}`;
            const plateOverrideUrl = isOmniLoop
              ? dollPassportOverrides?.[platePassportKey]
              : undefined;
            const canCastPassport = Boolean(isOmniLoop && page.originalMediaUrl && onUseDollPassport);
            return (
              <div className="relative w-full overflow-hidden rounded-[15px] border border-nous-border bg-white dark:bg-zinc-900 shadow-xs">
                {plateOverrideUrl ? (
                  <div className="relative w-full bg-neutral-950">
                    <img
                      src={plateOverrideUrl}
                      alt={`${cleanHeadline || `Plate ${index + 1}`} — Doll Passport Collectible`}
                      className="w-full h-auto object-cover object-top block"
                    />
                  </div>
                ) : (
                  <Visualizer
                    prompt={page.imagePrompt}
                    initialImageUrl={page.originalMediaUrl}
                    defaultAspectRatio={plateGrid.mediaAspectRatio}
                    zineId={zineId}
                    zineTitle={zineTitle}
                    zineTone={zineTone}
                    plateNumber={page.pageNumber || index + 1}
                    plateHeadline={cleanHeadline}
                    plateLayout={page.layoutType}
                    saveAsType="saved_plate"
                    readerModeCollapsed={true}
                    canUpscale4K={canUpscale4K}
                    onSavePlate={onSavePlateToPocket ? () => onSavePlateToPocket(page, index) : undefined}
                    isPlateSaved={isPlateSaved}
                    isBatchGenerating={isBatchGenerating}
                    onEditPlateText={() => onEdit(index)}
                    onOpenPlateStudio={() => onEdit(index)}
                    plateCaptionFooter={plateCaptionFooter}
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
                    onOpenPlateTranslation={() => onEdit(index)}
                    plateKey={`plate_${page.pageNumber || index + 1}`}
                    plateWriteUp={{
                      headline: page.headline || '',
                      subhead: page.subhead || '',
                      bodyCopy: page.bodyCopy || '',
                      bodyCopyLabel: 'Plate Write-Up',
                    }}
                    promptHistory={page.promptHistory}
                    onSavePlateTailor={(updates) => onSavePlateTailor?.(index, updates)}
                    onPromptChange={(nextPrompt) => onPromptChange?.(index, nextPrompt)}
                    onImageChange={(url) => onImageChange?.(index, url)}
                    onProvenanceRecorded={(rec, url, imgOverride) =>
                      onProvenanceRecorded?.(index, rec, url, imgOverride)
                    }
                  />
                )}
                {canCastPassport && (
                  <UseDollPassportTag
                    hasOverride={Boolean(plateOverrideUrl)}
                    className="no-print absolute bottom-3 left-3 z-20"
                    onClick={() =>
                      onUseDollPassport?.({
                        plateKey: platePassportKey,
                        plateKind: 'plate',
                        plateIndex: index,
                        plateCode: `PLATE ${String(page.pageNumber || index + 1).padStart(2, '0')}`,
                        headline: cleanHeadline || `Plate ${index + 1}`,
                        subhead: cleanSubhead || undefined,
                        imagePrompt: page.imagePrompt,
                        baseImageUrl: page.originalMediaUrl!,
                        aspectRatio: plateGrid.mediaAspectRatio || '3:4',
                        editionSlug: editionSlug || zineId,
                        editionTitle: zineTitle,
                      })
                    }
                  />
                )}
              </div>
            );
          })()}

          {/* Inline Media Sticky Tray (only shown if annotations exist or studio non-reading mode) */}
          {!isReadingMode && annotations.some((a) => a.mediaAnchorId === `act-${index}-media`) && (
            <div className="no-print pt-1 px-1">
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

        {/* Clean Literary Prose Spread (zero hardware ledgers or confidence noise) */}
        <div className={`${proseColClass} space-y-6 flex flex-col ${plateGrid.proseAlignClass}`}>
          <div className={`border-b border-nous-border/60 pb-5 space-y-2.5 w-full ${plateGrid.proseAlignClass}`}>
            <div
              className={`flex flex-wrap items-center justify-between gap-2.5 w-full ${
                plateGrid.proseAlignClass.includes('center') ? 'justify-center' : ''
              }`}
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  style={tokens.optical.kickerStyle}
                  className="font-mono uppercase text-[#8B1E24] dark:text-red-400 font-semibold tabular-nums"
                >
                  Plate 0{index + 1} · Act {actRoman}
                </span>
                {page.carouselRole && (
                  <span
                    style={tokens.optical.kickerStyle}
                    className="font-mono uppercase text-nous-subtle"
                  >
                    · {page.carouselRole.replace(/^\d+_/, '').replace(/_/g, ' ')}
                  </span>
                )}
              </div>
              <div className="no-print flex items-center gap-1.5 flex-wrap justify-end">
                <QuickActionToolbar
                  itemId={`plate-${zineId || editionSlug || 'edition'}-${index + 1}`}
                  title={cleanHeadline || `Plate ${index + 1}`}
                  shareUrl={
                    typeof window !== 'undefined'
                      ? `${window.location.origin}${editionSlug ? `/z/${editionSlug}` : `/?zine=${encodeURIComponent(zineId || '')}`}#plate-${index + 1}`
                      : `https://mimi.you${editionSlug ? `/z/${editionSlug}` : ''}#plate-${index + 1}`
                  }
                  shareText={cleanSubhead || cleanBodyCopy.slice(0, 140)}
                  imageUrl={page.originalMediaUrl || undefined}
                  tags={['plate', String(zineTone || 'editorial').toLowerCase()]}
                  bookmarked={onSaveTextPlate ? isTextPlateSaved : undefined}
                  onToggleBookmark={
                    onSaveTextPlate ? () => onSaveTextPlate(page, index) : undefined
                  }
                  bookmarkLabel="Save"
                  bookmarkedLabel="Saved"
                  compact
                  showCopyLink={false}
                  data-testid={`plate-quick-actions-${index + 1}`}
                />
              </div>
            </div>
            {cleanHeadline && (
              <h3
                style={headingFontStyle}
                className={`${tokens.fonts.headingClass} text-nous-text`}
              >
                {toEditorialTitleCase(cleanHeadline)}
              </h3>
            )}
            {cleanSubhead && (
              <p
                style={tokens.optical.subheadStyle}
                className="font-mono uppercase text-nous-subtle pt-1"
              >
                {cleanSubhead}
              </p>
            )}
          </div>

          {cleanBodyCopy && (
            <InlineFootnoteProse
              paragraphs={normalizeEditorialSentenceCase(cleanBodyCopy).split(/\n\n+/)}
              footnotes={footnotes}
              plateIndex={index}
              revealKey={`${zineId || 'studio'}-${index}`}
              bodyStyle={bodyFontStyle}
              bodyClassName={`${tokens.fonts.bodyClass} text-nous-text`}
              dropCapClassName={
                !plateGrid.proseAlignClass.includes('center')
                  ? `${tokens.fonts.dropCapFontClass} first-letter:text-[3.1em] first-letter:float-left first-letter:mr-2.5 first-letter:leading-[0.82] first-letter:text-nous-text`
                  : ''
              }
              containerStyle={tokens.margins.proseMeasureStyle}
              onSaveFootnoteToPocket={onSaveFootnoteToPocket}
              onSaveFootnoteToScry={onSaveFootnoteToScry}
              onJumpToPlate={onJumpToPlate}
              referenceManifest={referenceManifest}
              fallbackStarCatalog={fallbackStarCatalog}
              isAuthorView={isAuthorView}
              onInspectReference={onInspectReference}
            />
          )}

          {/* Subtle Pull-Quote when present */}
          {(page as ZinePage & { pullQuote?: string }).pullQuote && (
            <blockquote
              style={tokens.optical.pullQuoteStyle}
              className={`pl-4 border-l border-[#8B1E24]/70 ${tokens.fonts.headingClass} text-nous-subtle`}
            >
              “{normalizeEditorialSentenceCase(sanitizeEditorialCopy((page as ZinePage & { pullQuote?: string }).pullQuote))}”
            </blockquote>
          )}

          {/* Inline Prose Sticky Tray (shown only if user already pinned notes on this plate) */}
          {!isReadingMode &&
            annotations.some(
              (a) =>
                a.pageIndex === index &&
                (!a.mediaAnchorId || a.targetType === 'text')
            ) && (
              <div className="no-print pt-2">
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
                      targetQuote: cleanBodyCopy ? cleanBodyCopy.slice(0, 160) : undefined,
                    })
                  }
                  onDeleteAnnotation={onDeleteAnnotation}
                />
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
  onStageContinuumBridge?: (zine: ZineMetadata) => void;
  onLaunchScry?: (seed: string) => void;
  onSendToLoom?: (zine: ZineMetadata) => void;
  onOpenFoundry?: () => void;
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
  onStageContinuumBridge,
  onLaunchScry,
  onSendToLoom,
  onOpenFoundry,
  generationError = null,
  onRetryGeneration,
  onCreateFallbackDraft,
  onDismissGenerationError,
}) => {
  const { user, profile, activeTier, isAdminCurator, isPrivilegedCurator } = useUser();
  const { hasAtelierAccess } = useProAtelierAccess();
  const uid = user?.uid || 'ghost_user';
  const [metadata, setMetadata] = useState<ZineMetadata>(() => ({
    ...initialMetadata,
    content: sanitizeZineProvenanceAndCitations(initialMetadata.content),
  }));

  const latestMetadata = useRef(metadata); latestMetadata.current = metadata;
  const issuePersistence = useRecordDraft(uid, 'issues', metadata, setMetadata, metadata.userId === uid, undefined, 650);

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
  const [structuredEditingTarget, setStructuredEditingTarget] = useState<
    'cover' | 'screenwrite' | number | null
  >(null);
  const [isEditingScreenwrite, setIsEditingScreenwrite] = useState(false);
  const [inspectedInlineRef, setInspectedInlineRef] = useState<ZineReferenceSnapshot | null>(null);
  const activeReferenceManifest: ZineReferenceSnapshot[] = useMemo(
    () =>
      (metadata.referenceManifest ||
        (metadata.content as any)?.referenceManifest ||
        []) as ZineReferenceSnapshot[],
    [metadata]
  );
  const localFallbackStarCatalog = useMemo(
    () =>
      buildStarTagCatalog({
        specimens: getLocalSpecimens(uid),
        anchors: getLocalAnchors(uid),
        dolls: getLocalDolls(uid),
        wardrobeItems: getLocalWardrobeItems(uid),
      }),
    [uid]
  );
  const handleUpdateInlineRefVisibility = (
    refId: string,
    visibility: InlineReferenceVisibility
  ) => {
    const nextManifest = activeReferenceManifest.map((item) =>
      item.id === refId ? { ...item, visibility } : item
    );
    setMetadata((prev) => ({
      ...prev,
      referenceManifest: nextManifest,
      content: {
        ...prev.content,
        ...(nextManifest.length > 0 ? ({ referenceManifest: nextManifest } as any) : {}),
      },
    }));
    setInspectedInlineRef((curr) =>
      curr && curr.id === refId ? { ...curr, visibility } : curr
    );
  };
  const [rubricDecision, setRubricDecision] = useState<CalibratedDecisionResult | null>(null);
  const [rubricLoading, setRubricLoading] = useState(false);
  const [rubricError, setRubricError] = useState<string | null>(null);
  const [readerTab, setReaderTab] = useState<
    'continuum' | 'carousel' | 'cover' | 'poster' | 'atlas' | 'screenwrite' | number | 'semiotic' | 'biosemiotics' | 'mirror' | 'market' | 'celestial' | 'conclusion'
  >('continuum');
  const [marketBriefDraftSubject, setMarketBriefDraftSubject] = useState(
    () => initialMetadata.content.seedPrompt || initialMetadata.title || ''
  );
  const [isGeneratingMarketBrief, setIsGeneratingMarketBrief] = useState(false);
  const [marketBriefError, setMarketBriefError] = useState<string | null>(null);
  const [activeCarouselIdx, setActiveCarouselIdx] = useState<number>(0);
  const [fontSizeScale, setFontSizeScale] = useState<'normal' | 'large'>('normal');
  const [editionViewMode, setEditionViewMode] = useState<'edition' | 'workbench'>('edition');
  const isReadingMode = editionViewMode === 'edition';
  const [titleBarLayout, setTitleBarLayout] = useState<ZineTitleBarLayoutMode>(() =>
    loadZineTitleBarLayout()
  );
  const handleTitleBarLayoutChange = (next: ZineTitleBarLayoutMode) => {
    setTitleBarLayout(saveZineTitleBarLayout(next));
  };
  const [showOutputsSheet, setShowOutputsSheet] = useState(false);
  const [isExecutiveSummaryOpen, setIsExecutiveSummaryOpen] = useState(false);
  const [showTrailerModal, setShowTrailerModal] = useState(false);
  const [dollPassportTarget, setDollPassportTarget] = useState<DollPassportPlateTarget | null>(null);
  const [dollPassportOverrides, setDollPassportOverrides] = useState<Record<string, string>>(() =>
    loadPrivatePassportCastOverrides(uid)
  );
  const isOmniLoop = useMemo(() => isOmniLoopZine(metadata), [metadata]);
  const openVaultDollPassport = () => {
    try {
      sessionStorage.setItem(
        'mimi_pending_vault_focus',
        JSON.stringify({ tab: 'account', sectionId: 'vault-doll-passport' })
      );
      window.dispatchEvent(
        new CustomEvent('mimi:open-vault-focus', {
          detail: { tab: 'account', sectionId: 'vault-doll-passport' },
        })
      );
    } catch {
      // ignore storage failures
    }
  };
  useEffect(() => {
    setDollPassportOverrides(loadPrivatePassportCastOverrides(uid));
  }, [uid, metadata.id, metadata.slug]);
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
    let cancelled = false;
    setAnnotations(getAnnotationsForZine(metadata.id));

    void loadStickyNotesForZine(metadata.id).then((hydrated) => {
      if (!cancelled) {
        setAnnotations(hydrated);
      }
    });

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
      cancelled = true;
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
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    void removeStickyNote(id);
  };
  const [activeCustomFont, setActiveCustomFont] = useState('');
  useEffect(() => {
    let active = true;
    setActiveCustomFont('');
    loadAccountTypography(uid).then(font => { if (active) setActiveCustomFont(font); }).catch(() => {});
    return () => { active = false; };
  }, [uid]);
  const [showCoverCovenantInspector, setShowCoverCovenantInspector] = useState(false);
  const [showRestyleDrawer, setShowRestyleDrawer] = useState(false);
  const [showZipBundleModal, setShowZipBundleModal] = useState(false);
  const [showArchivistOracleModal, setShowArchivistOracleModal] = useState(false);
  const [spreadPageCursor, setSpreadPageCursor] = useState(0);
  const [spreadDirection, setSpreadDirection] = useState<1 | -1>(1);
  const [spreadBoundaryPulse, setSpreadBoundaryPulse] = useState(0);
  const [spreadTransitionStyle, setSpreadTransitionStyle] = useState<SpreadTransitionStyle>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('mimi_reader_spread_transition') : null;
      return saved === 'slide' ? 'slide' : 'book';
    } catch {
      return 'book';
    }
  });
  const handleSetSpreadTransitionStyle = (next: SpreadTransitionStyle) => {
    setSpreadTransitionStyle(next);
    try {
      window.localStorage.setItem('mimi_reader_spread_transition', next);
    } catch {
      // ignore storage errors
    }
  };

  const activePresentation = useMemo(
    () =>
      normalizeEditorialPresentation(
        metadata.editorialPresentation ||
          metadata.content.editorialPresentation ||
          loadTailorPresentationDefault(uid)
      ),
    [metadata.editorialPresentation, metadata.content.editorialPresentation, uid]
  );

  const activePresentationTokens = useMemo(
    () => resolveEditorialPresentationTokens(activePresentation),
    [activePresentation]
  );

  const stepSpreadPlate = (delta: 1 | -1) => {
    const total = metadata.content.pages.length;
    if (total <= 0) return;
    setSpreadDirection(delta);
    setSpreadPageCursor((prev) => {
      const next = prev + delta;
      if (next < 0 || next >= total) {
        setSpreadBoundaryPulse((p) => p + 1);
        triggerEditorialHaptic('boundary_resist', {
          enabled: activePresentationTokens.hapticsEnabled,
        });
        return prev;
      }
      triggerEditorialHaptic('page_turn', {
        enabled: activePresentationTokens.hapticsEnabled,
      });
      return next;
    });
  };

  useEffect(() => {
    if (activePresentation.readingMode !== 'spread' || readerTab !== 'continuum') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepSpreadPlate(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepSpreadPlate(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePresentation.readingMode, readerTab, metadata.content.pages.length, activePresentationTokens.hapticsEnabled]);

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
    const isOnlyTypographyChange =
      normalized.preset === activePresentation.preset &&
      normalized.readingMode === activePresentation.readingMode &&
      (normalized.typography !== activePresentation.typography ||
        normalized.titleFontWeight !== activePresentation.titleFontWeight ||
        normalized.titleTextTransform !== activePresentation.titleTextTransform ||
        normalized.titleTracking !== activePresentation.titleTracking ||
        normalized.titleTextAlign !== activePresentation.titleTextAlign ||
        normalized.titleColor !== activePresentation.titleColor ||
        normalized.titleShadowIntensity !== activePresentation.titleShadowIntensity ||
        normalized.titleShadowBlur !== activePresentation.titleShadowBlur ||
        normalized.titleLineHeight !== activePresentation.titleLineHeight);
    const isQuietTitleStyleTweak =
      isOnlyTypographyChange &&
      normalized.typography === activePresentation.typography &&
      (normalized.titleFontWeight !== activePresentation.titleFontWeight ||
        normalized.titleTextTransform !== activePresentation.titleTextTransform ||
        normalized.titleTracking !== activePresentation.titleTracking ||
        normalized.titleTextAlign !== activePresentation.titleTextAlign ||
        normalized.titleColor !== activePresentation.titleColor ||
        normalized.titleShadowIntensity !== activePresentation.titleShadowIntensity ||
        normalized.titleShadowBlur !== activePresentation.titleShadowBlur ||
        normalized.titleLineHeight !== activePresentation.titleLineHeight);
    setMetadata(updated);
    if (!isOnlyTypographyChange) {
      setSpreadPageCursor(0);
    }
    if (!isQuietTitleStyleTweak) {
      setRevisionNotice(
        isOnlyTypographyChange
          ? `Typography updated (${resolveEditorialPresentationTokens(normalized).fonts.label}) — approved copy preserved.`
          : `Layout restyled (${normalized.preset.replace(/-/g, ' ')}) — approved copy preserved.`
      );
    }
    saveZineToProfile(
      uid,
      updated.userHandle || profile?.handle || 'subject_01',
      updated.userAvatar || profile?.photoURL,
      updated.content,
      updated.tone,
      updated.coverImageUrl || undefined,
      updated.isDeepThinking,
      {
        existing: updated,
        existingId: updated.id,
        lifecycleState: updated.lifecycleState,
      }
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

  const [treatmentsRevision, setTreatmentsRevision] = useState(0);
  useEffect(() => {
    const handleTreatmentsChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ uid?: string }>).detail;
      if (!detail?.uid || detail.uid === uid) {
        setTreatmentsRevision((n) => n + 1);
      }
    };
    window.addEventListener('mimi:treatments-changed', handleTreatmentsChanged);
    return () => {
      window.removeEventListener('mimi:treatments-changed', handleTreatmentsChanged);
    };
  }, [uid]);

  const accountDefaultTreatment = useMemo(
    () => getAccountDefaultTreatment(uid, CANONICAL_TREATMENT_SETS),
    [uid, treatmentsRevision]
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
  const [showQrModal, setShowQrModal] = useState(false);
  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [showArtifactDrawer, setShowArtifactDrawer] = useState(false);
  const [showCirculateModal, setShowCirculateModal] = useState(false);
  const [showComparePanel, setShowComparePanel] = useState(false);
  const [showSaveMenu, setShowSaveMenu] = useState(false);
  const [showSectionsMenu, setShowSectionsMenu] = useState(false);
  const [showRawDebrisDrawer, setShowRawDebrisDrawer] = useState(false);
  const [quoteCardDraft, setQuoteCardDraft] = useState<string | null>(null);

  const editionFootnotes = useMemo(
    () => buildEditionFootnotes(metadata),
    [metadata]
  );

  const hasAttachedLivingCover = Boolean(
    metadata.mediaBindings?.livingCoverEnabled &&
      isMotionVideoUrl(metadata.mediaBindings?.trailerOrAudioUrl)
  );

  const handleSaveHighlightToPocket = async (quoteText: string, cardImageUrl?: string) => {
    const cleanQuote = quoteText.trim();
    if (!cleanQuote) return;
    try {
      await addToPocket(uid, 'script', {
        zineId: metadata.id,
        zineTitle: sanitizeEditorialCopy(metadata.title),
        scriptHeadline: `${sanitizeEditorialCopy(metadata.title)} · Pull-Quote`,
        scriptBody: `“${cleanQuote}”`,
        prompt: cleanQuote,
        imageUrl: cardImageUrl || metadata.coverImageUrl || metadata.content.coverMediaUrl,
        tags: ['pull-quote', metadata.tone || 'editorial'],
      });
      setRevisionNotice('Saved highlighted excerpt to your Pocket.');
    } catch (err) {
      console.warn('Failed to save highlighted excerpt to Pocket:', err);
    }
  };

  const handleSaveFootnoteToPocket = async (fn: EditorialFootnote) => {
    try {
      await addToPocket(uid, 'script', {
        zineId: metadata.id,
        zineTitle: `${sanitizeEditorialCopy(metadata.title)} · Note ${String(fn.index).padStart(2, '0')} (${fn.category})`,
        scriptHeadline: `${fn.title} (${fn.category})`,
        scriptBody: fn.url ? `${fn.body}\n\nSource: ${fn.url}` : fn.body,
        tags: ['margin-note', fn.category.toLowerCase()],
      });
      setRevisionNotice(`Saved margin note "${fn.title}" to Pocket.`);
    } catch (err) {
      console.warn('Failed to save footnote to Pocket:', err);
    }
  };

  const handleSaveHighlightToScry = async (quoteText: string) => {
    const cleanQuote = quoteText.trim();
    if (!cleanQuote) return;
    try {
      const { alreadySaved } = saveHighlightToScry({
        uid,
        excerpt: cleanQuote,
        zineId: metadata.id,
        zineTitle: sanitizeEditorialCopy(metadata.title),
      });
      setRevisionNotice(
        alreadySaved
          ? 'Highlighted excerpt is already tracked in Scry.'
          : 'Saved highlighted excerpt to Scry vectors.'
      );
    } catch (err) {
      console.warn('Failed to save highlighted excerpt to Scry:', err);
    }
  };

  const handleSaveHighlightToIdiolect = async (quoteText: string) => {
    const cleanQuote = quoteText.trim();
    if (!cleanQuote) return;
    try {
      const currentSig = getLocalLinguisticSignature(uid);
      const { updated, added } = appendStandoutLineToSignature(currentSig, {
        text: cleanQuote,
        zineId: metadata.id,
        zineTitle: sanitizeEditorialCopy(metadata.title),
        uid,
      });
      if (added) {
        await saveCompleteIdiolect(uid, updated);
      }
      setRevisionNotice(
        added
          ? 'Saved standout line to Account Dossier Idiolect corpus.'
          : 'This line is already saved in your Idiolect corpus.'
      );
    } catch (err) {
      console.warn('Failed to save highlighted excerpt to Idiolect:', err);
    }
  };

  const handleSaveFootnoteToScry = async (fn: EditorialFootnote) => {
    try {
      const { alreadySaved } = saveLinkedDefinitionToScry({
        uid,
        footnote: fn,
        zineId: metadata.id,
        zineTitle: sanitizeEditorialCopy(metadata.title),
      });
      setRevisionNotice(
        alreadySaved
          ? `"${fn.title}" is already tracked in Scry.`
          : `Saved linked definition "${fn.title}" to Scry.`
      );
    } catch (err) {
      console.warn('Failed to save linked definition to Scry:', err);
    }
  };

  const handleToggleLivingCover = () => {
    setMetadata((prev) => {
      const nextEnabled = !prev.mediaBindings?.livingCoverEnabled;
      return {
        ...prev,
        mediaBindings: {
          ...prev.mediaBindings,
          livingCoverEnabled: nextEnabled,
        },
      };
    });
  };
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
  const [isReadAloudOpen, setIsReadAloudOpen] = useState(false);
  const [readAloudSnapshot, setReadAloudSnapshot] = useState<ReadAloudControllerState | null>(null);
  const readAloudControllerRef = useRef<ReadAloudControllerHandle | null>(null);

  const [isGeneratingMusic, setIsGeneratingMusic] = useState(false);
  const [isUploadingMp3, setIsUploadingMp3] = useState(false);
  const [isDraggingHeaderAudio, setIsDraggingHeaderAudio] = useState(false);
  const headerMp3InputRef = useRef<HTMLInputElement | null>(null);
  const [musicDurationType, setMusicDurationType] = useState<'clip' | 'full'>('clip');
  const [musicUrl, setMusicUrl] = useState<string | null>(
    () => metadata.content.soundtrackUrl || metadata.content.sonicSignature?.audioAssetUrl || null
  );
  const [resolvedMusicPlaybackUrl, setResolvedMusicPlaybackUrl] = useState<string | null>(null);
  const [musicTrackTitle, setMusicTrackTitle] = useState<string | undefined>(
    () => metadata.content.sonicSignature?.audioTrackTitle
  );
  const [musicSourceType, setMusicSourceType] = useState<'lyria' | 'uploaded_mp3' | undefined>(
    () => metadata.content.sonicSignature?.audioSourceType
  );
  const [isSavedToPocket, setIsSavedToPocket] = useState(false);

  useEffect(() => {
    const nextUrl =
      metadata.content.soundtrackUrl || metadata.content.sonicSignature?.audioAssetUrl || null;
    setMusicUrl(nextUrl);
    setMusicTrackTitle(metadata.content.sonicSignature?.audioTrackTitle);
    setMusicSourceType(metadata.content.sonicSignature?.audioSourceType);
  }, [
    metadata.id,
    metadata.content.soundtrackUrl,
    metadata.content.sonicSignature?.audioAssetUrl,
    metadata.content.sonicSignature?.audioTrackTitle,
    metadata.content.sonicSignature?.audioSourceType,
  ]);

  useEffect(() => {
    let cancelled = false;
    if (!musicUrl) {
      setResolvedMusicPlaybackUrl(null);
      return;
    }
    void resolvePlayableAudioUrl(musicUrl).then((resolved) => {
      if (!cancelled) setResolvedMusicPlaybackUrl(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, [musicUrl]);
  const [shareFeedback, setShareFeedback] = useState<'idle' | 'shared' | 'copied'>('idle');
  const [isPublishingShare, setIsPublishingShare] = useState(false);
  const [showSocialFallbackMenu, setShowSocialFallbackMenu] = useState(false);
  const [publicationVersion, setPublicationVersion] = useState(0);
  const [isUpdatingLiveEdition, setIsUpdatingLiveEdition] = useState(false);
  const liveBaselineRef = useRef<{ zineId: string; signature: string }>({
    zineId: metadata.id,
    signature: computeEditionLiveSignature(metadata),
  });

  useEffect(() => {
    if (liveBaselineRef.current.zineId !== metadata.id) {
      liveBaselineRef.current = {
        zineId: metadata.id,
        signature: computeEditionLiveSignature(metadata),
      };
    }
  }, [metadata.id]);

  // Inline Cover Title & Masthead Composer state
  const [showTitleComposer, setShowTitleComposer] = useState(false);
  const [draftTitleText, setDraftTitleText] = useState(metadata.title);
  const [draftSubtitleText, setDraftSubtitleText] = useState(metadata.subtitle || '');
  const [draftTitleStyle, setDraftTitleStyle] = useState<EditorialTitleStyle>(() =>
    resolveEditorialTitleStyle(metadata.content.editorialTitleStyle, metadata.tone)
  );

  const draftTitleValidation = useMemo(
    () => validateZineTitle(draftTitleText),
    [draftTitleText]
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

  // Keep live sync state fresh whenever any modal publishes or revokes
  useEffect(() => {
    const onProsceniumUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (!detail || !detail.zineId || detail.zineId === metadata.id) {
        setPublicationVersion((v) => v + 1);
      }
    };
    window.addEventListener('mimi:proscenium-updated', onProsceniumUpdated);
    return () => window.removeEventListener('mimi:proscenium-updated', onProsceniumUpdated);
  }, [metadata.id]);

  const recordedPublication = useMemo(
    () => getZinePublication(metadata.id),
    [metadata.id, publicationVersion]
  );

  const liveSyncState = useMemo(
    () => getLiveEditionSyncState(metadata, liveBaselineRef.current.signature),
    [metadata, publicationVersion]
  );

  const handleUpdateLiveEdition = async () => {
    if (isUpdatingLiveEdition) return;
    setIsUpdatingLiveEdition(true);
    try {
      const targetMode = liveSyncState.visibility === 'unlisted' ? 'unlisted' : 'proscenium';
      const latestEdition: ZineMetadata = {
        ...metadata,
        editorialPresentation: activePresentation,
        content: {
          ...metadata.content,
          editorialPresentation: activePresentation,
          semioticTouchpoints,
          celestialCalibration: hasAuthorizedCelestial
            ? celestialCalibration
            : metadata.content.celestialCalibration,
          screenwritePlate,
          conclusionPlate,
        },
      };
      const preserveIndexing = targetMode === 'proscenium';
      const snapshot = await circulateZineDraft(latestEdition, targetMode, {
        authorHandle: profile?.handle || metadata.userHandle || 'subject_01',
        allowAnnotations: true,
        allowSearchIndexing: preserveIndexing,
        sourceType: 'issue',
      });
      const syncedVisibility: PublicationVisibility =
        targetMode === 'unlisted' ? 'unlisted' : 'public';
      saveZinePublication({
        id: snapshot.id || `pub_${metadata.id}`,
        zineId: metadata.id,
        slug: snapshot.shareSlug,
        shareToken: snapshot.shareToken || `shr_${metadata.id}`,
        canonicalUrl: syncedVisibility === 'public' ? snapshot.publishedUrl : undefined,
        unlistedShareUrl: snapshot.unlistedUrl || (syncedVisibility === 'unlisted' ? snapshot.publishedUrl : undefined),
        visibility: syncedVisibility,
        allowComments: true,
        allowDownloadPdf: true,
        allowEmbed: true,
        allowSearchIndexing: syncedVisibility === 'public',
        publishedAt: new Date(snapshot.publishedAt || Date.now()).toISOString(),
      });
      liveBaselineRef.current = {
        zineId: metadata.id,
        signature: computeEditionLiveSignature(latestEdition),
      };
      setMetadata((prev) => ({
        ...prev,
        slug: snapshot.shareSlug || prev.slug,
        visibility: syncedVisibility,
        isPublic: syncedVisibility === 'public',
      }));
      setPublicationVersion((v) => v + 1);
      setRevisionNotice(
        syncedVisibility === 'public'
          ? 'Live edition updated on Proscenium.'
          : 'Live unlisted circulation link (/s/) updated (noindex preserved).'
      );
    } catch (err) {
      setRevisionNotice(
        err instanceof Error
          ? err.message
          : 'Could not update live edition. Sign in and try again.'
      );
    } finally {
      setIsUpdatingLiveEdition(false);
    }
  };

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
    setShowSocialFallbackMenu(true);
  };

  // Initialize Semiotic Touchpoints, Celestial, Screenwrite & Conclusion Plates
  const semioticTouchpoints =
    metadata.content.semioticTouchpoints ||
    buildDefaultSemioticTouchpoints(metadata.title, metadata.tone, metadata.content.seedPrompt);

  const entitlements = useMemo(
    () =>
      resolveZineEntitlements(profile, {
        activeTier,
        isAdminCurator,
        isPrivilegedCurator,
      }),
    [profile, activeTier, isAdminCurator, isPrivilegedCurator]
  );

  const celestialCalibration = useMemo(() => {
    const savedPlate = metadata.content.celestialCalibration;
    // Respect explicit Studio toggle-off so disabled Celestial Calibration is never resurrected.
    if (savedPlate && savedPlate.enabled === false) {
      return savedPlate;
    }
    const hasProfileChart = hasConfiguredCelestialProfile(profile?.celestialProfile);

    // Pre-render the user's saved profile celestial calibration ahead of time
    // unless the user explicitly switched this zine to its Creation Chart.
    if (hasProfileChart) {
      const userChoseCreationChart =
        savedPlate?.sourceKind === 'issue_creation_chart' && savedPlate.userExplicitOverride === true;
      const isSavedPersonal =
        savedPlate?.sourceKind === 'personal_natal' || savedPlate?.sourceKind === 'personal_manual';
      if (isAuthorizedCelestialPlate(savedPlate) && (isSavedPersonal || userChoseCreationChart)) {
        return savedPlate!;
      }
      return buildZinePlateFromPersonalProfile(profile!.celestialProfile!, {
        zineTitle: metadata.title,
        zineArchetype: metadata.content.archetype_identity,
        zineTone: metadata.tone,
        seedPrompt: metadata.content.seedPrompt,
        activeScryTags: savedPlate?.activeScryTags || metadata.content.analysis?.recurringThemes?.slice(0, 3),
        visualPalette: metadata.content.analysis?.visualPalette,
        entropySeed: metadata.id || metadata.timestamp,
      });
    }

    if (isAuthorizedCelestialPlate(savedPlate)) {
      return savedPlate!;
    }
    return buildIssueCreationCelestialPlate({
      createdAtMs: metadata.timestamp,
      zineTitle: metadata.title,
      zineArchetype: metadata.content.archetype_identity,
      zineTone: metadata.tone,
      seedPrompt: metadata.content.seedPrompt,
      activeScryTags: savedPlate?.activeScryTags || metadata.content.analysis?.recurringThemes?.slice(0, 3),
      visualPalette: metadata.content.analysis?.visualPalette,
      entropySeed: metadata.id || metadata.timestamp,
      includedInPublication: true,
    });
  }, [
    metadata.id,
    metadata.content.celestialCalibration,
    metadata.content.archetype_identity,
    metadata.content.seedPrompt,
    metadata.content.analysis?.recurringThemes,
    metadata.content.analysis?.visualPalette,
    metadata.title,
    metadata.tone,
    metadata.timestamp,
    profile?.celestialProfile,
  ]);

  const hasAuthorizedCelestial = useMemo(
    () =>
      celestialCalibration.enabled !== false &&
      (!isReadingMode || celestialCalibration.includedInPublication !== false),
    [celestialCalibration.enabled, celestialCalibration.includedInPublication, isReadingMode]
  );

  const editorialPlateTopics = useMemo(
    () =>
      (metadata.content.pages || []).map((p, idx) => ({
        key: `plate-${idx + 1}`,
        label: sanitizeEditorialCopy(p.headline || `Plate ${String(idx + 1).padStart(2, '0')}`),
        summary: sanitizeEditorialCopy(p.bodyCopy || p.subhead || '').slice(0, 160),
      })),
    [metadata.content.pages]
  );

  const editorialCalibration = useMemo<EditorialCalibrationRecord>(() => {
    if (metadata.content.editorialCalibration?.workingDirections) {
      return metadata.content.editorialCalibration;
    }
    return compileEditorialCalibration({
      issueId: metadata.id,
      title: sanitizeEditorialCopy(metadata.title),
      seedPrompt: metadata.content.seedPrompt,
      summaryBrief:
        metadata.content.expanded_reflection ||
        metadata.content.oracular_mirror ||
        metadata.abstract,
      coreThesis:
        metadata.conceptualThesis ||
        metadata.content.oracular_mirror ||
        metadata.content.structuralConclusion,
      register: [metadata.tone, metadata.content.archetype_identity]
        .filter(Boolean)
        .join(' · '),
      centralMetaphor: metadata.content.analysis?.centralMetaphor,
      colorTheory: metadata.content.analysis?.colorTheory,
      ambientDirection: metadata.content.ambientDirection,
      recurringThemes: metadata.content.analysis?.recurringThemes,
      emotionalPalette: metadata.content.analysis?.emotionalPalette,
      vibeIndex: metadata.content.analysis?.vibeIndex,
      visualPalette: metadata.content.analysis?.visualPalette,
      markdownJson: {
        title: metadata.title,
        tone: metadata.tone,
        archetype: metadata.content.archetype_identity,
        analysis: metadata.content.analysis,
        pages: editorialPlateTopics.map((p) => ({ label: p.label, summary: p.summary })),
      },
      plateTopics: editorialPlateTopics,
    });
  }, [
    metadata.content.editorialCalibration,
    metadata.id,
    metadata.title,
    metadata.content.seedPrompt,
    metadata.content.expanded_reflection,
    metadata.content.oracular_mirror,
    metadata.content.structuralConclusion,
    metadata.content.archetype_identity,
    metadata.content.ambientDirection,
    metadata.content.analysis,
    metadata.abstract,
    metadata.conceptualThesis,
    metadata.tone,
    editorialPlateTopics,
  ]);

  const issueCalibrationCssVars = useMemo(
    () => mapEditorialRecordToIssueCssVars(editorialCalibration),
    [editorialCalibration]
  );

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
      | 'market'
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
      'market',
      'celestial',
      'conclusion',
    ];
    const handleArrowTurn = (e: KeyboardEvent) => {
      if (editingPageIndex !== null || structuredEditingTarget !== null) return;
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
  }, [metadata.content.pages, editingPageIndex, structuredEditingTarget]);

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

  const persistSoundtrackUpdate = (payload: {
    audioUrl: string;
    playbackUrl?: string;
    trackTitle?: string;
    sourceType: 'lyria' | 'uploaded_mp3';
  }) => {
    setMusicUrl(payload.audioUrl);
    setResolvedMusicPlaybackUrl(payload.playbackUrl || payload.audioUrl);
    setMusicTrackTitle(payload.trackTitle);
    setMusicSourceType(payload.sourceType);
    setIsJingleSaved(false);
    setMetadata((prev) => {
      const nextSonic = saveEditionSonicPreference({
        userId: uid,
        zineId: prev.id,
        mode: prev.content.sonicSignature?.sourceMode === 'omitted'
          ? 'overridden'
          : prev.content.sonicSignature?.sourceMode || 'overridden',
        stylePrompt: prev.content.sonicSignature?.stylePrompt,
        preCompositionNotes: prev.content.sonicSignature?.preCompositionNotes,
        presetId: prev.content.sonicSignature?.presetId,
        audioAssetUrl: payload.audioUrl,
        audioTrackTitle: payload.trackTitle,
        audioSourceType: payload.sourceType,
      }) || resolveEditionSonicColophon({
        userId: uid,
        zineId: prev.id,
        existingSpec: prev.content.sonicSignature,
        soundtrackUrl: payload.audioUrl,
        audioTrackTitle: payload.trackTitle,
        audioSourceType: payload.sourceType,
      });
      const updated: ZineMetadata = {
        ...prev,
        content: {
          ...prev.content,
          soundtrackUrl: payload.audioUrl,
          ...(nextSonic ? { sonicSignature: nextSonic } : {}),
        },
      };
      saveZineLocally(updated, prev.userId || uid);
      return updated;
    });
  };

  const handleComposeSoundtrack = async () => {
    setIsGeneratingMusic(true);
    try {
      const res = await generateAmbientMusic({
        prompt: `Title: "${metadata.title}". Archetype: "${metadata.content.archetype_identity || metadata.tone}". Tone: ${metadata.tone}. ${metadata.content.ambientDirection || 'Ambient gallery soundscape'}`,
        durationType: musicDurationType,
      });
      const persisted = await persistAudioDataUrlDurably({
        audioUrl: res.audioDataUrl,
        userId: uid,
        filename: `lyria_${metadata.id}_${Date.now()}`,
      });
      persistSoundtrackUpdate({
        audioUrl: persisted.audioUrl,
        playbackUrl: persisted.playbackUrl || res.audioDataUrl,
        trackTitle: undefined,
        sourceType: 'lyria',
      });
      setRevisionNotice('Generated and attached Lyria jingle to this edition.');
    } catch (e) {
      console.warn('Lyria music generation error:', e);
    } finally {
      setIsGeneratingMusic(false);
    }
  };

  const handleShareAudioTrack = async () => {
    if (!musicUrl) return;
    const shareTitle =
      musicSourceType === 'uploaded_mp3' && musicTrackTitle
        ? musicTrackTitle
        : `${metadata.title} — Soundtrack`;
    const shareUrl = await resolveShareableAudioUrl({
      audioUrl: musicUrl,
      userId: uid,
      filename: shareTitle,
    });
    if (shareUrl) {
      if (shareUrl !== musicUrl) {
        persistSoundtrackUpdate({
          audioUrl: shareUrl,
          playbackUrl: shareUrl,
          trackTitle: musicTrackTitle,
          sourceType: musicSourceType || 'lyria',
        });
      }
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({ title: shareTitle, url: shareUrl });
          return;
        } catch {
          // Fall back to clipboard copy
        }
      }
      try {
        await navigator.clipboard.writeText(shareUrl);
        setRevisionNotice(`Copied shareable link for "${shareTitle}".`);
        return;
      } catch {
        setRevisionNotice('Could not copy audio link automatically.');
        return;
      }
    }
    const downloaded = await downloadAudioAsset(musicUrl, shareTitle);
    setRevisionNotice(
      downloaded
        ? `Downloaded "${shareTitle}". Sign in to create a shareable link.`
        : 'Could not share audio while offline.'
    );
  };

  const handleDownloadAudioTrack = async () => {
    if (!musicUrl) return;
    const title =
      musicSourceType === 'uploaded_mp3' && musicTrackTitle
        ? musicTrackTitle
        : `${metadata.title}-soundtrack`;
    await downloadAudioAsset(musicUrl, title);
  };

  const handleUploadCustomMp3 = async (file: File) => {
    setIsUploadingMp3(true);
    try {
      const asset = await ingestDroppedAudioFile({ file, userId: uid });
      persistSoundtrackUpdate({
        audioUrl: asset.audioUrl,
        playbackUrl: asset.playbackUrl,
        trackTitle: asset.trackTitle,
        sourceType: 'uploaded_mp3',
      });
      setRevisionNotice(`Loaded "${asset.trackTitle}" as monograph soundtrack`);
    } catch (err: any) {
      setRevisionNotice(err?.message || 'Could not load audio file.');
    } finally {
      setIsUploadingMp3(false);
    }
  };

  const handleSaveJingleToPocket = async () => {
    if (!musicUrl || isJingleSaved) return;
    await addToPocket(uid, 'echo', {
      zineId: metadata.id,
      zineTitle: `${metadata.title} // ${musicTrackTitle || 'Lyria Score'}`,
      audioUrl: musicUrl,
      scriptHeadline:
        musicSourceType === 'uploaded_mp3' && musicTrackTitle
          ? `Custom MP3: ${musicTrackTitle}`
          : `Lyria Ambient Jingle: ${metadata.title}`,
      scriptBody: metadata.content.ambientDirection || `Relevant score for ${metadata.title}`,
    });
    setIsJingleSaved(true);
    setRevisionNotice(
      musicSourceType === 'uploaded_mp3'
        ? 'Saved MP3 Track to The Pocket'
        : 'Saved Lyria Jingle to The Pocket'
    );
  };

  const [savedPlateIndices, setSavedPlateIndices] = useState<Set<number>>(new Set());
  const [savedPlateKeys, setSavedPlateKeys] = useState<Set<string>>(new Set());
  const [isBatchGeneratingImages, setIsBatchGeneratingImages] = useState(false);
  const [batchImageProgress, setBatchImageProgress] = useState<{ completed: number; total: number; failed: number }>({
    completed: 0,
    total: 0,
    failed: 0,
  });
  const [batchActiveKeys, setBatchActiveKeys] = useState<Set<string>>(new Set());
  const batchCancelRef = useRef(false);

  const handleSaveAnyPlate = async (
    key: string,
    payload: {
      type: 'saved_plate' | 'script' | 'zine_card' | 'image';
      data: Record<string, any>;
      label: string;
    }
  ) => {
    if (savedPlateKeys.has(key)) return;
    await addToPocket(uid, payload.type, {
      zineId: metadata.id,
      zineTitle: metadata.title,
      zineTone: metadata.tone,
      ...payload.data,
    });
    setSavedPlateKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
    setRevisionNotice(`Saved ${payload.label} to The Pocket`);
  };

  const handleSaveActTextPlate = async (page: ZinePage, index: number) => {
    const key = `act_text_${index}`;
    const headline = sanitizeEditorialCopy(page.headline) || `Plate 0${index + 1}`;
    const body = [
      sanitizeEditorialCopy(page.subhead),
      sanitizeEditorialCopy(page.bodyCopy),
    ]
      .filter(Boolean)
      .join('\n\n');
    await handleSaveAnyPlate(key, {
      type: 'script',
      label: `Plate 0${index + 1} Text (“${headline}”)`,
      data: {
        plateNumber: page.pageNumber || index + 1,
        scriptHeadline: headline,
        scriptBody: body || headline,
        prompt: page.imagePrompt || headline,
        imageUrl: page.originalMediaUrl,
      },
    });
  };

  const handleStopBatchImages = () => {
    batchCancelRef.current = true;
    setRevisionNotice('Stopping remaining image generations…');
  };

  const [showProofingPanel, setShowProofingPanel] = useState(false);

  const persistEditionMutation = (nextMeta: ZineMetadata) => {
    latestMetadata.current = nextMeta;
    setMetadata(nextMeta);
    saveZineLocally(nextMeta, uid);
    if (user && nextMeta.userId === uid) {
      issuePersistence.saveNow(nextMeta).catch(() => {});
      saveZineToProfile(
        uid,
        nextMeta.userHandle || profile?.handle || 'subject_01',
        nextMeta.userAvatar || profile?.photoURL,
        nextMeta.content,
        nextMeta.tone,
        nextMeta.coverImageUrl || undefined,
        nextMeta.isDeepThinking,
        {
          existing: nextMeta,
          existingId: nextMeta.id,
          lifecycleState: nextMeta.lifecycleState,
        }
      ).catch(() => {});
    }
  };

  const applyGeneratedUrlToMeta = (
    prev: ZineMetadata,
    target: 'cover' | 'screenwrite' | number,
    generatedUrl: string
  ): ZineMetadata => {
    if (target === 'cover') {
      return {
        ...prev,
        coverImageUrl: generatedUrl,
        content: {
          ...prev.content,
          coverMediaUrl: generatedUrl,
        },
      };
    }
    if (target === 'screenwrite') {
      const sw = prev.content.screenwritePlate || screenwritePlate;
      return {
        ...prev,
        content: {
          ...prev.content,
          screenwritePlate: {
            ...sw,
            imageUrl: generatedUrl,
          },
        },
      };
    }
    const nextPages = [...prev.content.pages];
    if (nextPages[target]) {
      nextPages[target] = {
        ...nextPages[target],
        originalMediaUrl: generatedUrl,
        imageUrl: generatedUrl,
      } as ZinePage;
    }
    return {
      ...prev,
      content: {
        ...prev.content,
        pages: nextPages,
      },
    };
  };

  const renderSingleBatchTarget = async (
    currentMeta: ZineMetadata,
    target: ReturnType<typeof collectZineBatchImageTargets>[number]
  ): Promise<string> => {
    const targetPlate =
      typeof target.target === 'number'
        ? currentMeta.content.pages?.[target.target]
        : undefined;
    const targetBinding =
      target.target === 'cover'
        ? currentMeta.content.studioPlateBindings?.find((b) => b.slot === 'cover')
        : targetPlate?.studioPlateBinding;
    const coverBoundTreatment =
      target.target === 'cover' &&
      targetBinding?.treatmentMode === 'override' &&
      targetBinding.treatmentRecipeId
        ? [...getLocalTreatmentRecipes(uid), ...CANONICAL_TREATMENT_SETS].find(
            (t) => t.id === targetBinding.treatmentRecipeId
          ) || null
        : null;
    const plateLevelTreatment =
      targetBinding?.treatmentMode === 'none'
        ? null
        : coverBoundTreatment ?? targetPlate?.treatmentOverride ?? zineTreatmentObject;

    const rawTargetRefs =
      target.target === 'cover'
        ? currentMeta.content.coverConditioningReferences || []
        : targetPlate?.references || [];

    const verifiedVisualRefs = rawTargetRefs
      .filter(
        (ref) =>
          ref.allowGeneration !== false &&
          isResolvableConditioningImageUrl(ref.thumbnailUrl)
      )
      .map((ref) => ({
        objectId: ref.specimenId,
        handle: ref.handle,
        title: ref.displayName || ref.handle,
        role: ref.translationRole || 'character',
        imageInput: ref.thumbnailUrl!,
        allowGeneration: true,
        preserveDirectives: ref.preserveDirectives,
        excludeDirectives: ref.excludeDirectives,
      }));

    const manifestSnapshots = (
      currentMeta.referenceManifest ||
      (currentMeta.content as any)?.referenceManifest ||
      []
    ) as import('../types').ZineReferenceSnapshot[];
    const imageRoutedPlateDirectives = compileImagePlateReferenceDirectives(
      manifestSnapshots.map((snap) => ({
        id: snap.id,
        sourceObjectId: snap.specimenId || snap.id,
        sourceType: 'specimen' as const,
        objectName: snap.title,
        previewUrl: snap.imageUrl,
        roles: [],
        scope: 'zine' as const,
        influenceStrength: 0.85,
        userInstruction: snap.directive || '',
        starTag: snap.starTag,
        originSourceType: snap.sourceType,
        applicationTarget: snap.applicationTarget,
        directive: snap.directive,
        paletteHex: snap.paletteHex,
        materialNotes: snap.materialNotes,
        conceptualBrief: snap.conceptualBrief,
        visibility: snap.visibility,
      })),
      {
        isCover: target.target === 'cover',
        plateIndex: typeof target.target === 'number' ? target.target : undefined,
        plateTitle: targetPlate?.headline,
      }
    );

    const routedPrompt = imageRoutedPlateDirectives.promptBlock
      ? `${target.prompt}\n\n${imageRoutedPlateDirectives.promptBlock}`
      : target.prompt;

    const manifestVisualRefs = imageRoutedPlateDirectives.matchedBindings
      .filter((b) => isResolvableConditioningImageUrl(b.previewUrl))
      .map((b) => ({
        objectId: b.sourceObjectId,
        handle: b.starTag || b.objectName,
        title: b.objectName,
        role: 'object' as const,
        imageInput: b.previewUrl!,
        allowGeneration: true,
        preserveDirectives: b.directive ? [b.directive] : undefined,
      }));

    const combinedVisualRefs = [
      ...verifiedVisualRefs,
      ...manifestVisualRefs.filter(
        (mv) => !verifiedVisualRefs.some((vr) => vr.objectId === mv.objectId)
      ),
    ];

    if (combinedVisualRefs.length > 0) {
      const translated = await translateVisualAssetWithProvider({
        prompt: routedPrompt,
        aspectRatio: target.aspectRatio,
        size: '1K',
        studioQuality: false,
        translationMode: 'translation',
        referenceImages: combinedVisualRefs,
        allowFallbackToInterpretation: false,
      });
      if (plateLevelTreatment) {
        try {
          const treated = await editImageWithTreatmentSpec({
            imageUrl: translated.imageUrl,
            treatment: plateLevelTreatment,
            intensity: currentMeta.content.treatmentIntensity ?? 80,
            aspectRatio: target.aspectRatio,
          });
          return treated.imageUrl;
        } catch {
          return translated.imageUrl;
        }
      }
      return translated.imageUrl;
    }

    if (plateLevelTreatment) {
      const res = await generateAndTreatZineImage({
        prompt: routedPrompt,
        aspectRatio: target.aspectRatio,
        size: '1K',
        studioQuality: false,
        treatment: plateLevelTreatment,
        intensity: currentMeta.content.treatmentIntensity ?? 80,
        executionMode: currentMeta.content.treatmentExecutionMode,
      });
      return res.imageUrl;
    }
    return generateZineImage(routedPrompt, target.aspectRatio, '1K', false);
  };

  // Single-plate render (renders ONLY the chosen scene/cover without generating Cover or touching any other plate)
  const handleGenerateSinglePlate = async (plateTarget: 'cover' | number) => {
    if (isBatchGeneratingImages) return;
    const currentMeta = latestMetadata.current;
    const defaultActAspectRatios = (currentMeta.content.pages || []).map(
      (_, idx) => activePresentationTokens.getPlateGridSpans(idx).mediaAspectRatio
    );
    const allTargets = collectZineBatchImageTargets(currentMeta, {
      defaultActAspectRatios,
      includeAlreadyDeveloped: true,
      includeDirectPhotoLocked: false,
    });
    const matched = allTargets.find((t) => t.target === plateTarget);
    if (!matched) {
      setRevisionNotice(
        plateTarget === 'cover'
          ? 'Cover is locked to your uploaded photo. Switch it to AI reference first to render.'
          : 'This plate is locked to your uploaded photo.'
      );
      return;
    }

    setBatchActiveKeys((prev) => {
      const next = new Set(prev);
      next.add(matched.key);
      return next;
    });
    setRevisionNotice(`Rendering ${matched.label}…`);

    try {
      const generatedUrl = await renderSingleBatchTarget(currentMeta, matched);
      if (generatedUrl) {
        const updatedMeta = applyGeneratedUrlToMeta(
          latestMetadata.current,
          matched.target,
          generatedUrl
        );
        persistEditionMutation(updatedMeta);
        setRevisionNotice(`Rendered ${matched.label}. Other plates untouched.`);
      } else {
        setRevisionNotice(`Could not render ${matched.label}. Please try again.`);
      }
    } catch (err) {
      console.warn(`Single plate generation failed for ${matched.label}:`, err);
      setRevisionNotice(`Render failed for ${matched.label}. Please try again.`);
    } finally {
      setBatchActiveKeys((prev) => {
        const next = new Set(prev);
        next.delete(matched.key);
        return next;
      });
    }
  };

  const handleUpdateProofPrompt = (target: 'cover' | number, nextPrompt: string) => {
    const prev = latestMetadata.current;
    if (target === 'cover') {
      const nextBindings = (prev.content.studioPlateBindings || []).map((b) =>
        b.slot === 'cover'
          ? {
              ...b,
              ...(b.promptMode === 'direct' ? { imagePrompt: nextPrompt } : {}),
            }
          : b
      );
      const nextMeta: ZineMetadata = {
        ...prev,
        content: {
          ...prev.content,
          coverImagePrompt: nextPrompt,
          ...(prev.content.studioPlateBindings ? { studioPlateBindings: nextBindings } : {}),
        },
      };
      persistEditionMutation(nextMeta);
      return;
    }
    const nextPages = [...(prev.content.pages || [])];
    const page = nextPages[target];
    if (!page) return;
    nextPages[target] = {
      ...page,
      imagePrompt: nextPrompt,
      ...(page.studioPlateBinding
        ? {
            studioPlateBinding: {
              ...page.studioPlateBinding,
              ...(page.studioPlateBinding.promptMode === 'direct'
                ? { imagePrompt: nextPrompt }
                : {}),
            },
          }
        : {}),
    };
    persistEditionMutation({
      ...prev,
      content: {
        ...prev.content,
        pages: nextPages,
      },
    });
  };

  const handleSwitchCoverUsage = (usage: 'direct' | 'reference') => {
    const prev = latestMetadata.current;
    const bindings = prev.content.studioPlateBindings || [];
    const existingCover = bindings.find((b) => b.slot === 'cover');
    if (!existingCover) return;
    const nextBindings = bindings.map((b) =>
      b.slot === 'cover' ? { ...b, imageUsage: usage } : b
    );
    const nextCoverRefs =
      usage === 'reference' && existingCover.referenceImageUrl
        ? [
            ...(prev.content.coverConditioningReferences || []).filter(
              (r) => !String(r.specimenId || '').startsWith('plate_ref_')
            ),
            {
              specimenId: `plate_ref_cover_${existingCover.referenceImageName || 'photo'}`,
              handle: existingCover.referenceImageName || 'Cover Photo',
              displayName: existingCover.referenceImageName || 'Cover Photo',
              kind: 'artwork' as const,
              sourceChamber: 'upload' as const,
              usage: ['image', 'style'] as PlateReference['usage'],
              strength: 'strong' as const,
              thumbnailUrl: existingCover.referenceImageUrl,
              translationRole: 'image' as const,
              allowGeneration: true,
              allowPublication: false,
            },
          ]
        : (prev.content.coverConditioningReferences || []).filter(
            (r) => !String(r.specimenId || '').startsWith('plate_ref_')
          );

    const nextMeta: ZineMetadata = {
      ...prev,
      coverImageUrl:
        usage === 'direct' && existingCover.referenceImageUrl
          ? existingCover.referenceImageUrl
          : prev.coverImageUrl,
      content: {
        ...prev.content,
        coverMediaUrl:
          usage === 'direct' && existingCover.referenceImageUrl
            ? existingCover.referenceImageUrl
            : prev.content.coverMediaUrl,
        studioPlateBindings: nextBindings,
        coverConditioningReferences: nextCoverRefs,
      },
    };
    persistEditionMutation(nextMeta);
    setRevisionNotice(
      usage === 'direct'
        ? 'Cover locked to your photo (skipped on render).'
        : 'Cover photo switched to AI visual reference. You can now render Cover.'
    );
  };

  const handleAssignUnmatchedDirection = (
    direction: StudioPlateBinding,
    pageIndex: number
  ) => {
    const prev = latestMetadata.current;
    const nextContent = assignDirectionToZinePage({
      content: prev.content,
      direction,
      pageIndex,
      availableDolls: getLocalDolls(uid),
      availableTreatments: [...getLocalTreatmentRecipes(uid), ...CANONICAL_TREATMENT_SETS],
    });
    persistEditionMutation({
      ...prev,
      content: nextContent,
    });
    setRevisionNotice(
      `Assigned "${direction.sceneLabel || direction.label}" to Plate ${String(
        pageIndex + 1
      ).padStart(2, '0')}.`
    );
  };

  const handleDismissUnmatchedDirection = (direction: StudioPlateBinding) => {
    const prev = latestMetadata.current;
    const remaining = (prev.content.unmatchedPlateDirections || []).filter(
      (d) => (d.id || d.slot) !== (direction.id || direction.slot)
    );
    persistEditionMutation({
      ...prev,
      content: {
        ...prev.content,
        unmatchedPlateDirections: remaining.length > 0 ? remaining : undefined,
      },
    });
  };

  const handleGenerateAllImages = async () => {
    if (isBatchGeneratingImages) return;
    const baseMeta = latestMetadata.current;
    const currentMeta: ZineMetadata = {
      ...baseMeta,
      content: {
        ...baseMeta.content,
        screenwritePlate: baseMeta.content.screenwritePlate || screenwritePlate,
      },
    };
    const defaultActAspectRatios = (currentMeta.content.pages || []).map(
      (_, idx) => activePresentationTokens.getPlateGridSpans(idx).mediaAspectRatio
    );
    let targets = collectZineBatchImageTargets(currentMeta, {
      defaultActAspectRatios,
    });
    // If only Screenwrite looked undeveloped because non-direct plates held prefilled URLs
    // and no AI spread generation has occurred yet, generate non-direct spread plates
    // (direct-photo Cover stays skipped automatically).
    const hasOnlyScreenwrite =
      targets.length === 1 &&
      targets[0].key === 'screenwrite' &&
      (currentMeta.content.pages || []).length > 0 &&
      !(currentMeta.content.assetProvenance && currentMeta.content.assetProvenance.length > 0);
    if (hasOnlyScreenwrite) {
      targets = collectZineBatchImageTargets(currentMeta, {
        defaultActAspectRatios,
        forceFullSpread: true,
      });
    }
    if (targets.length === 0) return;

    batchCancelRef.current = false;
    setIsBatchGeneratingImages(true);
    setBatchImageProgress({ completed: 0, total: targets.length, failed: 0 });
    setRevisionNotice(`Rendering ${targets.length} plates…`);

    let completedCount = 0;
    let failedCount = 0;
    let workingMeta: ZineMetadata = currentMeta;

    try {
      await runWithConcurrency(
        targets,
        2,
        async (target) => {
          setBatchActiveKeys((prev) => {
            const next = new Set(prev);
            next.add(target.key);
            return next;
          });
          try {
            let generatedUrl = '';
            try {
              generatedUrl = await renderSingleBatchTarget(currentMeta, target);
            } catch (firstErr) {
              if (batchCancelRef.current) throw firstErr;
              await new Promise((resolve) => setTimeout(resolve, 850));
              generatedUrl = await renderSingleBatchTarget(currentMeta, target);
            }

            if (generatedUrl) {
              workingMeta = applyGeneratedUrlToMeta(workingMeta, target.target, generatedUrl);
              latestMetadata.current = workingMeta;
              setMetadata((prev) => applyGeneratedUrlToMeta(prev, target.target, generatedUrl));
              completedCount += 1;
              setBatchImageProgress({
                completed: completedCount,
                total: targets.length,
                failed: failedCount,
              });
            } else {
              failedCount += 1;
              setBatchImageProgress({
                completed: completedCount,
                total: targets.length,
                failed: failedCount,
              });
            }
          } catch (err) {
            console.warn(`Batch image generation failed for ${target.label}:`, err);
            failedCount += 1;
            setBatchImageProgress({
              completed: completedCount,
              total: targets.length,
              failed: failedCount,
            });
          } finally {
            setBatchActiveKeys((prev) => {
              const next = new Set(prev);
              next.delete(target.key);
              return next;
            });
          }
        },
        () => batchCancelRef.current
      );

      // Persist the complete accumulated metadata with every generated image to local + cloud storage
      persistEditionMutation(workingMeta);

      setRevisionNotice(
        batchCancelRef.current
          ? `Stopped rendering (${completedCount} of ${targets.length} plates rendered).`
          : failedCount > 0
          ? `Rendered ${completedCount} of ${targets.length} plates (${failedCount} skipped).`
          : `Rendered all ${completedCount} plates.`
      );
    } finally {
      setIsBatchGeneratingImages(false);
      setBatchActiveKeys(new Set());
    }
  };

  // Default to post-compose Prompt Proofing unless the user explicitly turned on "Render automatically" for this session
  const autoRevealedZineIdsRef = useRef<Set<string>>(new Set());
  const autoOpenedProofingZineIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const zineId = metadata.id;
    if (!zineId || metadata.userId !== uid) return;

    const oracleEnabled = metadata.content.autoRevealImagesOnOpen === true;
    const pendingTargets = collectZineBatchImageTargets(metadata).filter(
      (t) => t.key !== 'screenwrite'
    );
    const hasUnmatched = (metadata.content.unmatchedPlateDirections || []).length > 0;

    if (!oracleEnabled) {
      if (
        editionViewMode === 'workbench' &&
        !autoOpenedProofingZineIdsRef.current.has(zineId) &&
        (hasUnmatched || pendingTargets.length > 0)
      ) {
        autoOpenedProofingZineIdsRef.current.add(zineId);
        setShowProofingPanel(true);
      }
      return;
    }

    if (autoRevealedZineIdsRef.current.has(zineId)) return;
    if (pendingTargets.length === 0) {
      autoRevealedZineIdsRef.current.add(zineId);
      return;
    }

    autoRevealedZineIdsRef.current.add(zineId);
    const timer = window.setTimeout(() => {
      void handleGenerateAllImages();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [metadata.id, metadata.userId, uid, editionViewMode]);

  const pendingProofBadgeCount = useMemo(() => {
    const unmatched = metadata.content.unmatchedPlateDirections?.length || 0;
    const pending = collectZineBatchImageTargets(metadata).filter(
      (t) => t.key !== 'screenwrite'
    ).length;
    return unmatched + pending;
  }, [metadata]);

  const restylableStandInCount = useMemo(
    () => countRestylableStandInPlates(metadata),
    [metadata]
  );

  const handleRestyleStandInPlatesWithFoundry = () => {
    const { preset, customMotifs } = resolveActiveFoundryPresetSync(uid);
    const motifCabinet = customMotifs.length > 0 ? customMotifs : getLocalFoundryMotifs(uid);
    const { updated, restyledCount } = restyleZineStandInPlatesWithFoundry(
      latestMetadata.current,
      preset,
      {
        accountHandle: profile?.handle || metadata.userHandle,
        motifCabinet,
      }
    );
    if (restyledCount === 0) {
      setRevisionNotice('All plates in this edition already have developed imagery.');
      return;
    }
    latestMetadata.current = updated;
    setMetadata(updated);
    saveZineLocally(updated, uid);
    if (user && updated.userId === uid) {
      issuePersistence.saveNow(updated).catch(() => {});
      saveZineToProfile(
        uid,
        updated.userHandle || profile?.handle || 'subject_01',
        updated.userAvatar || profile?.photoURL,
        updated.content,
        updated.tone,
        updated.coverImageUrl || undefined,
        updated.isDeepThinking,
        {
          existing: updated,
          existingId: updated.id,
          lifecycleState: updated.lifecycleState,
        }
      ).catch(() => {});
    }
    setRevisionNotice(
      `Restyled ${restyledCount} stand-in ${restyledCount === 1 ? 'plate' : 'plates'} with Foundry "${preset.name}".`
    );
  };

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
      let forkDraft = createForkedZineDraft(metadata, {
        uid,
        userHandle: profile?.handle || metadata.userHandle,
      });
      if (isOmniLoop) {
        forkDraft = applyAllPassportOverridesToZine(
          forkDraft,
          dollPassportOverrides,
          metadata.slug || metadata.id || 'omni'
        );
      }
      const forked = await saveCompleteIssue(forkDraft);
      setMetadata(forked);
      stageOpenIssueInStudio(forked);
      setRevisionNotice(`Forked work created: ${forked.title} — ready to edit or republish with attribution.`);
    } catch (error) { setRevisionNotice(error instanceof Error ? error.message : 'Could not save forked work.'); }
  };

  const handleAnchorProvocation = () => {
    const now = Date.now();
    const provocationText = resolveEditionProvocation({
      ...metadata.content,
      title: metadata.title,
    });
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
      label: `Provocation · ${metadata.title}`,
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
    if (structuredEditingTarget === null) return;

    if (structuredEditingTarget === 'cover') {
      const nextTitle = updatedPage.headline?.trim() || metadata.title;
      const nextCoverPrompt = updatedPage.imagePrompt?.trim() || metadata.coverImagePrompt || metadata.content.coverImagePrompt;
      const nextCoverImage = updatedPage.originalMediaUrl || metadata.coverImageUrl || metadata.content.coverMediaUrl;
      const nextContent: ZineContent = {
        ...metadata.content,
        title: nextTitle,
        coverImagePrompt: nextCoverPrompt,
        ...(nextCoverImage ? { coverMediaUrl: nextCoverImage } : {}),
        oracular_mirror: updatedPage.subhead ?? metadata.content.oracular_mirror,
        expanded_reflection: updatedPage.bodyCopy ?? metadata.content.expanded_reflection,
        coverConditioningReferences: updatedPage.references,
        coverPromptHistory: updatedPage.promptHistory ?? metadata.content.coverPromptHistory,
        ...(updatedPage.treatmentOverride !== undefined
          ? { activeTreatment: updatedPage.treatmentOverride }
          : {}),
        ...(metadata.content.editorialDocument && nextCoverImage
          ? {
              editorialDocument: {
                ...metadata.content.editorialDocument,
                cover: {
                  ...metadata.content.editorialDocument.cover,
                  sourceAssetUrl: nextCoverImage,
                  isUserSelectedFacade:
                    metadata.content.editorialDocument.cover?.isUserSelectedFacade ?? true,
                },
              },
            }
          : {}),
        semioticTouchpoints,
        celestialCalibration,
      };
      const nextMeta: ZineMetadata = {
        ...metadata,
        title: nextTitle,
        coverImagePrompt: nextCoverPrompt,
        ...(nextCoverImage ? { coverImageUrl: nextCoverImage } : {}),
        content: nextContent,
      };
      setMetadata(nextMeta);
      persistUpdatedPlateMetadata(nextMeta);
      await saveCheckpoint(note, nextContent);
      return;
    }

    if (structuredEditingTarget === 'screenwrite') {
      const currentSw = metadata.content.screenwritePlate || screenwritePlate;
      const updatedSw = {
        ...currentSw,
        sceneHeading: updatedPage.headline?.trim() || currentSw.sceneHeading,
        setting: updatedPage.subhead ?? currentSw.setting,
        action: updatedPage.bodyCopy ?? currentSw.action,
        visualPrompt: updatedPage.imagePrompt?.trim() || currentSw.visualPrompt,
        ...(updatedPage.originalMediaUrl ? { imageUrl: updatedPage.originalMediaUrl } : {}),
        references: updatedPage.references,
        translationMode: updatedPage.translationMode,
        promptHistory: updatedPage.promptHistory ?? currentSw.promptHistory,
      };
      const nextContent: ZineContent = {
        ...metadata.content,
        screenwritePlate: updatedSw,
        semioticTouchpoints,
        celestialCalibration,
        conclusionPlate,
      };
      const nextMeta: ZineMetadata = { ...metadata, content: nextContent };
      setMetadata(nextMeta);
      persistUpdatedPlateMetadata(nextMeta);
      await saveCheckpoint(note, nextContent);
      return;
    }

    const pages = [...metadata.content.pages];
    pages[structuredEditingTarget] = updatedPage;
    const content = { ...metadata.content, pages, semioticTouchpoints, celestialCalibration };
    const nextMeta: ZineMetadata = { ...metadata, content };
    setMetadata(nextMeta);
    persistUpdatedPlateMetadata(nextMeta);
    await saveCheckpoint(note, content);
  };
  const handleSaveScreenwritePlate = async (updatedScreenwrite: typeof screenwritePlate, note: string) => {
    const content = { ...metadata.content, screenwritePlate: updatedScreenwrite, semioticTouchpoints, celestialCalibration, conclusionPlate };
    setMetadata(previous => ({ ...previous, content }));
    await saveCheckpoint(note, content);
  };

  const persistUpdatedPlateMetadata = (nextMeta: ZineMetadata) => {
    latestMetadata.current = nextMeta;
    saveZineLocally(nextMeta, uid);
    if (user && nextMeta.userId === uid) {
      issuePersistence.saveNow(nextMeta).catch(() => {});
    }
  };

  const handlePlatePromptUpdated = (
    target: 'cover' | 'screenwrite' | number,
    nextPrompt: string
  ) => {
    const trimmed = nextPrompt.trim();
    if (!trimmed) return;
    setMetadata((prev) => {
      let nextMeta: ZineMetadata;
      if (target === 'cover') {
        nextMeta = {
          ...prev,
          coverImagePrompt: trimmed,
          content: {
            ...prev.content,
            coverImagePrompt: trimmed,
          },
        };
      } else if (target === 'screenwrite') {
        const currentSw = prev.content.screenwritePlate || screenwritePlate;
        nextMeta = {
          ...prev,
          content: {
            ...prev.content,
            screenwritePlate: {
              ...currentSw,
              visualPrompt: trimmed,
            },
          },
        };
      } else {
        const nextPages = [...prev.content.pages];
        if (nextPages[target]) {
          nextPages[target] = {
            ...nextPages[target],
            imagePrompt: trimmed,
          };
        }
        nextMeta = {
          ...prev,
          content: {
            ...prev.content,
            pages: nextPages,
          },
        };
      }
      persistUpdatedPlateMetadata(nextMeta);
      return nextMeta;
    });
  };

  const handlePlateTailorUpdated = (
    target: 'cover' | 'screenwrite' | number,
    updates: {
      prompt: string;
      headline?: string;
      subhead?: string;
      bodyCopy?: string;
      references?: PlateReference[];
      treatmentOverride?: TreatmentRecipe | null;
      promptHistory: PlatePromptVersion[];
    }
  ) => {
    const trimmedPrompt = updates.prompt.trim();
    if (!trimmedPrompt) return;
    setMetadata((prev) => {
      let nextMeta: ZineMetadata;
      if (target === 'cover') {
        const nextTitle = updates.headline?.trim() || prev.title;
        nextMeta = {
          ...prev,
          title: nextTitle,
          coverImagePrompt: trimmedPrompt,
          content: {
            ...prev.content,
            title: nextTitle,
            coverImagePrompt: trimmedPrompt,
            ...(updates.subhead !== undefined ? { oracular_mirror: updates.subhead } : {}),
            ...(updates.bodyCopy !== undefined ? { expanded_reflection: updates.bodyCopy } : {}),
            ...(updates.references !== undefined
              ? { coverConditioningReferences: updates.references }
              : {}),
            ...(updates.treatmentOverride !== undefined
              ? { activeTreatment: updates.treatmentOverride }
              : {}),
            coverPromptHistory: updates.promptHistory,
          },
        };
      } else if (target === 'screenwrite') {
        const currentSw = prev.content.screenwritePlate || screenwritePlate;
        nextMeta = {
          ...prev,
          content: {
            ...prev.content,
            screenwritePlate: {
              ...currentSw,
              visualPrompt: trimmedPrompt,
              ...(updates.headline?.trim() ? { sceneHeading: updates.headline.trim() } : {}),
              ...(updates.subhead !== undefined ? { setting: updates.subhead } : {}),
              ...(updates.bodyCopy !== undefined ? { action: updates.bodyCopy } : {}),
              ...(updates.references !== undefined ? { references: updates.references } : {}),
              promptHistory: updates.promptHistory,
            },
          },
        };
      } else {
        const nextPages = [...prev.content.pages];
        if (nextPages[target]) {
          nextPages[target] = {
            ...nextPages[target],
            imagePrompt: trimmedPrompt,
            ...(updates.headline !== undefined ? { headline: updates.headline } : {}),
            ...(updates.subhead !== undefined ? { subhead: updates.subhead } : {}),
            ...(updates.bodyCopy !== undefined ? { bodyCopy: updates.bodyCopy } : {}),
            ...(updates.references !== undefined ? { references: updates.references } : {}),
            ...(updates.treatmentOverride !== undefined
              ? { imageTreatmentOverride: updates.treatmentOverride }
              : {}),
            promptHistory: updates.promptHistory,
          };
        }
        nextMeta = {
          ...prev,
          content: {
            ...prev.content,
            pages: nextPages,
          },
        };
      }
      persistUpdatedPlateMetadata(nextMeta);
      return nextMeta;
    });
  };

  const handlePlateImageUpdated = (
    target: 'cover' | 'screenwrite' | number,
    newImageUrl: string
  ) => {
    if (!newImageUrl) return;
    setMetadata((prev) => {
      let nextMeta: ZineMetadata;
      if (target === 'cover') {
        nextMeta = {
          ...prev,
          coverImageUrl: newImageUrl,
          content: {
            ...prev.content,
            coverMediaUrl: newImageUrl,
            ...(prev.content.editorialDocument
              ? {
                  editorialDocument: {
                    ...prev.content.editorialDocument,
                    cover: {
                      ...prev.content.editorialDocument.cover,
                      sourceAssetUrl: newImageUrl,
                      isUserSelectedFacade:
                        prev.content.editorialDocument.cover?.isUserSelectedFacade ?? true,
                    },
                  },
                }
              : {}),
          },
        };
      } else if (target === 'screenwrite') {
        const currentSw = prev.content.screenwritePlate || screenwritePlate;
        nextMeta = {
          ...prev,
          content: {
            ...prev.content,
            screenwritePlate: {
              ...currentSw,
              imageUrl: newImageUrl,
            },
          },
        };
      } else {
        const nextPages = [...prev.content.pages];
        if (nextPages[target]) {
          nextPages[target] = {
            ...nextPages[target],
            originalMediaUrl: newImageUrl,
            imageUrl: newImageUrl,
          } as ZinePage;
        }
        const nextEditorialPlates = prev.content.editorialDocument?.plates
          ? prev.content.editorialDocument.plates.map((pl, idx) =>
              idx === target ? { ...pl, imageUrl: newImageUrl } : pl
            )
          : undefined;
        nextMeta = {
          ...prev,
          content: {
            ...prev.content,
            pages: nextPages,
            ...(prev.content.editorialDocument && nextEditorialPlates
              ? {
                  editorialDocument: {
                    ...prev.content.editorialDocument,
                    plates: nextEditorialPlates,
                  },
                }
              : {}),
          },
        };
      }
      persistUpdatedPlateMetadata(nextMeta);
      return nextMeta;
    });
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

      let nextMeta: ZineMetadata;
      if (target === 'cover') {
        nextMeta = {
          ...prev,
          coverImageUrl: newImageUrl,
          content: {
            ...prev.content,
            coverMediaUrl: newImageUrl,
            assetProvenance: nextProvenance,
          },
        };
      } else if (target === 'screenwrite') {
        const currentSw = prev.content.screenwritePlate || screenwritePlate;
        nextMeta = {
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
      } else {
        const nextPages = [...prev.content.pages];
        if (nextPages[target]) {
          nextPages[target] = {
            ...nextPages[target],
            originalMediaUrl: newImageUrl,
            imageUrl: newImageUrl,
            imageTreatmentOverride: imageOverride ?? nextPages[target].imageTreatmentOverride,
            lastProvenanceId: record.id,
          } as ZinePage;
        }
        nextMeta = {
          ...prev,
          content: {
            ...prev.content,
            pages: nextPages,
            assetProvenance: nextProvenance,
          },
        };
      }
      persistUpdatedPlateMetadata(nextMeta);
      return nextMeta;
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

  const handleUpdateEditorialCalibration = (
    nextCalibration: EditorialCalibrationRecord,
    note?: string
  ) => {
    const updatedContent: ZineContent = {
      ...metadata.content,
      editorialCalibration: nextCalibration,
      semioticTouchpoints,
      screenwritePlate,
      conclusionPlate,
    };
    const { updatedZine, revisions, writeResult } = saveLocalZineRevisionCheckpoint(
      metadata.id,
      note || `Updated Editorial Calibration (${nextCalibration.selectedDirectionId})`,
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
    if (note) {
      setRevisionNotice(
        writeResult.ok
          ? note
          : `Storage failure (${writeResult.error?.reason || 'write_failed'}): previous calibration retained.`
      );
    }
  };

  const handlePromoteCalibrationToTailor = (record: EditorialCalibrationRecord) => {
    const active = record.workingDirections[record.selectedDirectionId];
    const displayFont = active.typography.display;
    const mappedTypography: EditorialPresentation['typography'] =
      displayFont.fontId === 'plus-jakarta-sans' || displayFont.fontId === 'dm-sans' || displayFont.fontId === 'syne'
        ? 'atelier-sans'
        : displayFont.fontId === 'jetbrains-mono' || displayFont.fontId === 'space-mono'
          ? 'archival-mono'
          : displayFont.fontId === 'newsreader' || displayFont.fontId === 'source-serif-4' || displayFont.fontId === 'fraunces'
            ? 'book-serif'
            : 'editorial-serif';
    saveTailorPresentationDefault(
      {
        ...activePresentation,
        typography: mappedTypography,
        titleColor: active.colors.ink.hex,
        titleLineHeight: active.typography.display.leading,
      },
      uid || 'ghost_user'
    );
    handleUpdateEditorialCalibration(
      record,
      `Promoted ${active.label} typography & ink token to Tailor House Style`
    );
  };

  const handleUpdateMarketResearchPlate = (updatedMarket: MarketResearchBriefPlate) => {
    const updatedContent: ZineContent = {
      ...metadata.content,
      marketResearchPlate: updatedMarket,
      semioticTouchpoints,
      screenwritePlate,
      conclusionPlate,
    };
    const { updatedZine, revisions, writeResult } = saveLocalZineRevisionCheckpoint(
      metadata.id,
      `Updated Market & Competitor Research Brief (${updatedMarket.subject})`,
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
        ? `Updated Market & Competitor Brief for ${updatedMarket.subject}`
        : `Storage failure (${writeResult.error?.reason || 'write_failed'}): previous saved state retained.`
    );
  };

  const handleToggleMarketResearchIncluded = (included: boolean) => {
    if (!metadata.content.marketResearchPlate) return;
    handleUpdateMarketResearchPlate({
      ...metadata.content.marketResearchPlate,
      includedInPublication: Boolean(included),
    });
  };

  const handleGenerateOnDemandMarketBrief = async (subject: string) => {
    const clean = subject.trim();
    if (!clean) return;
    setIsGeneratingMarketBrief(true);
    setMarketBriefError(null);
    try {
      const freshPlate = await requestMarketResearchBrief({
        subject: clean,
        context: metadata.title,
        tone: metadata.tone,
      });
      handleUpdateMarketResearchPlate(freshPlate);
    } catch (err: any) {
      setMarketBriefError(
        err instanceof Error ? err.message : 'Unable to compile live market brief.'
      );
    } finally {
      setIsGeneratingMarketBrief(false);
    }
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

  const handleAttachLinkedEditCards = (
    incomingCards: ZineLinkedEditCard[],
    options: { syncPrimaryTouchpointObject: boolean }
  ) => {
    const { updatedZine, addedCount, updatedCount } = mergeLinkedEditCardsIntoZine(
      {
        ...metadata,
        content: {
          ...metadata.content,
          semioticTouchpoints,
          celestialCalibration,
          screenwritePlate,
          conclusionPlate,
        },
      },
      incomingCards,
      options
    );
    const { updatedZine: checkpointed, revisions, writeResult } = saveLocalZineRevisionCheckpoint(
      metadata.id,
      `Linked ${incomingCards.length} Touchpoint / Commerce Card${incomingCards.length === 1 ? '' : 's'} from The Edit`,
      updatedZine.content,
      metadata.lifecycleState || 'composing',
      uid
    );
    setRevisionHistory(revisions);
    const nextZine = checkpointed || updatedZine;
    setMetadata(nextZine);
    void saveCompleteIssue(nextZine).catch(() => {});
    const totalTouched = addedCount + updatedCount;
    setRevisionNotice(
      writeResult.ok
        ? `Linked ${totalTouched} ${totalTouched === 1 ? 'card' : 'cards'} from The Edit${
            options.syncPrimaryTouchpointObject ? ' & synced Yellow Touchpoint slot' : ''
          }`
        : `Storage failure (${writeResult.error?.reason || 'write_failed'}): previous saved state retained.`
    );
  };

  const handleRemoveLinkedEditCard = (cardId: string) => {
    const updatedZine = removeLinkedEditCardFromZine(
      {
        ...metadata,
        content: {
          ...metadata.content,
          semioticTouchpoints,
          celestialCalibration,
          screenwritePlate,
          conclusionPlate,
        },
      },
      cardId
    );
    const { updatedZine: checkpointed, revisions } = saveLocalZineRevisionCheckpoint(
      metadata.id,
      'Unlinked Touchpoint / Commerce Card from The Edit',
      updatedZine.content,
      metadata.lifecycleState || 'composing',
      uid
    );
    setRevisionHistory(revisions);
    const nextZine = checkpointed || updatedZine;
    setMetadata(nextZine);
    void saveCompleteIssue(nextZine).catch(() => {});
    setRevisionNotice('Removed linked card from this Zine');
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

  const continuumBridgeLineage = useMemo(
    () => resolveZineContinuumBridge(metadata),
    [metadata]
  );

  const handleStageToContinuumBeforeContinuing = () => {
    if (onStageContinuumBridge) {
      onStageContinuumBridge(metadata);
      return;
    }
    handleTriggerContinuum();
  };

  const handleTriggerContinuum = () => {
    const uniqueProvocation = resolveEditionProvocation({
      ...metadata.content,
      title: metadata.title,
    });
    const followUp = buildContinuumFollowUpPrompt(
      metadata.title,
      metadata.content.structuralConclusion || metadata.content.oracular_mirror,
      metadata.content.seedPrompt,
      uniqueProvocation
    );
    if (onBeginContinuum) {
      onBeginContinuum(followUp, metadata.tone);
    }
  };

  const handleSaveArchivistOracleSynthesis = (synthesis: AttractionCuriositySynthesis) => {
    const existingSyntheses = Array.isArray(metadata.content.archivistOracleSyntheses)
      ? metadata.content.archivistOracleSyntheses.filter((s) => s.id !== synthesis.id)
      : [];
    const dispatch = synthesisToContinuumDispatch(synthesis);
    const existingDispatches = Array.isArray(metadata.content.continuumDispatches)
      ? metadata.content.continuumDispatches.filter((d) => d.id !== dispatch.id)
      : [];

    const updatedZine: ZineMetadata = {
      ...metadata,
      content: {
        ...metadata.content,
        archivistOracleSyntheses: [synthesis, ...existingSyntheses].slice(0, 12),
        continuumDispatches: [dispatch, ...existingDispatches].slice(0, 12),
      },
    };
    const ownerKey = metadata.userId || profile?.uid || 'ghost_user';
    setMetadata(updatedZine);
    saveZineLocally(updatedZine, ownerKey);
    saveZineToProfile(
      uid,
      updatedZine.userHandle || profile?.handle || 'subject_01',
      updatedZine.userAvatar || profile?.photoURL,
      updatedZine.content,
      updatedZine.tone,
      updatedZine.id,
      updatedZine.isDeepThinking
    ).catch(() => {});
    setRevisionNotice('Saved Archivist × Oracle attraction vectors to Continuum lineage');
  };

  return (
    <div
      className="w-full min-h-screen pb-48 bg-nous-base text-nous-text relative"
      style={{
        ...(activeCustomFont ? { fontFamily: `"${activeCustomFont}", var(--font-serif), serif` } : {}),
        ...(issueCalibrationCssVars as React.CSSProperties | undefined),
      }}
    >
      {issuePersistence.error && <p role="alert">{issuePersistence.error}</p>}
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

      {/* Structured Plate Editor Modal (Cover, Act, and Screenwrite Plates) */}
      {structuredEditingTarget !== null && (() => {
        const modalPage: ZinePage =
          structuredEditingTarget === 'cover'
            ? {
                pageNumber: 0,
                headline: metadata.title,
                subhead: metadata.content.oracular_mirror || '',
                bodyCopy: metadata.content.expanded_reflection || '',
                imagePrompt:
                  metadata.coverImagePrompt ||
                  metadata.content.coverImagePrompt ||
                  metadata.content.pages[0]?.imagePrompt ||
                  metadata.title,
                originalMediaUrl:
                  metadata.coverImageUrl ||
                  metadata.content.coverMediaUrl ||
                  metadata.content.pages[0]?.originalMediaUrl ||
                  '',
                layoutType: 'full-bleed-image',
                references: metadata.content.coverConditioningReferences || [],
                translationMode:
                  metadata.content.coverConditioningReferences &&
                  metadata.content.coverConditioningReferences.length > 0
                    ? 'translation'
                    : 'interpretation',
                treatmentOverride: metadata.content.activeTreatment || null,
                studioPlateBinding: metadata.content.studioPlateBindings?.find(
                  (b) => b.slot === 'cover'
                ),
                promptHistory: metadata.content.coverPromptHistory,
              }
            : structuredEditingTarget === 'screenwrite'
              ? {
                  pageNumber: 0,
                  headline: screenwritePlate.sceneHeading,
                  subhead: screenwritePlate.setting || '',
                  bodyCopy: screenwritePlate.action || '',
                  imagePrompt: screenwritePlate.visualPrompt || screenwritePlate.sceneHeading,
                  originalMediaUrl: screenwritePlate.imageUrl || '',
                  layoutType: 'minimal-script',
                  references:
                    screenwritePlate.references ||
                    metadata.content.coverConditioningReferences ||
                    [],
                  translationMode:
                    screenwritePlate.translationMode ||
                    ((screenwritePlate.references?.length || 0) > 0
                      ? 'translation'
                      : 'interpretation'),
                  treatmentOverride: metadata.content.activeTreatment || null,
                  promptHistory: screenwritePlate.promptHistory,
                }
              : metadata.content.pages[structuredEditingTarget];

        if (!modalPage) return null;

        return (
          <StructuredPlateEditorModal
            key={String(structuredEditingTarget)}
            isOpen={structuredEditingTarget !== null}
            onClose={() => setStructuredEditingTarget(null)}
            page={modalPage}
            pageIndex={typeof structuredEditingTarget === 'number' ? structuredEditingTarget : 0}
            plateKey={
              structuredEditingTarget === 'cover'
                ? 'cover'
                : structuredEditingTarget === 'screenwrite'
                  ? 'screenwrite'
                  : `plate_${modalPage.pageNumber || structuredEditingTarget + 1}`
            }
            plateBadgeLabel={
              structuredEditingTarget === 'cover'
                ? 'COVER PLATE'
                : structuredEditingTarget === 'screenwrite'
                  ? 'SCREENWRITE PLATE'
                  : undefined
            }
            bodyCopyLabel={
              structuredEditingTarget === 'cover'
                ? 'Cover Reflection / Lead Write-Up'
                : structuredEditingTarget === 'screenwrite'
                  ? 'Stage Action & Blocking'
                  : undefined
            }
            zineId={metadata.id}
            zineTitle={metadata.title}
            zineSeedPrompt={metadata.content.seedPrompt || metadata.content.oracular_mirror}
            zineTreatment={metadata.content.activeTreatment || accountDefaultTreatment || null}
            onSavePage={handleStructuredSavePage}
          />
        );
      })()}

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

      {/* SLIM EDITION / WORKBENCH HEADER BAR */}
      <div className="no-print sticky top-[calc(56px+env(safe-area-inset-top,0px))] sm:top-[98px] z-20 px-2.5 sm:px-4 md:px-12 pt-2 pointer-events-none transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] [[data-mimi-nav-hidden='true']_&]:-translate-y-[50px] sm:[[data-mimi-nav-hidden='true']_&]:-translate-y-[88px]">
        <div
          data-title-bar-layout={titleBarLayout}
          className={`zine-title-bar ${
            !isReadingMode && titleBarLayout === 'expanded' ? 'max-w-6xl' : 'max-w-5xl'
          } mx-auto pointer-events-auto rounded-2xl bg-[#F9F8F6]/95 dark:bg-nous-surface/95 backdrop-blur-xl border border-nous-border shadow-xs`}
        >
          {/* Primary Quiet Row */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 ${
              isReadingMode || titleBarLayout === 'compact'
                ? 'px-3 sm:px-4 py-2'
                : titleBarLayout === 'expanded'
                ? 'px-3 sm:px-5 py-2.5'
                : 'px-3 sm:px-4 py-2'
            }`}
          >
            {/* Left: Studio Return + Issue Numeral */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onReset}
                aria-label="Return to Studio"
                className="min-h-[38px] sm:min-h-0 flex items-center gap-1 px-2 py-1 rounded-lg font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-nous-text hover:text-[#5C3A52] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ChevronLeft size={14} />
                <span>Studio</span>
              </button>

              <span className="hidden sm:inline-block h-3.5 w-px bg-nous-border" />

              <span
                data-testid="mobile-compact-issue-header"
                className="hidden sm:inline-block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle whitespace-nowrap tabular-nums"
              >
                NO.{metadata.content.coverComposite?.issueNumeral || '01'}
              </span>

              {isReadingMode && metadata.title && (
                <>
                  <span className="hidden lg:inline-block text-nous-border text-xs">·</span>
                  <span className="hidden lg:inline-block truncate max-w-[220px] font-serif italic text-[13px] text-nous-subtle">
                    {metadata.title}
                  </span>
                </>
              )}
            </div>

            {/* Center: Edition vs Workbench Mode Switch */}
            <div
              role="tablist"
              aria-label="Zine view mode"
              className="inline-flex items-center rounded-xl border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-0.5 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={editionViewMode === 'edition'}
                data-testid="zine-mode-edition"
                onClick={() => {
                  setEditionViewMode('edition');
                  setShowSectionsMenu(false);
                }}
                className={`min-h-[34px] sm:min-h-0 px-3 sm:px-3.5 py-1 rounded-lg font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                  editionViewMode === 'edition'
                    ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Edition
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={editionViewMode === 'workbench'}
                data-testid="zine-mode-workbench"
                onClick={() => setEditionViewMode('workbench')}
                className={`min-h-[34px] sm:min-h-0 px-3 sm:px-3.5 py-1 rounded-lg font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  editionViewMode === 'workbench'
                    ? 'bg-[#5C3A52] text-white font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                <span>Workbench</span>
                {editionViewMode !== 'workbench' && pendingProofBadgeCount > 0 && (
                  <span
                    data-testid="workbench-pending-proof-badge"
                    title={`${pendingProofBadgeCount} plate(s) ready to proof in Workbench`}
                    className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-[#5C3A52]/15 text-[#5C3A52] dark:bg-[#D5AECA]/20 dark:text-[#D5AECA] font-mono text-[9px] font-bold tabular-nums leading-none"
                  >
                    {pendingProofBadgeCount}
                  </span>
                )}
              </button>
            </div>

            {/* Right: Workbench Typography Controls + Save & Share Actions */}
            <div className="flex items-center flex-wrap justify-end gap-1.5 shrink-0">
              {!isReadingMode && titleBarLayout === 'compact' && (
                <div
                  data-testid="studio-title-bar-compact-controls"
                  className="flex items-center gap-1.5 shrink-0"
                >
                  <ZineFontPairingSelector
                    value={activePresentationTokens.fonts.pairingId}
                    presentation={activePresentation}
                    onChange={(nextPairing: ZineFontPairingId) =>
                      handleNonDestructiveRestyle(
                        applyFontPairing(activePresentation, nextPairing)
                      )
                    }
                    onApplyCustomPreset={(preset: CustomEditorialPreset) =>
                      handleNonDestructiveRestyle(
                        applyCustomEditorialPreset(activePresentation, preset, {
                          source: 'studio-override',
                        })
                      )
                    }
                    variant="workspace"
                    align="right"
                    hapticsEnabled={activePresentationTokens.hapticsEnabled}
                  />
                  <ZineFontStyleSelector
                    value={editorialTypographyToFontStyle(activePresentation.typography)}
                    onChange={(nextStyle: ZineFontStyle) =>
                      handleNonDestructiveRestyle({
                        ...activePresentation,
                        typography: fontStyleToEditorialTypography(nextStyle),
                        fontPairing: undefined,
                        customFontPairing: undefined,
                      })
                    }
                    variant="workspace"
                    align="right"
                    hapticsEnabled={activePresentationTokens.hapticsEnabled}
                  />
                  <ZineTitleColorPicker
                    value={activePresentationTokens.optical.titleColor}
                    onChange={(nextColor?: string) =>
                      handleNonDestructiveRestyle({
                        ...activePresentation,
                        titleColor: nextColor,
                      })
                    }
                    variant="workspace"
                    align="right"
                    hapticsEnabled={activePresentationTokens.hapticsEnabled}
                  />
                </div>
              )}

              {!isReadingMode && (
                <ZineTitleBarLayoutSwitcher
                  value={titleBarLayout}
                  onChange={handleTitleBarLayoutChange}
                  variant="workspace"
                  hapticsEnabled={activePresentationTokens.hapticsEnabled}
                />
              )}

              {liveSyncState.isLive && liveSyncState.hasPendingUpdates && (
                <button
                  type="button"
                  data-testid="update-live-edition-btn"
                  disabled={isUpdatingLiveEdition}
                  onClick={() => void handleUpdateLiveEdition()}
                  title={
                    liveSyncState.visibility === 'public'
                      ? 'Push your latest cover, plate, and text edits live to Proscenium'
                      : 'Push your latest edits to your live searchable /s/ link'
                  }
                  className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 rounded-xl border border-[#0D7A53] bg-[#0D7A53] hover:bg-[#0A6444] text-white font-mono text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {isUpdatingLiveEdition ? (
                    <Loader2 size={11} className="animate-spin" />
                  ) : (
                    <RefreshCw size={11} />
                  )}
                  <span className="hidden md:inline">
                    {isUpdatingLiveEdition ? 'Updating…' : 'Update Live'}
                  </span>
                  <span className="md:hidden">
                    {isUpdatingLiveEdition ? 'Updating…' : 'Sync'}
                  </span>
                </button>
              )}

              <button
                type="button"
                data-testid="zine-header-summary-toggle"
                aria-expanded={isExecutiveSummaryOpen}
                aria-controls="zine-executive-summary-drawer"
                onClick={() => setIsExecutiveSummaryOpen((prev) => !prev)}
                title="Expand quick executive summary of this zine construct"
                className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-xl border font-mono text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  isExecutiveSummaryOpen
                    ? 'border-[#5C3A52] bg-[#5C3A52] text-white'
                    : 'border-nous-border bg-white/80 dark:bg-zinc-900/70 text-nous-text hover:border-[#5C3A52] hover:text-[#5C3A52]'
                }`}
              >
                <FileText size={12} />
                <span>Summary</span>
                <ChevronDown
                  size={11}
                  className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isExecutiveSummaryOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <button
                type="button"
                data-testid="zine-header-save-pocket"
                onClick={handleBookmarkIssue}
                aria-pressed={isSavedToPocket}
                className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-xl border font-mono text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  isSavedToPocket
                    ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                    : 'border-nous-border bg-white/80 dark:bg-zinc-900/70 text-nous-text hover:border-[#0D7A53] hover:text-[#0D7A53]'
                }`}
              >
                {isSavedToPocket ? <Check size={12} /> : <Bookmark size={12} />}
                <span className="hidden sm:inline">
                  {isSavedToPocket ? 'Saved' : 'Save'}
                </span>
              </button>

              <button
                type="button"
                data-testid="zine-header-outputs-btn"
                onClick={() => setShowOutputsSheet(true)}
                title="Share link, publish to Proscenium, or export monograph"
                className="min-h-[38px] sm:min-h-0 px-3.5 sm:px-4 py-1.5 rounded-xl bg-[#141413] hover:bg-[#5C3A52] dark:bg-[#F4F0E8] dark:text-[#141413] dark:hover:bg-white text-[#FAF8F5] font-mono text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Share2 size={12} />
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* Dedicated Title Typography Row (Workbench Mode Only — Keeps Edition Reading Calm Before Sharing) */}
          {!isReadingMode && titleBarLayout !== 'compact' && (
            <div
              data-testid="studio-title-bar-typography-row"
              className={`border-t border-nous-border/70 transition-all duration-150 ${
                titleBarLayout === 'expanded'
                  ? 'px-3 sm:px-5 py-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 xl:gap-0 xl:divide-x xl:divide-nous-border/70 items-start bg-white/55 dark:bg-zinc-950/35'
                  : 'px-2.5 sm:px-4 py-1.5 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2 bg-white/40 dark:bg-zinc-950/25'
              }`}
            >
              {titleBarLayout === 'expanded' ? (
                <>
                  <div
                    data-testid="title-bar-zone-typeface"
                    className="flex flex-col gap-1.5 xl:pr-4"
                  >
                    <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-nous-subtle select-none">
                      Typeface
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ZineTitlePresetButtons
                        activePresetId={detectActiveTitleTypographyPreset(activePresentation)}
                        onSelectPreset={(presetId: ZineTitlePresetId) =>
                          handleNonDestructiveRestyle(
                            applyTitleTypographyPreset(activePresentation, presetId)
                          )
                        }
                        variant="workspace"
                        hapticsEnabled={activePresentationTokens.hapticsEnabled}
                      />
                      <ZineFontPairingSelector
                        value={activePresentationTokens.fonts.pairingId}
                        presentation={activePresentation}
                        onChange={(nextPairing: ZineFontPairingId) =>
                          handleNonDestructiveRestyle(
                            applyFontPairing(activePresentation, nextPairing)
                          )
                        }
                        onApplyCustomPreset={(preset: CustomEditorialPreset) =>
                          handleNonDestructiveRestyle(
                            applyCustomEditorialPreset(activePresentation, preset, {
                              source: 'studio-override',
                            })
                          )
                        }
                        variant="workspace"
                        align="left"
                        hapticsEnabled={activePresentationTokens.hapticsEnabled}
                      />
                      <ZineFontStyleSelector
                        value={editorialTypographyToFontStyle(activePresentation.typography)}
                        onChange={(nextStyle: ZineFontStyle) =>
                          handleNonDestructiveRestyle({
                            ...activePresentation,
                            typography: fontStyleToEditorialTypography(nextStyle),
                            fontPairing: undefined,
                            customFontPairing: undefined,
                          })
                        }
                        variant="workspace"
                        align="left"
                        hapticsEnabled={activePresentationTokens.hapticsEnabled}
                      />
                      <ZineTitleWeightSlider
                        value={activePresentationTokens.optical.titleFontWeight}
                        onChange={(nextWeight: number) =>
                          handleNonDestructiveRestyle({
                            ...activePresentation,
                            titleFontWeight: nextWeight,
                          })
                        }
                        variant="workspace"
                        hapticsEnabled={activePresentationTokens.hapticsEnabled}
                      />
                      <ZineTitleTransformToggle
                        value={activePresentationTokens.optical.titleTextTransform}
                        onChange={(nextTransform: ZineTitleTextTransform) =>
                          handleNonDestructiveRestyle({
                            ...activePresentation,
                            titleTextTransform: nextTransform,
                          })
                        }
                        variant="workspace"
                        hapticsEnabled={activePresentationTokens.hapticsEnabled}
                      />
                    </div>
                  </div>
                  <div
                    data-testid="title-bar-zone-rhythm"
                    className="flex flex-col gap-1.5 xl:px-4"
                  >
                    <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-nous-subtle select-none">
                      Rhythm &amp; Alignment
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ZineTitleTrackingSelector
                        value={activePresentationTokens.optical.titleTracking}
                        onChange={(nextTracking: ZineTitleTracking) =>
                          handleNonDestructiveRestyle({
                            ...activePresentation,
                            titleTracking: nextTracking,
                          })
                        }
                        variant="workspace"
                        align="left"
                        hapticsEnabled={activePresentationTokens.hapticsEnabled}
                      />
                      <ZineTitleLineHeightSlider
                        value={activePresentationTokens.optical.titleLineHeight}
                        onChange={(nextLineHeight: number) =>
                          handleNonDestructiveRestyle({
                            ...activePresentation,
                            titleLineHeight: nextLineHeight,
                          })
                        }
                        variant="workspace"
                        hapticsEnabled={activePresentationTokens.hapticsEnabled}
                      />
                      <ZineTitleAlignToggle
                        value={activePresentationTokens.optical.titleTextAlign}
                        onChange={(nextAlign: ZineTitleTextAlign) =>
                          handleNonDestructiveRestyle({
                            ...activePresentation,
                            titleTextAlign: nextAlign,
                          })
                        }
                        variant="workspace"
                        hapticsEnabled={activePresentationTokens.hapticsEnabled}
                      />
                    </div>
                  </div>
                  <div
                    data-testid="title-bar-zone-surface"
                    className="flex flex-col gap-1.5 md:col-span-2 xl:col-span-1 xl:pl-4"
                  >
                    <span className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-nous-subtle select-none">
                      Ink &amp; Elevation
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ZineTitleColorPicker
                        value={activePresentationTokens.optical.titleColor}
                        onChange={(nextColor?: string) =>
                          handleNonDestructiveRestyle({
                            ...activePresentation,
                            titleColor: nextColor,
                          })
                        }
                        variant="workspace"
                        align="right"
                        hapticsEnabled={activePresentationTokens.hapticsEnabled}
                      />
                      <ZineTitleShadowControl
                        intensity={activePresentationTokens.optical.titleShadowIntensity}
                        blur={activePresentationTokens.optical.titleShadowBlur}
                        onChange={(nextShadow) =>
                          handleNonDestructiveRestyle({
                            ...activePresentation,
                            titleShadowIntensity: nextShadow.intensity,
                            titleShadowBlur: nextShadow.blur,
                          })
                        }
                        titleColor={activePresentationTokens.optical.titleColor}
                        variant="workspace"
                        align="right"
                        hapticsEnabled={activePresentationTokens.hapticsEnabled}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle select-none">
                    Typography
                  </span>
                  <div className="flex items-center flex-wrap gap-1.5">
                    <ZineTitlePresetButtons
                      activePresetId={detectActiveTitleTypographyPreset(activePresentation)}
                      onSelectPreset={(presetId: ZineTitlePresetId) =>
                        handleNonDestructiveRestyle(
                          applyTitleTypographyPreset(activePresentation, presetId)
                        )
                      }
                      variant="workspace"
                      hapticsEnabled={activePresentationTokens.hapticsEnabled}
                    />
                    <ZineFontPairingSelector
                      value={activePresentationTokens.fonts.pairingId}
                      presentation={activePresentation}
                      onChange={(nextPairing: ZineFontPairingId) =>
                        handleNonDestructiveRestyle(
                          applyFontPairing(activePresentation, nextPairing)
                        )
                      }
                      onApplyCustomPreset={(preset: CustomEditorialPreset) =>
                        handleNonDestructiveRestyle(
                          applyCustomEditorialPreset(activePresentation, preset, {
                            source: 'studio-override',
                          })
                        )
                      }
                      variant="workspace"
                      align="right"
                      hapticsEnabled={activePresentationTokens.hapticsEnabled}
                    />
                    <ZineFontStyleSelector
                      value={editorialTypographyToFontStyle(activePresentation.typography)}
                      onChange={(nextStyle: ZineFontStyle) =>
                        handleNonDestructiveRestyle({
                          ...activePresentation,
                          typography: fontStyleToEditorialTypography(nextStyle),
                          fontPairing: undefined,
                          customFontPairing: undefined,
                        })
                      }
                      variant="workspace"
                      align="right"
                      hapticsEnabled={activePresentationTokens.hapticsEnabled}
                    />
                    <ZineTitleWeightSlider
                      value={activePresentationTokens.optical.titleFontWeight}
                      onChange={(nextWeight: number) =>
                        handleNonDestructiveRestyle({
                          ...activePresentation,
                          titleFontWeight: nextWeight,
                        })
                      }
                      variant="workspace"
                      hapticsEnabled={activePresentationTokens.hapticsEnabled}
                    />
                    <ZineTitleTransformToggle
                      value={activePresentationTokens.optical.titleTextTransform}
                      onChange={(nextTransform: ZineTitleTextTransform) =>
                        handleNonDestructiveRestyle({
                          ...activePresentation,
                          titleTextTransform: nextTransform,
                        })
                      }
                      variant="workspace"
                      hapticsEnabled={activePresentationTokens.hapticsEnabled}
                    />
                    <ZineTitleTrackingSelector
                      value={activePresentationTokens.optical.titleTracking}
                      onChange={(nextTracking: ZineTitleTracking) =>
                        handleNonDestructiveRestyle({
                          ...activePresentation,
                          titleTracking: nextTracking,
                        })
                      }
                      variant="workspace"
                      align="right"
                      hapticsEnabled={activePresentationTokens.hapticsEnabled}
                    />
                    <ZineTitleLineHeightSlider
                      value={activePresentationTokens.optical.titleLineHeight}
                      onChange={(nextLineHeight: number) =>
                        handleNonDestructiveRestyle({
                          ...activePresentation,
                          titleLineHeight: nextLineHeight,
                        })
                      }
                      variant="workspace"
                      hapticsEnabled={activePresentationTokens.hapticsEnabled}
                    />
                    <ZineTitleAlignToggle
                      value={activePresentationTokens.optical.titleTextAlign}
                      onChange={(nextAlign: ZineTitleTextAlign) =>
                        handleNonDestructiveRestyle({
                          ...activePresentation,
                          titleTextAlign: nextAlign,
                        })
                      }
                      variant="workspace"
                      hapticsEnabled={activePresentationTokens.hapticsEnabled}
                    />
                    <ZineTitleColorPicker
                      value={activePresentationTokens.optical.titleColor}
                      onChange={(nextColor?: string) =>
                        handleNonDestructiveRestyle({
                          ...activePresentation,
                          titleColor: nextColor,
                        })
                      }
                      variant="workspace"
                      align="right"
                      hapticsEnabled={activePresentationTokens.hapticsEnabled}
                    />
                    <ZineTitleShadowControl
                      intensity={activePresentationTokens.optical.titleShadowIntensity}
                      blur={activePresentationTokens.optical.titleShadowBlur}
                      onChange={(nextShadow) =>
                        handleNonDestructiveRestyle({
                          ...activePresentation,
                          titleShadowIntensity: nextShadow.intensity,
                          titleShadowBlur: nextShadow.blur,
                        })
                      }
                      titleColor={activePresentationTokens.optical.titleColor}
                      variant="workspace"
                      align="right"
                      hapticsEnabled={activePresentationTokens.hapticsEnabled}
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* Inline Zine Title Input with Live Character Counter & Validation Indicator */}
          {!isReadingMode && (
            <ZineTitleBarInput
              value={draftTitleText}
              committedValue={metadata.title}
              onChange={setDraftTitleText}
              onCommit={(nextTitle) =>
                handleUpdateZineTitle(nextTitle, draftSubtitleText, draftTitleStyle)
              }
              onRevert={() => setDraftTitleText(metadata.title)}
              headingFontFamily={activePresentationTokens.fonts.heading}
              headingFontClass={activePresentationTokens.fonts.headingClass}
              headingFontWeight={activePresentationTokens.optical.titleFontWeight}
              headingTextTransform={activePresentationTokens.optical.titleTextTransform}
              headingLetterSpacing={activePresentationTokens.optical.titleTrackingEm}
              headingLineHeight={activePresentationTokens.optical.titleLineHeight}
              headingTextAlign={activePresentationTokens.optical.titleTextAlign}
              headingColor={activePresentationTokens.optical.titleColor}
              headingTextShadow={activePresentationTokens.optical.titleTextShadow}
              hapticsEnabled={activePresentationTokens.hapticsEnabled}
            />
          )}

          {/* Secondary Workbench Navigation Strip (only visible in Workbench mode) */}
          {editionViewMode === 'workbench' && (
            <div
              data-testid="zine-workbench-nav-strip"
              className="border-t border-nous-border px-2.5 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 bg-white/60 dark:bg-zinc-950/40"
            >
              <div className="flex flex-wrap items-center gap-1">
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
                    className={`px-2.5 py-1 rounded-lg font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] transition-colors whitespace-nowrap cursor-pointer ${
                      readerTab === view.id
                        ? 'bg-nous-text text-nous-base'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {view.label}
                  </button>
                ))}

                {/* Sections Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowSectionsMenu((prev) => !prev)}
                    aria-expanded={showSectionsMenu}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
                      typeof readerTab === 'number' ||
                      ['cover', 'semiotic', 'biosemiotics', 'mirror', 'market', 'celestial', 'conclusion'].includes(
                        String(readerTab)
                      )
                        ? 'bg-[#5C3A52] text-white'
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
                        : readerTab === 'market'
                        ? 'Market Brief'
                        : readerTab === 'celestial'
                        ? 'Calibration'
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
                        className={`w-full text-left px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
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
                          className={`w-full text-left px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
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
                        className={`w-full text-left px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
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
                          className={`w-full text-left px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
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
                          className={`w-full text-left px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                            readerTab === 'mirror' ? 'bg-nous-text text-nous-base' : 'text-nous-text hover:bg-black/5'
                          }`}
                        >
                          Mirror Specimen
                        </button>
                      )}
                      {(metadata.content.marketResearchPlate || !isReadingMode) && (
                        <button
                          type="button"
                          onClick={() => {
                            setReaderTab('market');
                            setShowSectionsMenu(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                            readerTab === 'market' ? 'bg-[#0D7A53] text-white' : 'text-nous-text hover:bg-black/5'
                          }`}
                        >
                          {metadata.content.marketResearchPlate ? 'Market Brief' : '+ Market Brief'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setReaderTab('celestial');
                          setShowSectionsMenu(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                          readerTab === 'celestial' ? 'bg-nous-text text-nous-base' : 'text-nous-text hover:bg-black/5'
                        }`}
                      >
                        Editorial Calibration
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReaderTab('conclusion');
                          setShowSectionsMenu(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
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
                  className={`px-2 py-1 font-serif italic font-bold text-xs transition-colors cursor-pointer ${
                    fontSizeScale === 'large'
                      ? 'bg-[#5C3A52]/12 text-[#5C3A52]'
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
                  className={`px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                    activePresentation.readingMode === 'spread'
                      ? 'bg-[#141413] text-[#FAF8F5]'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {activePresentation.readingMode === 'spread' ? 'Spread' : 'Scroll'}
                </button>
                <button
                  type="button"
                  data-testid="workbench-archivist-oracle-btn"
                  onClick={() => setShowArchivistOracleModal(true)}
                  aria-label="Open The Archivist & The Oracle Salon"
                  title="The Archivist & The Oracle Salon"
                  className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    showArchivistOracleModal
                      ? 'bg-[#5C3A52] text-white'
                      : 'text-[#5C3A52] dark:text-[#D5AECA] hover:bg-[#5C3A52]/12'
                  }`}
                >
                  <AsterismIcon size={13} />
                </button>
                <button
                  type="button"
                  data-testid="workbench-trailer-btn"
                  onClick={() => setShowTrailerModal(true)}
                  title="Direct Cinematic Edition Trailer (Pro Atelier)"
                  className={`px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.12em] flex items-center gap-1.5 transition-colors cursor-pointer ${
                    showTrailerModal
                      ? 'bg-[#141413] text-[#FAF8F5]'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  <Film size={11} />
                  <span className="hidden sm:inline">Trailer</span>
                  <ProAtelierBadge
                    unlocked={hasAtelierAccess}
                    surface={showTrailerModal ? 'dark' : 'light'}
                    compact
                    className="hidden md:inline-flex"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setShowArtifactDrawer(true)}
                  title="Open Artifact Box"
                  className="px-2 py-1 font-mono text-[9.5px] uppercase tracking-[0.12em] text-nous-subtle hover:text-nous-text flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Box size={11} />
                  <span className="hidden sm:inline">Artifacts</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowRevisionDrawer(!showRevisionDrawer)}
                  className={`px-2 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] flex items-center gap-1 transition-colors cursor-pointer ${
                    showRevisionDrawer
                      ? 'bg-[#5C3A52] text-white'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  <History size={11} />
                  <span>Rev {metadata.revisionNumber || 1}</span>
                </button>
              </div>
            </div>
          )}

          {/* Bridged Version / Forked Continuum Lineage Strip */}
          {continuumBridgeLineage && (
            <div className="px-4 sm:px-6 pb-3">
              <BridgedVersionBadge
                lineage={continuumBridgeLineage}
                variant="workspace"
                onBridgeFurther={
                  onStageContinuumBridge || onBeginContinuum
                    ? handleStageToContinuumBeforeContinuing
                    : undefined
                }
              />
            </div>
          )}

          {/* Expandable Executive Summary Drawer */}
          <ZineExecutiveSummaryDrawer
            zine={metadata}
            isOpen={isExecutiveSummaryOpen}
            onClose={() => setIsExecutiveSummaryOpen(false)}
            onJumpToAct={(actIdx) => {
              if (activePresentation.readingMode === 'spread') {
                setSpreadPageCursor(actIdx + 1);
              } else {
                setReaderTab(actIdx);
              }
            }}
            variant="workspace"
          />
        </div>
      </div>

      {/* Floating Selection Bar for Scry Vectors, Quote Card Export, Pocket Saving & Sticky Notes */}
      <FloatingSelectionPin
        containerRef={zineContainerRef}
        onSaveToIdiolect={(quote) => handleSaveHighlightToIdiolect(quote)}
        onSaveToScry={(quote) => handleSaveHighlightToScry(quote)}
        onCreateQuoteCard={(quote) => setQuoteCardDraft(quote)}
        onSaveToPocket={(quote) => handleSaveHighlightToPocket(quote)}
        onPinQuote={(quote) =>
          openInlineComposer({
            targetQuote: quote,
            pageIndex: typeof readerTab === 'number' ? readerTab : undefined,
          })
        }
      />

      {/* UNIFIED ADD OR TOGGLE PLATES BAR */}
      <div className="no-print max-w-5xl mx-auto px-4 sm:px-6 md:px-12 pt-5 sm:pt-7 bg-[#F9F8F6] dark:bg-transparent">
        <nav
          aria-label="Issue plates and quick actions"
          data-testid="zine-unified-plates-bar"
          className="flex items-center justify-between gap-3 border-y border-stone-200/80 dark:border-stone-800 py-2.5 overflow-x-auto no-scrollbar"
        >
          <div className="flex items-center gap-1.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setReaderTab('continuum')}
              className={`whitespace-nowrap shrink-0 h-7 px-2.5 inline-flex items-center justify-center leading-none font-mono text-[10px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                readerTab === 'continuum'
                  ? 'border-[#141413] bg-[#141413] text-[#FAF8F5] dark:border-stone-100 dark:bg-stone-100 dark:text-stone-950'
                  : 'border-transparent text-stone-600 dark:text-stone-300 hover:border-stone-300 dark:hover:border-stone-700 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              Full Issue
            </button>

            {(metadata.content.marketResearchPlate || !isReadingMode) && (
              <div className="inline-flex items-center shrink-0">
                <button
                  type="button"
                  data-testid="unified-plate-market-btn"
                  onClick={() => setReaderTab('market')}
                  className={`whitespace-nowrap shrink-0 h-7 px-2.5 inline-flex items-center justify-center gap-1.5 leading-none font-mono text-[10px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                    readerTab === 'market'
                      ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                      : metadata.content.marketResearchPlate?.includedInPublication === false
                        ? 'border-dashed border-stone-300 dark:border-stone-700 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                        : 'border-transparent text-stone-700 dark:text-stone-200 hover:border-stone-300 dark:hover:border-stone-700'
                  }`}
                >
                  {metadata.content.marketResearchPlate ? (
                    <Globe size={11} aria-hidden="true" />
                  ) : (
                    <Plus size={11} aria-hidden="true" />
                  )}
                  <span>Market Brief</span>
                </button>
                {!isReadingMode && metadata.content.marketResearchPlate && (
                  <button
                    type="button"
                    data-testid="unified-plate-market-toggle"
                    onClick={() =>
                      handleToggleMarketResearchIncluded(
                        metadata.content.marketResearchPlate?.includedInPublication === false
                      )
                    }
                    title={
                      metadata.content.marketResearchPlate.includedInPublication === false
                        ? 'Include Market Brief in published issue'
                        : 'Hide Market Brief from published issue'
                    }
                    aria-label={
                      metadata.content.marketResearchPlate.includedInPublication === false
                        ? 'Include Market Brief in publication'
                        : 'Hide Market Brief from publication'
                    }
                    className="h-7 w-7 inline-flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 transition-colors cursor-pointer shrink-0"
                  >
                    {metadata.content.marketResearchPlate.includedInPublication === false ? (
                      <EyeOff size={12} aria-hidden="true" />
                    ) : (
                      <Eye size={12} aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            )}

            <div className="inline-flex items-center shrink-0">
              <button
                type="button"
                data-testid="unified-plate-celestial-btn"
                onClick={() => {
                  setReaderTab('celestial');
                }}
                className={`whitespace-nowrap shrink-0 h-7 px-2.5 inline-flex items-center justify-center gap-1.5 leading-none font-mono text-[10px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                  readerTab === 'celestial'
                    ? 'border-[#5C3A52] bg-[#5C3A52] text-white'
                    : 'border-transparent text-stone-700 dark:text-stone-200 hover:border-stone-300 dark:hover:border-stone-700'
                }`}
              >
                <span>Calibration</span>
              </button>
              {!isReadingMode && celestialCalibration.enabled !== false && (
                  <button
                    type="button"
                    data-testid="unified-plate-celestial-toggle"
                    onClick={() =>
                      handleToggleCelestialIncluded(
                        celestialCalibration.includedInPublication === false
                      )
                    }
                    title={
                      celestialCalibration.includedInPublication === false
                        ? 'Include Celestial Calibration in published issue'
                        : 'Hide Celestial Calibration from published issue'
                    }
                    aria-label={
                      celestialCalibration.includedInPublication === false
                        ? 'Include Celestial Calibration in publication'
                        : 'Hide Celestial Calibration from publication'
                    }
                    className="h-7 w-7 inline-flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 transition-colors cursor-pointer shrink-0"
                  >
                    {celestialCalibration.includedInPublication === false ? (
                      <EyeOff size={12} aria-hidden="true" />
                    ) : (
                      <Eye size={12} aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>

            {metadata.content.mirrorSpecimenPlate && (
              <button
                type="button"
                data-testid="unified-plate-mirror-btn"
                onClick={() => setReaderTab('mirror')}
                className={`whitespace-nowrap shrink-0 h-7 px-2.5 inline-flex items-center justify-center leading-none font-mono text-[10px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                  readerTab === 'mirror'
                    ? 'border-[#141413] bg-[#141413] text-[#FAF8F5] dark:border-stone-100 dark:bg-stone-100 dark:text-stone-950'
                    : 'border-transparent text-stone-600 dark:text-stone-300 hover:border-stone-300 dark:hover:border-stone-700 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                Mirror
              </button>
            )}

            {metadata.content.biosemioticsPlate && (
              <button
                type="button"
                data-testid="unified-plate-bio-btn"
                onClick={() => setReaderTab('biosemiotics')}
                className={`whitespace-nowrap shrink-0 h-7 px-2.5 inline-flex items-center justify-center leading-none font-mono text-[10px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                  readerTab === 'biosemiotics'
                    ? 'border-[#109E6C] bg-[#109E6C] text-white'
                    : 'border-transparent text-stone-600 dark:text-stone-300 hover:border-stone-300 dark:hover:border-stone-700 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                Biosemiotics
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="unified-quote-card-btn"
              onClick={() =>
                setQuoteCardDraft(
                  sanitizeEditorialCopy(
                    metadata.content.oracular_mirror ||
                      metadata.content.structuralConclusion ||
                      metadata.title
                  )
                )
              }
              className="whitespace-nowrap shrink-0 h-7 px-2.5 inline-flex items-center justify-center gap-1.5 leading-none font-mono text-[10px] uppercase tracking-[0.12em] border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:border-stone-900 dark:hover:border-stone-100 transition-colors cursor-pointer"
            >
              <Quote size={11} aria-hidden="true" />
              <span>Quote Card</span>
            </button>
            {!hasAtelierAccess && (
              <button
                type="button"
                data-testid="unified-compare-plans-btn"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent('mimi:open-patronage', { detail: { tab: 'plans' } })
                  )
                }
                className="whitespace-nowrap shrink-0 h-7 px-2.5 inline-flex items-center justify-center leading-none font-mono text-[10px] uppercase tracking-[0.12em] border border-[#0D7A53]/40 text-[#0D7A53] dark:text-emerald-400 hover:bg-[#0D7A53] hover:text-white transition-colors cursor-pointer"
              >
                Free vs Pro
              </button>
            )}
          </div>
        </nav>
      </div>

      <div
        ref={zineContainerRef}
        className="max-w-5xl mx-auto px-4 sm:px-6 md:px-12 pt-6 sm:pt-8 pb-28 space-y-14 sm:space-y-20 bg-[#F9F8F6] dark:bg-transparent"
      >

        {/* WORKBENCH AUTHORING BAR (Revealed only in Workbench mode) */}
        {editionViewMode === 'workbench' && (
        <section
          data-testid="revealed-output-actions"
          className="no-print flex border border-nous-border bg-white/85 dark:bg-zinc-900/60 px-3.5 sm:px-4 py-2.5 flex-wrap items-center justify-between gap-3"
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
            {liveSyncState.isLive && (
              <button
                type="button"
                data-testid="workbench-update-live-edition-btn"
                disabled={isUpdatingLiveEdition}
                onClick={() => void handleUpdateLiveEdition()}
                className={`px-3 py-1.5 border font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                  liveSyncState.hasPendingUpdates
                    ? 'border-[#0D7A53] bg-[#0D7A53] hover:bg-[#0A6444] text-white'
                    : 'border-[#0D7A53]/40 bg-white dark:bg-zinc-900 text-[#0D7A53] dark:text-emerald-300 hover:border-[#0D7A53]'
                }`}
              >
                {isUpdatingLiveEdition ? (
                  <Loader2 size={11} className="animate-spin" />
                ) : (
                  <RefreshCw size={11} />
                )}
                <span>
                  {isUpdatingLiveEdition
                    ? 'Updating Live…'
                    : liveSyncState.hasPendingUpdates
                    ? 'Update Live Edition'
                    : liveSyncState.visibility === 'public'
                    ? 'Live · Push Update'
                    : 'Link Live · Push Update'}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="zine-proof-plates-toggle-btn"
              aria-expanded={showProofingPanel}
              onClick={() => setShowProofingPanel((prev) => !prev)}
              className={`px-3 py-1.5 border font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                showProofingPanel
                  ? 'border-[#0D7A53] bg-[#E6F7F0] dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300'
                  : 'border-nous-border bg-white dark:bg-zinc-900 hover:border-[#0D7A53] text-nous-text'
              }`}
            >
              <Edit3 size={11} />
              <span>
                {showProofingPanel ? 'Hide Proofing' : 'Proof Plates'}
                {(metadata.content.unmatchedPlateDirections?.length || 0) > 0
                  ? ` (${metadata.content.unmatchedPlateDirections!.length})`
                  : ''}
              </span>
            </button>

            <button
              type="button"
              data-testid="zine-generate-all-images-btn"
              onClick={handleGenerateAllImages}
              disabled={isBatchGeneratingImages}
              className="px-3 py-1.5 border border-[#141413] bg-[#141413] dark:bg-[#F5F5F7] text-white dark:text-[#141413] hover:opacity-90 font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-opacity cursor-pointer disabled:opacity-70 whitespace-nowrap"
            >
              {isBatchGeneratingImages ? (
                <Loader2 size={11} className="animate-spin" />
              ) : (
                <Sparkles size={11} />
              )}
              <span>
                {isBatchGeneratingImages
                  ? `Rendering Plates (${batchImageProgress.completed}/${batchImageProgress.total})…`
                  : 'Render Plates'}
              </span>
            </button>

            {isBatchGeneratingImages && (
              <button
                type="button"
                data-testid="zine-stop-batch-images-btn"
                onClick={handleStopBatchImages}
                className="px-2.5 py-1.5 border border-red-400/60 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 font-mono text-[9.5px] uppercase tracking-[0.14em] flex items-center gap-1 cursor-pointer"
              >
                <Square size={9} />
                <span>Stop</span>
              </button>
            )}

            {restylableStandInCount > 0 && (
              <button
                type="button"
                data-testid="zine-foundry-restyle-btn"
                onClick={handleRestyleStandInPlatesWithFoundry}
                title="Apply your active Foundry plate identity to undeveloped stand-in plates without overwriting generated photography"
                className="px-2.5 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#0D7A53] font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Stamp size={11} />
                <span>Restyle Plates ({restylableStandInCount})</span>
              </button>
            )}

            {onOpenFoundry && restylableStandInCount > 0 && (
              <button
                type="button"
                data-testid="zine-open-foundry-btn"
                onClick={onOpenFoundry}
                title="Customize your account's Foundry plate architecture, imprint mark, and surface craft"
                className="px-2 py-1.5 border border-nous-border/70 bg-transparent hover:border-[#0D7A53] font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap"
              >
                Foundry
              </button>
            )}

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

            <button
              type="button"
              data-testid="revealed-action-save-pocket"
              onClick={handleBookmarkIssue}
              aria-pressed={isSavedToPocket}
              className={`px-3 py-1.5 border font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                isSavedToPocket
                  ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                  : 'border-[#0D7A53] bg-[#E6F7F0] dark:bg-[#109E6C]/20 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#0D7A53] hover:text-white'
              }`}
            >
              {isSavedToPocket ? <Check size={11} /> : <Bookmark size={11} />}
              <span>{isSavedToPocket ? 'Saved in Pocket' : 'Save to Pocket'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                data-testid="revealed-action-save"
                onClick={() => setShowSaveMenu((prev) => !prev)}
                className="px-2.5 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <AnchorIcon size={11} />
                <span>Promote</span>
              </button>

              {showSaveMenu && (
                <div className="absolute right-0 mt-1.5 w-56 z-40 border border-nous-border bg-[#FAF8F5] dark:bg-zinc-900 shadow-lg p-1.5 space-y-1">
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
                  {(onStageContinuumBridge || onBeginContinuum) && (
                    <>
                      <button
                        type="button"
                        data-testid="zine-bridge-continuum-btn"
                        onClick={() => {
                          setShowSaveMenu(false);
                          handleStageToContinuumBeforeContinuing();
                        }}
                        title="Add this zine to Studio's Continuum before continuing so you can add more Continuum zines, Desk items, or a fork note"
                        className="w-full text-left px-3 py-2 text-[10px] font-mono uppercase tracking-[0.14em] hover:bg-[#4B1D3F]/10 text-[#4B1D3F] dark:text-[#F3D9EA] font-semibold flex items-center justify-between cursor-pointer"
                      >
                        <span>Bridge to Continuum (Fork)</span>
                        <GitBranch size={11} />
                      </button>
                      {onBeginContinuum && (
                        <button
                          type="button"
                          data-testid="zine-quick-continue-btn"
                          onClick={() => {
                            setShowSaveMenu(false);
                            handleTriggerContinuum();
                          }}
                          className="w-full text-left px-3 py-2 text-[10px] font-mono uppercase tracking-[0.14em] hover:bg-black/5 dark:hover:bg-white/10 text-nous-subtle hover:text-nous-text flex items-center justify-between cursor-pointer"
                        >
                          <span>Quick Auto-Continue →</span>
                          <GitBranch size={11} />
                        </button>
                      )}
                    </>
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
              data-testid="revealed-action-export-zip"
              onClick={() => {
                triggerEditorialHaptic('ui_detent', {
                  enabled: activePresentationTokens.hapticsEnabled,
                });
                setShowZipBundleModal(true);
              }}
              title="Bundle current zine plates and high-res brand identity assets into a ZIP archive"
              className="px-2.5 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderArchive size={11} className="text-[#0D7A53] dark:text-[#34D399]" />
              <span>ZIP</span>
            </button>

            <button
              type="button"
              data-testid="revealed-action-qr"
              onClick={() => {
                triggerEditorialHaptic('ui_detent', {
                  enabled: activePresentationTokens.hapticsEnabled,
                });
                setShowQrModal(true);
              }}
              title="Generate a printable QR code linking directly to this zine's public URL"
              className="px-2.5 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <QrCode size={11} className="text-[#0D7A53] dark:text-[#34D399]" />
              <span>QR</span>
            </button>

            <button
              type="button"
              data-testid="revealed-action-export"
              onClick={() => setShowExportModal(true)}
              className="px-2.5 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download size={11} />
              <span>Export</span>
            </button>

            <button
              type="button"
              data-testid="zine-editorial-rubric-btn"
              disabled={rubricLoading}
              onClick={async () => {
                setRubricLoading(true);
                setRubricError(null);
                try {
                  const pagesText = (metadata.content.pages || [])
                    .map(
                      (p, idx) =>
                        `Plate ${p.pageNumber ?? idx + 1} (${p.headline || p.subhead || ''}): ${p.bodyCopy || ''}`
                    )
                    .join('\n\n');
                  const zineText = [
                    `Title: ${metadata.title}`,
                    `Tone: ${metadata.tone}`,
                    metadata.content.provocation ? `Premise: ${metadata.content.provocation}` : '',
                    metadata.content.oracular_mirror ? `Mirror: ${metadata.content.oracular_mirror}` : '',
                    pagesText,
                    metadata.content.expanded_reflection ? `Reflection: ${metadata.content.expanded_reflection}` : '',
                    metadata.content.structuralConclusion
                      ? `Conclusion: ${metadata.content.structuralConclusion}`
                      : '',
                  ]
                    .filter(Boolean)
                    .join('\n\n');
                  const res = await runCalibratedDecisions({
                    input: zineText,
                    preset: 'zine_editorial_rubric',
                  });
                  setRubricDecision(res);
                } catch (err: any) {
                  setRubricError(err?.message || 'Editorial rubric check failed.');
                } finally {
                  setRubricLoading(false);
                }
              }}
              title="Run calibrated editorial coherence, grounding, and publication readiness rubric with gemini-decision-1"
              className="px-2.5 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#0D7A53] font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {rubricLoading ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} className="text-[#0D7A53]" />}
              <span>{rubricLoading ? 'Scoring...' : 'Rubric Check'}</span>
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
        )}

        {rubricError && (
          <div
            role="alert"
            className="mx-auto max-w-4xl px-4 py-2.5 rounded-xl border border-red-300/70 bg-red-50/80 dark:bg-red-950/30 text-xs font-sans text-red-700 dark:text-red-300"
          >
            {rubricError}
          </div>
        )}

        {rubricDecision && (
          <div className="mx-auto max-w-4xl">
            <CalibratedDecisionCard
              title="Zine Editorial Rubric & Readiness"
              result={rubricDecision}
              onClose={() => setRubricDecision(null)}
              applyLabel="Open Publish Sheet"
              onApplyRecommendation={() => setShowCirculateModal(true)}
            />
          </div>
        )}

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

        {editionViewMode === 'workbench' && showProofingPanel && (
          <EditionPlateProofingPanel
            metadata={metadata}
            isBatchGenerating={isBatchGeneratingImages}
            activeRenderingKeys={batchActiveKeys}
            onClose={() => setShowProofingPanel(false)}
            onRenderAllPlates={handleGenerateAllImages}
            onRenderSinglePlate={handleGenerateSinglePlate}
            onUpdatePrompt={handleUpdateProofPrompt}
            onSwitchCoverUsage={handleSwitchCoverUsage}
            onAssignUnmatchedDirection={handleAssignUnmatchedDirection}
            onDismissUnmatchedDirection={handleDismissUnmatchedDirection}
          />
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
                    const carouselPassportKey = `${metadata.slug || metadata.id || 'omni'}-carousel-${activeCarouselIdx}`;
                    const carouselOverrideUrl = isOmniLoop
                      ? dollPassportOverrides[carouselPassportKey]
                      : undefined;
                    const displayedCarouselMediaUrl = carouselOverrideUrl || plateMediaUrl;
                    const plateAuthorship = activePlate.authorshipOrigin || activePlate.authorship || 'user';
                    const plateBody = activePlate.bodyCopy || activePlate.body || '';
                    return (
                      <div className="grid md:grid-cols-12 gap-6 items-center p-4 sm:p-5 rounded-2xl bg-nous-base/50 border border-nous-border">
                        <div className="md:col-span-5">
                          {displayedCarouselMediaUrl ? (
                            <div className="relative overflow-hidden rounded-xl border border-nous-border">
                              <img
                                src={displayedCarouselMediaUrl}
                                alt={activePlate.headline || plateRoleLabel}
                                style={
                                  activeTreatmentPresentation?.cssFilter
                                    ? { filter: activeTreatmentPresentation.cssFilter }
                                    : undefined
                                }
                                className={`w-full aspect-[4/5] object-cover ${
                                  activeTreatmentPresentation && !activeTreatmentPresentation.cssFilter
                                    ? activeTreatmentPresentation.imageFilterClass
                                    : ''
                                }`}
                              />
                              {isOmniLoop && plateMediaUrl && (
                                <UseDollPassportTag
                                  hasOverride={Boolean(carouselOverrideUrl)}
                                  className="no-print absolute bottom-3 left-3 z-20"
                                  onClick={() =>
                                    setDollPassportTarget({
                                      plateKey: carouselPassportKey,
                                      plateKind: 'carousel',
                                      plateIndex: activeCarouselIdx,
                                      plateCode: `CAROUSEL ${String(plateOrder).padStart(2, '0')}`,
                                      headline: activePlate.headline || plateRoleLabel,
                                      subhead: activePlate.subhead || plateRoleLabel,
                                      imagePrompt: activePlate.imagePrompt || plateBody,
                                      baseImageUrl: plateMediaUrl,
                                      aspectRatio: '3:4',
                                      editionSlug: metadata.slug || metadata.id,
                                      editionTitle: sanitizeEditorialCopy(metadata.title),
                                    })
                                  }
                                />
                              )}
                              {activeTreatmentPresentation && (
                                <>
                                  <div
                                    aria-hidden="true"
                                    className={`pointer-events-none absolute inset-0 ${
                                      activeTreatmentPresentation.cssFilter
                                        ? ''
                                        : activeTreatmentPresentation.overlayTintClass
                                    }`}
                                    style={
                                      activeTreatmentPresentation.cssFilter &&
                                      activeTreatmentPresentation.shadowTintHex &&
                                      activeTreatmentPresentation.highlightTintHex
                                        ? {
                                            background: `linear-gradient(180deg, ${activeTreatmentPresentation.highlightTintHex}14 0%, transparent 45%, ${activeTreatmentPresentation.shadowTintHex}22 100%)`,
                                            mixBlendMode: 'soft-light',
                                          }
                                        : undefined
                                    }
                                  />
                                  {(activeTreatmentPresentation.grainOpacity ?? 0) > 0.02 && (
                                    <div
                                      aria-hidden="true"
                                      className="pointer-events-none absolute inset-0 mix-blend-overlay"
                                      style={{
                                        opacity: Math.min(
                                          0.26,
                                          activeTreatmentPresentation.grainOpacity || 0
                                        ),
                                        backgroundImage:
                                          'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 0), radial-gradient(rgba(0,0,0,0.28) 1px, transparent 0)',
                                        backgroundSize: '3px 3px',
                                        backgroundPosition: '0 0, 1.5px 1.5px',
                                      }}
                                    />
                                  )}
                                </>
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
                          <div className="pt-2 flex flex-wrap items-center gap-2 no-print">
                            <QuickActionToolbar
                              itemId={`plate-detail-${metadata.id}-${plateOrder}`}
                              title={toEditorialTitleCase(activePlate.headline) || `Plate 0${plateOrder}`}
                              shareUrl={
                                typeof window !== 'undefined'
                                  ? `${window.location.origin}${metadata.slug ? `/z/${metadata.slug}` : `/?zine=${encodeURIComponent(metadata.id)}`}#plate-${plateOrder}`
                                  : `https://mimi.you${metadata.slug ? `/z/${metadata.slug}` : ''}#plate-${plateOrder}`
                              }
                              shareText={plateBody.slice(0, 140)}
                              userId={user?.uid}
                              imageUrl={activePlate.originalMediaUrl || undefined}
                              tags={['plate', String(metadata.tone || 'editorial').toLowerCase()]}
                              compact
                              showCopyLink={false}
                              data-testid={`plate-detail-quick-actions-${plateOrder}`}
                            />
                          </div>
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
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                          Edition Title
                        </span>
                        <span className="inline-flex items-center gap-2 font-mono text-[9.5px] tabular-nums">
                          <span
                            data-testid="masthead-title-validation-indicator"
                            data-status={draftTitleValidation.status}
                            className={`inline-flex items-center gap-1 uppercase tracking-[0.12em] ${
                              draftTitleValidation.status === 'valid'
                                ? 'text-[#0D7A53] dark:text-emerald-400'
                                : draftTitleValidation.status === 'near-limit'
                                ? 'text-[#B45309] dark:text-amber-400'
                                : 'text-[#B91C1C] dark:text-red-400'
                            }`}
                          >
                            {!draftTitleValidation.isValid ? (
                              <AlertCircle size={11} aria-hidden="true" />
                            ) : draftTitleValidation.status === 'near-limit' ? (
                              <AlertTriangle size={11} aria-hidden="true" />
                            ) : (
                              <CheckCircle2 size={11} aria-hidden="true" />
                            )}
                            <span>{draftTitleValidation.label}</span>
                          </span>
                          <span
                            data-testid="masthead-title-char-counter"
                            className={
                              !draftTitleValidation.isValid
                                ? 'text-[#B91C1C] dark:text-red-400 font-semibold'
                                : draftTitleValidation.status === 'near-limit'
                                ? 'text-[#B45309] dark:text-amber-400 font-semibold'
                                : 'text-nous-subtle'
                            }
                          >
                            {draftTitleValidation.length}/{draftTitleValidation.maxLength}
                          </span>
                        </span>
                      </span>
                      <input
                        type="text"
                        data-testid="masthead-title-input"
                        value={draftTitleText}
                        onChange={(e) => setDraftTitleText(e.target.value)}
                        placeholder="Enter custom zine title..."
                        aria-invalid={!draftTitleValidation.isValid}
                        className={`w-full px-3.5 py-2.5 rounded-xl border bg-nous-base text-nous-text font-serif italic text-xl focus:outline-none ${
                          !draftTitleValidation.isValid
                            ? 'border-[#B91C1C] focus:border-[#B91C1C] dark:border-red-400'
                            : draftTitleValidation.status === 'near-limit'
                            ? 'border-[#B45309]/70 focus:border-[#B45309]'
                            : 'border-nous-border focus:border-[#109E6C]'
                        }`}
                      />
                      {!draftTitleValidation.isValid && (
                        <span
                          role="status"
                          className="block font-mono text-[10px] text-[#B91C1C] dark:text-red-400"
                        >
                          {draftTitleValidation.detail}
                        </span>
                      )}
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
                      disabled={!draftTitleValidation.isValid}
                      onClick={() => {
                        if (!draftTitleValidation.isValid) return;
                        handleUpdateZineTitle(draftTitleText, draftSubtitleText, draftTitleStyle);
                        setShowTitleComposer(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] disabled:opacity-45 disabled:cursor-not-allowed text-white font-mono text-[10px] font-bold uppercase tracking-[0.18em] flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check size={12} />
                      <span>Save Title</span>
                    </button>
                  </div>
                </div>
              )}

              <div className={`flex flex-col space-y-6 ${activePresentationTokens.mastheadAlignClass}`}>
                <EditorialZineMasthead
                  title={sanitizeEditorialCopy(
                    draftTitleText.trim() ? draftTitleText : metadata.title
                  )}
                  subtitle={sanitizeEditorialCopy(
                    showTitleComposer ? draftSubtitleText : metadata.subtitle
                  )}
                  style={showTitleComposer ? draftTitleStyle : metadata.content.editorialTitleStyle}
                  tone={metadata.tone}
                  issueNumber={metadata.content.coverComposite?.issueNumeral || '01'}
                  variant="hero"
                  align={activePresentationTokens.optical.titleTextAlign}
                  fontFamilyStyle={editorialTypographyToFontStyle(activePresentation.typography)}
                  headingFontFamily={activePresentationTokens.fonts.heading}
                  bodyFontFamily={activePresentationTokens.fonts.body}
                  fontWeight={activePresentationTokens.optical.titleFontWeight}
                  textTransform={activePresentationTokens.optical.titleTextTransform}
                  letterSpacing={activePresentationTokens.optical.titleTrackingEm}
                  lineHeight={activePresentationTokens.optical.titleLineHeight}
                  verticalRhythm={activePresentationTokens.optical.titleVerticalRhythmRem}
                  color={activePresentationTokens.optical.titleColor}
                  textShadow={activePresentationTokens.optical.titleTextShadow}
                  className="text-nous-text"
                />

                <blockquote
                  style={
                    activeCustomFont
                      ? undefined
                      : { fontFamily: activePresentationTokens.fonts.heading }
                  }
                  className={`${activePresentationTokens.fonts.headingClass} text-xl sm:text-2xl md:text-4xl text-nous-subtle leading-relaxed max-w-3xl ${
                    activePresentationTokens.isCenteredMasthead ? 'text-center mx-auto' : ''
                  }`}
                >
                  “{normalizeEditorialSentenceCase(sanitizeEditorialCopy(metadata.content.oracular_mirror))}”
                </blockquote>
              </div>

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
                  {(() => {
                    const hasCustomIntent =
                      metadata.content.compositionalIntent &&
                      !isCompositionalIntentAdaptiveEmpty(metadata.content.compositionalIntent);
                    if (hasCustomIntent) {
                      return (
                        <span
                          data-testid="reader-creative-mode-label"
                          className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle font-medium"
                        >
                          · {formatCompositionalIntentShortSummary(metadata.content.compositionalIntent)}
                        </span>
                      );
                    }
                    if (metadata.content.creativeDirectionMode === 'fictional_conceptual') {
                      return (
                        <span
                          data-testid="reader-creative-mode-label"
                          className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8B1E24] dark:text-red-400 font-semibold"
                        >
                          · Fiction &amp; Concept
                        </span>
                      );
                    }
                    return null;
                  })()}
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

                <div className="no-print flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    data-testid="zine-masthead-generate-images-btn"
                    onClick={handleGenerateAllImages}
                    disabled={isBatchGeneratingImages}
                    className="flex md:hidden px-4 py-2.5 rounded-full bg-[#141413] dark:bg-[#F5F5F7] text-white dark:text-[#141413] font-sans text-[10px] font-semibold uppercase tracking-[0.18em] items-center justify-center gap-1.5 transition-opacity cursor-pointer disabled:opacity-70"
                  >
                    {isBatchGeneratingImages ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Sparkles size={13} />
                    )}
                    <span>
                      {isBatchGeneratingImages
                        ? `Generating (${batchImageProgress.completed}/${batchImageProgress.total})…`
                        : 'Generate Images'}
                    </span>
                  </button>

                  {restylableStandInCount > 0 && (
                    <button
                      type="button"
                      data-testid="zine-masthead-foundry-restyle-btn"
                      onClick={handleRestyleStandInPlatesWithFoundry}
                      className="flex md:hidden px-3.5 py-2.5 rounded-full border border-nous-border bg-nous-surface text-nous-text font-sans text-[10px] font-semibold uppercase tracking-[0.16em] items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Stamp size={12} />
                      <span>Restyle Plates</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="zine-read-aloud-btn"
                    onClick={() => {
                      if (isPlayingVoiceover) {
                        void toggleVoiceover();
                      }
                      setIsReadAloudOpen((prev) => !prev);
                    }}
                    className={`flex px-5 py-2.5 rounded-full border font-sans text-[10px] font-semibold uppercase tracking-[0.2em] items-center justify-center gap-2 transition-all cursor-pointer ${
                      isReadAloudOpen
                        ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                        : 'border-[#0D7A53]/50 hover:border-[#0D7A53] bg-[#E6F7F0]/80 dark:bg-[#0D7A53]/20 text-[#0D7A53] dark:text-emerald-300'
                    }`}
                  >
                    <BookAudio size={14} />
                    <span>{isReadAloudOpen ? 'Reading Aloud' : 'Read Aloud'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleVoiceover}
                    disabled={isLoadingVoiceover}
                    className="hidden sm:flex px-5 py-2.5 rounded-full border border-nous-text/35 hover:border-nous-text bg-white/60 dark:bg-white/5 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-text items-center justify-center gap-2 transition-all cursor-pointer"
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

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingHeaderAudio(true);
                    }}
                    onDragLeave={() => setIsDraggingHeaderAudio(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingHeaderAudio(false);
                      const file = extractAudioFileFromDataTransfer(e.dataTransfer);
                      if (file) void handleUploadCustomMp3(file);
                    }}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 transition-colors ${
                      isDraggingHeaderAudio
                        ? 'border-[#109E6C] bg-[#109E6C]/10'
                        : 'border-nous-border bg-white/50 dark:bg-white/5'
                    }`}
                  >
                    <input
                      ref={headerMp3InputRef}
                      type="file"
                      accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadCustomMp3(file);
                        e.target.value = '';
                      }}
                    />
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
                    <button
                      type="button"
                      onClick={() => headerMp3InputRef.current?.click()}
                      disabled={isUploadingMp3}
                      title="Drop or upload an MP3 to replace the Lyria jingle on this monograph"
                      className="px-2.5 py-1 rounded-full border border-nous-border hover:border-[#109E6C] text-nous-text text-[10px] font-mono uppercase tracking-wider flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {isUploadingMp3 ? <Loader2 size={10} className="animate-spin" /> : <Upload size={10} />}
                      <span>MP3</span>
                    </button>
                  </div>

                  <div className="relative hidden sm:flex items-center gap-2.5">
                    <button
                      type="button"
                      data-testid="zine-metadata-share-button"
                      aria-label="Share"
                      aria-expanded={showSocialFallbackMenu}
                      disabled={isPublishingShare}
                      onClick={handleShareZineMetadata}
                      className="flex shrink-0 whitespace-nowrap px-4 py-2.5 rounded-full border border-nous-text/35 hover:border-nous-text bg-white/60 dark:bg-white/5 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-text items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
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

                    <button
                      type="button"
                      data-testid="analysis-embed-btn"
                      aria-label="Embed"
                      onClick={() => setShowEmbedModal(true)}
                      className="flex shrink-0 whitespace-nowrap px-4 py-2.5 rounded-full border border-[#109E6C]/40 hover:border-[#109E6C] bg-[#E6F7F0]/55 dark:bg-emerald-950/30 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-300 items-center justify-center gap-2 transition-all cursor-pointer"
                      title="Embed this edition externally"
                    >
                      <Code2 size={14} />
                      <span>Embed</span>
                    </button>
                  </div>
                </div>
              </div>

              {resolvedMusicPlaybackUrl && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingHeaderAudio(true);
                  }}
                  onDragLeave={() => setIsDraggingHeaderAudio(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingHeaderAudio(false);
                    const file = extractAudioFileFromDataTransfer(e.dataTransfer);
                    if (file) void handleUploadCustomMp3(file);
                  }}
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors ${
                    isDraggingHeaderAudio
                      ? 'border-[#109E6C] bg-[#109E6C]/10'
                      : 'border-nous-border bg-white/70 dark:bg-white/5'
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle font-bold block truncate">
                      {musicSourceType === 'uploaded_mp3'
                        ? `CUSTOM MP3 SOUNDTRACK // ${musicTrackTitle || metadata.title}`
                        : `LYRIA AMBIENT SCORE // ${metadata.content.ambientDirection || metadata.title}`}
                    </span>
                    <p className="font-serif italic text-xs text-nous-subtle">
                      {musicSourceType === 'uploaded_mp3'
                        ? `Replaced Lyria jingle · Drop another MP3 here to swap`
                        : `Curated for ${metadata.title} (${metadata.content.archetype_identity || metadata.tone}) · Drop an MP3 here to replace`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <audio src={resolvedMusicPlaybackUrl} controls className="h-9 flex-1 min-w-[180px] sm:w-56" />
                    <button
                      type="button"
                      onClick={() => void handleShareAudioTrack()}
                      title="Share or copy link to this MP3 / jingle"
                      className="px-2.5 py-1.5 rounded-full border border-nous-border hover:border-[#109E6C] text-nous-text font-mono text-[9px] uppercase font-bold tracking-wider transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
                    >
                      <Share2 size={11} />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadAudioTrack()}
                      title="Download this MP3 / jingle"
                      className="p-1.5 rounded-full border border-nous-border hover:border-[#109E6C] text-nous-text transition-colors shrink-0 flex items-center justify-center cursor-pointer"
                    >
                      <Download size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => headerMp3InputRef.current?.click()}
                      disabled={isUploadingMp3}
                      className="px-3 py-1.5 rounded-full border border-nous-border hover:border-[#109E6C] text-nous-text font-mono text-[9px] uppercase font-bold tracking-wider transition-colors shrink-0 flex items-center gap-1 cursor-pointer"
                    >
                      <Upload size={11} />
                      <span>Swap MP3</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveJingleToPocket}
                      disabled={isJingleSaved}
                      className="px-3.5 py-1.5 rounded-full bg-[#109E6C] text-white font-mono text-[9px] uppercase font-bold tracking-wider hover:bg-[#0D7A53] disabled:opacity-50 transition-colors shrink-0 flex items-center gap-1"
                    >
                      {isJingleSaved ? <Check size={11} /> : <Bookmark size={11} />}
                      <span>{isJingleSaved ? 'SAVED' : 'SAVE'}</span>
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
                  {isMotionVideoUrl(metadata.mediaBindings?.trailerOrAudioUrl) && (
                    <button
                      type="button"
                      data-testid="cover-living-motion-toggle"
                      onClick={handleToggleLivingCover}
                      className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400 hover:underline tracking-wider cursor-pointer"
                    >
                      {hasAttachedLivingCover ? 'Switch to still plate' : 'Enable living cover'}
                    </button>
                  )}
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
                  {(() => {
                    const coverBaseUrl =
                      metadata.coverImageUrl ||
                      metadata.content.coverMediaUrl ||
                      metadata.content.pages[0]?.originalMediaUrl;
                    const coverPassportKey = `${metadata.slug || metadata.id || 'omni'}-cover`;
                    const coverOverrideUrl = isOmniLoop
                      ? dollPassportOverrides[coverPassportKey]
                      : undefined;
                    return (
                      <div className="relative overflow-hidden rounded-[15px] border border-nous-border bg-white dark:bg-zinc-900 shadow-sm">
                        {coverOverrideUrl ? (
                          <div className="aspect-[3/4] w-full bg-neutral-950">
                            <img
                              src={coverOverrideUrl}
                              alt={`${sanitizeEditorialCopy(metadata.title)} — Doll Passport Cover Collectible`}
                              className="w-full h-full object-cover object-top block"
                            />
                          </div>
                        ) : hasAttachedLivingCover ? (
                          <div className="aspect-[3/4] w-full bg-black">
                            <LivingMotionCover
                              videoUrl={metadata.mediaBindings?.trailerOrAudioUrl}
                              posterUrl={coverBaseUrl}
                              alt={sanitizeEditorialCopy(metadata.title)}
                              enabled={true}
                              imgClassName="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <Visualizer
                            prompt={metadata.coverImagePrompt || metadata.content.coverImagePrompt || metadata.content.pages[0]?.imagePrompt || metadata.title}
                            initialImageUrl={coverBaseUrl}
                            defaultAspectRatio="3:4"
                            zineId={metadata.id}
                            zineTitle={sanitizeEditorialCopy(metadata.title)}
                            zineTone={metadata.tone}
                            plateHeadline={`${sanitizeEditorialCopy(metadata.title)} · Cover Plate`}
                            saveAsType="saved_plate"
                            readerModeCollapsed={true}
                            canUpscale4K={entitlements.canUpscale4K}
                            isBatchGenerating={batchActiveKeys.has('cover')}
                            isPlateSaved={savedPlateKeys.has('cover_image')}
                            onSavePlate={() =>
                              handleSaveAnyPlate('cover_image', {
                                type: 'saved_plate',
                                label: 'Cover Plate',
                                data: {
                                  plateNumber: 0,
                                  plateHeadline: `${sanitizeEditorialCopy(metadata.title)} · Cover`,
                                  aspectRatio: '3:4',
                                  imageUrl: coverBaseUrl,
                                  prompt:
                                    metadata.coverImagePrompt ||
                                    metadata.content.coverImagePrompt ||
                                    metadata.content.pages[0]?.imagePrompt ||
                                    metadata.title,
                                  colors: metadata.content.analysis?.visualPalette || [],
                                },
                              })
                            }
                            plateCaptionFooter={`Cover Plate · ${String(metadata.tone || 'Editorial')}`}
                            treatmentPresentation={activeTreatmentPresentation}
                            treatment={metadata.content.activeTreatment}
                            accountDefaultTreatment={accountDefaultTreatment}
                            treatmentIntensity={metadata.content.treatmentIntensity}
                            plateReferences={metadata.content.coverConditioningReferences}
                            translationMode={
                              metadata.content.coverConditioningReferences &&
                              metadata.content.coverConditioningReferences.length > 0
                                ? 'translation'
                                : undefined
                            }
                            treatmentExecutionMode={metadata.content.treatmentExecutionMode}
                            treatmentScope={metadata.content.treatmentScope}
                            treatmentSelectedPlates={metadata.content.treatmentSelectedPlates}
                            plateKey="cover"
                            plateWriteUp={{
                              headline: metadata.title,
                              subhead: metadata.content.oracular_mirror || '',
                              bodyCopy: metadata.content.expanded_reflection || '',
                              bodyCopyLabel: 'Cover Reflection / Lead Write-Up',
                            }}
                            promptHistory={metadata.content.coverPromptHistory}
                            onSavePlateTailor={(updates) => handlePlateTailorUpdated('cover', updates)}
                            onOpenPlateStudio={() => setStructuredEditingTarget('cover')}
                            onOpenPlateTranslation={() => setStructuredEditingTarget('cover')}
                            onEditPlateText={() => setStructuredEditingTarget('cover')}
                            onPromptChange={(nextPrompt) => handlePlatePromptUpdated('cover', nextPrompt)}
                            onImageChange={(url) => handlePlateImageUpdated('cover', url)}
                            onProvenanceRecorded={(rec, url, imgOverride) =>
                              handleRecordAssetProvenance('cover', rec, url, imgOverride)
                            }
                          />
                        )}
                        {isOmniLoop && coverBaseUrl && (
                          <UseDollPassportTag
                            hasOverride={Boolean(coverOverrideUrl)}
                            className="no-print absolute bottom-3 left-3 z-20"
                            onClick={() =>
                              setDollPassportTarget({
                                plateKey: coverPassportKey,
                                plateKind: 'cover',
                                plateCode: 'COVER',
                                headline: `${sanitizeEditorialCopy(metadata.title)} · Cover Plate`,
                                subhead: metadata.content.oracular_mirror || undefined,
                                imagePrompt:
                                  metadata.coverImagePrompt ||
                                  metadata.content.coverImagePrompt ||
                                  metadata.content.pages[0]?.imagePrompt ||
                                  metadata.title,
                                baseImageUrl: coverBaseUrl,
                                aspectRatio: '3:4',
                                editionSlug: metadata.slug || metadata.id,
                                editionTitle: sanitizeEditorialCopy(metadata.title),
                              })
                            }
                          />
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* ELEVATED THE REFRACTION (ZINE SUMMARY) IMMEDIATELY ALONGSIDE HERO COVER */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-[#8B1E24] dark:text-red-400">
                        <FortuneFishSeal size={13} />
                        <span>The Refraction · Oracle Provenance</span>
                      </span>
                      <div className="w-16 h-0.5 bg-nous-text" />
                    </div>
                    <button
                      type="button"
                      data-testid="save-refraction-text-plate-btn"
                      onClick={() =>
                        handleSaveAnyPlate('refraction_text', {
                          type: 'script',
                          label: 'The Refraction Text Plate',
                          data: {
                            scriptHeadline: `${sanitizeEditorialCopy(metadata.title)} · The Refraction`,
                            scriptBody: sanitizeEditorialCopy(metadata.content.expanded_reflection),
                            prompt: metadata.content.seedPrompt || metadata.title,
                          },
                        })
                      }
                      disabled={savedPlateKeys.has('refraction_text')}
                      className={`no-print px-3 py-1.5 rounded-full border font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        savedPlateKeys.has('refraction_text')
                          ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                          : 'border-nous-border bg-white/80 dark:bg-zinc-900 text-nous-subtle hover:border-[#109E6C] hover:text-[#0D7A53]'
                      }`}
                    >
                      {savedPlateKeys.has('refraction_text') ? <Check size={10} /> : <Bookmark size={10} />}
                      <span>{savedPlateKeys.has('refraction_text') ? 'Plate Saved' : 'Save Plate'}</span>
                    </button>
                  </div>

                  <OracleSelfWritingText
                    as="p"
                    revealKey={`refraction-${metadata.id}`}
                    text={normalizeEditorialSentenceCase(
                      sanitizeEditorialCopy(metadata.content.expanded_reflection)
                    )}
                    baseWordDelayMs={32}
                    maxDurationMs={2200}
                    className={`font-serif italic text-nous-text leading-[1.6] ${
                      fontSizeScale === 'large'
                        ? 'text-2xl md:text-4xl'
                        : 'text-xl md:text-3xl'
                    }`}
                  />

                  {!isReadingMode &&
                    annotations.some(
                      (a) =>
                        a.pageIndex === undefined &&
                        (!a.mediaAnchorId || a.targetType === 'text')
                    ) && (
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
                            targetQuote: sanitizeEditorialCopy(metadata.content.expanded_reflection)?.slice(0, 160),
                          })
                        }
                        onDeleteAnnotation={handleDeleteAnnotation}
                        className="no-print pt-2"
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
                    className="lg:col-span-6 min-w-0 overflow-hidden p-5 sm:p-7 rounded-[15px] border border-nous-border bg-nous-surface/70 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-4 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-nous-border/70">
                        <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-nous-subtle">
                          Metadata Tombstone
                        </h2>
                        <div className="flex items-center gap-2 shrink-0" data-testid="tombstone-share-button">
                          <QuickActionToolbar
                            itemId={`reader-edition-${metadata.id}`}
                            title={sanitizeEditorialCopy(metadata.title)}
                            shareUrl={zineSharePayload.url}
                            shareText={zineSharePayload.text}
                            userId={user?.uid}
                            imageUrl={metadata.coverImageUrl || undefined}
                            tags={['zine', String(metadata.tone || 'editorial').toLowerCase()]}
                            bookmarked={isSavedToPocket}
                            onToggleBookmark={handleBookmarkIssue}
                            onCustomShare={async () => {
                              await handleShareZineMetadata();
                              return 'none' as const;
                            }}
                            bookmarkLabel="Save"
                            bookmarkedLabel="Saved"
                            compact
                            showCopyLink
                            data-testid="reader-tombstone-quick-actions"
                          />
                        </div>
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
                    className="lg:col-span-6 min-w-0 overflow-hidden p-5 sm:p-7 rounded-[15px] border border-nous-border bg-nous-surface/70 flex flex-col justify-between gap-5"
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
              userId={uid}
              lyriaMusicUrl={musicUrl || undefined}
              customTrackTitle={musicTrackTitle}
              audioSourceType={musicSourceType}
              isGeneratingMusic={isGeneratingMusic}
              onGenerateLyriaScore={handleComposeSoundtrack}
              onReplaceSoundtrack={(payload) => {
                persistSoundtrackUpdate(payload);
                setRevisionNotice(
                  payload.sourceType === 'uploaded_mp3'
                    ? `Loaded "${payload.trackTitle}" onto monograph audio player`
                    : 'Updated monograph soundtrack'
                );
              }}
              activeCoverMediaUrl={metadata.coverImageUrl || metadata.content.pages[0]?.originalMediaUrl || metadata.content.coverMediaUrl}
              livingCoverVideoUrl={metadata.mediaBindings?.trailerOrAudioUrl}
              livingCoverEnabled={hasAttachedLivingCover}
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
                <span className="block font-mono text-[10px] uppercase tracking-[0.26em] text-[#0D7A53] font-bold">
                  Plate 02 · Screenwrite · Dramatic Treatment
                </span>
                <h3 className="font-serif italic text-3xl md:text-5xl text-nous-text tracking-tight leading-none">
                  {toEditorialTitleCase(screenwritePlate.sceneHeading)}
                </h3>
                <p className="font-mono text-[10px] tracking-[0.14em] text-nous-subtle">
                  {screenwritePlate.setting}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="save-screenwrite-text-plate-btn"
                  onClick={() =>
                    handleSaveAnyPlate('screenwrite_text', {
                      type: 'script',
                      label: 'Screenwrite Script Plate',
                      data: {
                        scriptHeadline: screenwritePlate.sceneHeading,
                        scriptBody: [
                          screenwritePlate.setting,
                          screenwritePlate.action,
                          ...(screenwritePlate.dialogue || []).map(
                            (d) => `${d.character}${d.parenthetical ? ` (${d.parenthetical})` : ''}: "${d.line}"`
                          ),
                        ]
                          .filter(Boolean)
                          .join('\n\n'),
                        imageUrl: screenwritePlate.imageUrl,
                      },
                    })
                  }
                  disabled={savedPlateKeys.has('screenwrite_text')}
                  className={`no-print px-3.5 py-2 rounded-full border text-[10px] font-mono uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer ${
                    savedPlateKeys.has('screenwrite_text')
                      ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                      : 'border-nous-border bg-white/80 dark:bg-zinc-900 text-nous-text hover:border-[#109E6C]'
                  }`}
                >
                  {savedPlateKeys.has('screenwrite_text') ? <Check size={11} /> : <Bookmark size={11} />}
                  <span>{savedPlateKeys.has('screenwrite_text') ? 'Script Saved' : 'Save Plate'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingScreenwrite(true)}
                  className="px-4 py-2 rounded-full border border-nous-border bg-white/60 dark:bg-white/5 text-[10px] font-sans uppercase tracking-[0.2em] flex items-center gap-1.5 hover:border-nous-text transition-colors shrink-0 cursor-pointer"
                >
                  <Edit3 size={12} />
                  <span>Edit Screenwrite</span>
                </button>
              </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-8 items-start">
              {(() => {
                const screenwritePassportKey = `${metadata.slug || metadata.id || 'omni'}-screenwrite`;
                const screenwriteOverrideUrl = isOmniLoop
                  ? dollPassportOverrides[screenwritePassportKey]
                  : undefined;
                return (
                  <div className="relative lg:col-span-5 overflow-hidden rounded-[15px] border border-nous-border bg-white dark:bg-zinc-900 shadow-xs">
                    {screenwriteOverrideUrl ? (
                      <div className="aspect-[4/3] w-full bg-neutral-950">
                        <img
                          src={screenwriteOverrideUrl}
                          alt={`Screenwrite · ${screenwritePlate.sceneHeading} — Doll Passport Collectible`}
                          className="w-full h-full object-cover object-top block"
                        />
                      </div>
                    ) : (
                      <Visualizer
                        prompt={screenwritePlate.visualPrompt || screenwritePlate.sceneHeading}
                        initialImageUrl={screenwritePlate.imageUrl}
                        defaultAspectRatio="4:3"
                        saveAsType="saved_plate"
                        plateHeadline={`Screenwrite · ${screenwritePlate.sceneHeading}`}
                        readerModeCollapsed={true}
                        canUpscale4K={entitlements.canUpscale4K}
                        isBatchGenerating={batchActiveKeys.has('screenwrite')}
                        isPlateSaved={savedPlateKeys.has('screenwrite_image')}
                        onSavePlate={() =>
                          handleSaveAnyPlate('screenwrite_image', {
                            type: 'saved_plate',
                            label: 'Screenwrite Image Plate',
                            data: {
                              plateHeadline: `Screenwrite · ${screenwritePlate.sceneHeading}`,
                              aspectRatio: '4:3',
                              imageUrl: screenwritePlate.imageUrl,
                              prompt: screenwritePlate.visualPrompt || screenwritePlate.sceneHeading,
                            },
                          })
                        }
                        plateCaptionFooter="Screenwrite Frame · Dramatic Treatment"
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
                        plateReferences={screenwritePlate.references}
                        translationMode={screenwritePlate.translationMode}
                        plateKey="screenwrite"
                        plateWriteUp={{
                          headline: screenwritePlate.sceneHeading,
                          subhead: screenwritePlate.setting || '',
                          bodyCopy: screenwritePlate.action || '',
                          bodyCopyLabel: 'Stage Action & Blocking',
                        }}
                        promptHistory={screenwritePlate.promptHistory}
                        onSavePlateTailor={(updates) => handlePlateTailorUpdated('screenwrite', updates)}
                        onOpenPlateStudio={() => setStructuredEditingTarget('screenwrite')}
                        onOpenPlateTranslation={() => setStructuredEditingTarget('screenwrite')}
                        onEditPlateText={() => setStructuredEditingTarget('screenwrite')}
                        onPromptChange={(nextPrompt) => handlePlatePromptUpdated('screenwrite', nextPrompt)}
                        onImageChange={(url) => handlePlateImageUpdated('screenwrite', url)}
                        onProvenanceRecorded={(rec, url, imgOverride) =>
                          handleRecordAssetProvenance('screenwrite', rec, url, imgOverride)
                        }
                      />
                    )}
                    {isOmniLoop && screenwritePlate.imageUrl && (
                      <UseDollPassportTag
                        hasOverride={Boolean(screenwriteOverrideUrl)}
                        className="no-print absolute bottom-3 left-3 z-20"
                        onClick={() =>
                          setDollPassportTarget({
                            plateKey: screenwritePassportKey,
                            plateKind: 'screenwrite',
                            plateCode: 'SCREENWRITE',
                            headline: `Screenwrite · ${screenwritePlate.sceneHeading}`,
                            subhead: screenwritePlate.setting || undefined,
                            imagePrompt: screenwritePlate.visualPrompt || screenwritePlate.action || screenwritePlate.sceneHeading,
                            baseImageUrl: screenwritePlate.imageUrl!,
                            aspectRatio: '4:3',
                            editionSlug: metadata.slug || metadata.id,
                            editionTitle: sanitizeEditorialCopy(metadata.title),
                          })
                        }
                      />
                    )}
                  </div>
                );
              })()}

              <div className="lg:col-span-7 p-6 sm:p-8 rounded-[15px] border border-nous-border bg-[#F4F0E8]/80 dark:bg-white/[0.02] space-y-6 font-mono">
                <div className="space-y-2">
                  <span className="text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold block">
                    Stage Action &amp; Blocking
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

                <div className="pt-4 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-2 text-[9.5px] uppercase tracking-wider text-nous-subtle">
                  <span>Atmosphere: {screenwritePlate.sensoryAtmosphere}</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleSelectiveInstrumentRefresh('screenwrite')}
                      className="text-[#0D7A53] hover:underline cursor-pointer"
                    >
                      Refresh Screenwrite
                    </button>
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
            className="rounded-[15px] border border-nous-border bg-[#FAF8F5] dark:bg-zinc-900/50 p-4 sm:p-6 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle tabular-nums">
                Spread / Flip Mode · Plate {Math.min(spreadPageCursor + 1, metadata.content.pages.length)} of{' '}
                {metadata.content.pages.length}
                <span className="hidden md:inline text-nous-subtle/70"> · ← / → Keys or Swipe</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Spread transition style"
                  data-testid="analysis-spread-transition-toggle"
                  className="inline-flex items-center rounded-md border border-nous-border bg-white dark:bg-zinc-900 p-0.5 shrink-0"
                >
                  {(
                    [
                      { id: 'book', label: 'Page Turn' },
                      { id: 'slide', label: 'Slide' },
                    ] as const
                  ).map((opt) => {
                    const active = spreadTransitionStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSetSpreadTransitionStyle(opt.id)}
                        className={`px-2 py-1 rounded-[4px] font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#141413] text-white dark:bg-white dark:text-black font-semibold'
                            : 'text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <TactileEditorialButton
                  type="button"
                  hapticCue="page_turn"
                  hapticsEnabled={activePresentationTokens.hapticsEnabled}
                  disabled={spreadPageCursor <= 0}
                  onClick={() => stepSpreadPlate(-1)}
                  className="px-3 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 hover:border-nous-text font-mono text-[10px] uppercase tracking-wider disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  ← Prev Plate
                </TactileEditorialButton>
                <TactileEditorialButton
                  type="button"
                  hapticCue="page_turn"
                  hapticsEnabled={activePresentationTokens.hapticsEnabled}
                  disabled={spreadPageCursor >= metadata.content.pages.length - 1}
                  onClick={() => stepSpreadPlate(1)}
                  className="px-3 py-1.5 border border-nous-border bg-white dark:bg-zinc-900 hover:border-nous-text font-mono text-[10px] uppercase tracking-wider disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  Next Plate →
                </TactileEditorialButton>
              </div>
            </div>
            {metadata.content.pages[spreadPageCursor] && (
              <AnimatedSpreadStage
                plateKey={spreadPageCursor}
                direction={spreadDirection}
                transitionStyle={spreadTransitionStyle}
                showSpineShadow={spreadTransitionStyle === 'book'}
                spineOffsetClassName="lg:left-1/2"
                boundaryPulse={spreadBoundaryPulse}
                canTurnPrev={spreadPageCursor > 0}
                canTurnNext={spreadPageCursor < metadata.content.pages.length - 1}
                onTurnPrev={() => stepSpreadPlate(-1)}
                onTurnNext={() => stepSpreadPlate(1)}
                hapticsEnabled={activePresentationTokens.hapticsEnabled}
              >
                <ActSpread
                  page={metadata.content.pages[spreadPageCursor]}
                  index={spreadPageCursor}
                  totalPlates={metadata.content.pages.length}
                  zineId={metadata.id}
                  zineTitle={sanitizeEditorialCopy(metadata.title)}
                  zineTone={metadata.tone}
                  canUpscale4K={entitlements.canUpscale4K}
                  fontSizeScale={fontSizeScale}
                  isReadingMode={isReadingMode}
                  editorialPresentation={activePresentation}
                  activeCustomFont={activeCustomFont}
                  onEdit={(idx) => setStructuredEditingTarget(idx)}
                  onSavePlateToPocket={handleSavePlateToPocket}
                  isPlateSaved={savedPlateIndices.has(spreadPageCursor)}
                  onSaveTextPlate={handleSaveActTextPlate}
                  isTextPlateSaved={savedPlateKeys.has(`act_text_${spreadPageCursor}`)}
                  isBatchGenerating={batchActiveKeys.has(`page_${spreadPageCursor}`)}
                  annotations={annotations}
                  treatmentPresentation={activeTreatmentPresentation}
                  treatment={zineTreatmentObject}
                  accountDefaultTreatment={accountDefaultTreatment}
                  treatmentIntensity={metadata.content.treatmentIntensity}
                  treatmentExecutionMode={metadata.content.treatmentExecutionMode}
                  treatmentScope={metadata.content.treatmentScope}
                  treatmentSelectedPlates={metadata.content.treatmentSelectedPlates}
                  onPromptChange={(idx, nextPrompt) => handlePlatePromptUpdated(idx, nextPrompt)}
                  onSavePlateTailor={(idx, updates) => handlePlateTailorUpdated(idx, updates)}
                  onImageChange={(idx, url) => handlePlateImageUpdated(idx, url)}
                  onProvenanceRecorded={(idx, rec, url, imgOverride) =>
                    handleRecordAssetProvenance(idx, rec, url, imgOverride)
                  }
                  onOpenComposer={openInlineComposer}
                  onDeleteAnnotation={handleDeleteAnnotation}
                  footnotes={editionFootnotes}
                  onSaveFootnoteToPocket={handleSaveFootnoteToPocket}
                  onSaveFootnoteToScry={handleSaveFootnoteToScry}
                  onJumpToPlate={(target) => setReaderTab(target)}
                  isOmniLoop={isOmniLoop}
                  dollPassportOverrides={dollPassportOverrides}
                  onUseDollPassport={(target) => setDollPassportTarget(target)}
                  editionSlug={metadata.slug || metadata.id}
                />
              </AnimatedSpreadStage>
            )}
          </section>
        ) : (
          <div className={activePresentationTokens.spacing.sectionGapClass}>
            {activeReferenceManifest.length > 0 && (
              <EditionReferenceColophonStrip
                referenceManifest={activeReferenceManifest}
                isAuthorView={metadata.userId === uid}
                onInspectReference={(snap) => setInspectedInlineRef(snap)}
              />
            )}
            {metadata.content.pages.map((page, i) => {
              if (readerTab !== 'continuum' && readerTab !== i) return null;
              return (
                <ScrollRevealPlate key={i} plateIndex={i}>
                  <ActSpread
                    page={page}
                    index={i}
                    totalPlates={metadata.content.pages.length}
                    zineId={metadata.id}
                    zineTitle={sanitizeEditorialCopy(metadata.title)}
                    zineTone={metadata.tone}
                    canUpscale4K={entitlements.canUpscale4K}
                    fontSizeScale={fontSizeScale}
                    isReadingMode={isReadingMode}
                    editorialPresentation={activePresentation}
                    activeCustomFont={activeCustomFont}
                    onEdit={(idx) => setStructuredEditingTarget(idx)}
                    onSavePlateToPocket={handleSavePlateToPocket}
                    isPlateSaved={savedPlateIndices.has(i)}
                    onSaveTextPlate={handleSaveActTextPlate}
                    isTextPlateSaved={savedPlateKeys.has(`act_text_${i}`)}
                    isBatchGenerating={batchActiveKeys.has(`page_${i}`)}
                    annotations={annotations}
                    treatmentPresentation={activeTreatmentPresentation}
                    treatment={zineTreatmentObject}
                    accountDefaultTreatment={accountDefaultTreatment}
                    treatmentIntensity={metadata.content.treatmentIntensity}
                    treatmentExecutionMode={metadata.content.treatmentExecutionMode}
                    treatmentScope={metadata.content.treatmentScope}
                    treatmentSelectedPlates={metadata.content.treatmentSelectedPlates}
                    onPromptChange={(idx, nextPrompt) => handlePlatePromptUpdated(idx, nextPrompt)}
                    onSavePlateTailor={(idx, updates) => handlePlateTailorUpdated(idx, updates)}
                    onImageChange={(idx, url) => handlePlateImageUpdated(idx, url)}
                    onProvenanceRecorded={(idx, rec, url, imgOverride) =>
                      handleRecordAssetProvenance(idx, rec, url, imgOverride)
                    }
                    onOpenComposer={openInlineComposer}
                    onDeleteAnnotation={handleDeleteAnnotation}
                    footnotes={editionFootnotes}
                    onSaveFootnoteToPocket={handleSaveFootnoteToPocket}
                    onSaveFootnoteToScry={handleSaveFootnoteToScry}
                    onJumpToPlate={(target) => setReaderTab(target)}
                    referenceManifest={activeReferenceManifest}
                    fallbackStarCatalog={localFallbackStarCatalog}
                    isAuthorView={metadata.userId === uid}
                    onInspectReference={(snap) => setInspectedInlineRef(snap)}
                    isOmniLoop={isOmniLoop}
                    dollPassportOverrides={dollPassportOverrides}
                    onUseDollPassport={(target) => setDollPassportTarget(target)}
                    editionSlug={metadata.slug || metadata.id}
                  />
                </ScrollRevealPlate>
              );
            })}
          </div>
        )}

        {/* PLATE 06: SEMIOTIC TOUCHPOINTS (Semiotics & Visual Directives + Triplicate Wardrobe Portal) */}
        {(readerTab === 'continuum' || readerTab === 'semiotic') && (
          <SemioticTouchpointsPlate
            plate={semioticTouchpoints}
            zineId={metadata.id}
            zineTitle={sanitizeEditorialCopy(metadata.title)}
            canLinkWardrobeCommerce={entitlements.canLinkWardrobeCommerce}
            isReadingMode={isReadingMode}
            onEdit={() => setStructuredEditingTarget(0)}
            onUpdatePlate={handleUpdateSemioticPlate}
            onSaveObjectToPocket={handleSaveTouchpointObject}
            onSaveLexiconToPocket={handleSaveTouchpointLexicon}
            onExploreInScry={handleExploreInScry}
            isPlateSaved={savedPlateKeys.has('semiotic_plate')}
            onSavePlate={() =>
              handleSaveAnyPlate('semiotic_plate', {
                type: 'script',
                label: 'Semiotic Touchpoints Plate',
                data: {
                  scriptHeadline: `${sanitizeEditorialCopy(metadata.title)} · Semiotic Touchpoints`,
                  scriptBody: [
                    `Object: ${semioticTouchpoints.object.title} — ${semioticTouchpoints.object.description}`,
                    `Word: ${semioticTouchpoints.lexicon.term} (${semioticTouchpoints.lexicon.partOfSpeech}) — ${semioticTouchpoints.lexicon.definition}`,
                    `Concept: ${semioticTouchpoints.inquiry.fieldOrTopic || semioticTouchpoints.inquiry.suggestedScryQuery} — ${semioticTouchpoints.inquiry.guidingQuestion || semioticTouchpoints.inquiry.curatorialThesis || semioticTouchpoints.inquiry.observationNote || ''}`,
                  ].join('\n\n'),
                },
              })
            }
          />
        )}

        {/* LINKED TOUCHPOINT & COMMERCE CARDS FROM THE EDIT */}
        {(readerTab === 'continuum' || readerTab === 'semiotic') && (
          <ZineLinkedEditCardsSection
            cards={metadata.content.linkedEditCards || []}
            variant="zine"
            uid={uid}
            canManage={!isReadingMode && metadata.userId !== 'public_edition'}
            onAttachCards={handleAttachLinkedEditCards}
            onRemoveCard={handleRemoveLinkedEditCard}
            onOpenTheEdit={() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(
                  new CustomEvent('mimi:navigate-chamber', { detail: { chamber: 'the_edit' } })
                );
              }
            }}
          />
        )}

        {/* PLATE: BIOSEMIOTICS & SIGN PROCESS */}
        {(readerTab === 'continuum' || readerTab === 'biosemiotics') && metadata.content.biosemioticsPlate && (
          <BiosemioticsPlateComponent
            plate={metadata.content.biosemioticsPlate}
            zineTitle={sanitizeEditorialCopy(metadata.title)}
            userHandle={profile?.handle || 'subject_01'}
            onSaveToPocket={async (bioPlate) => {
              await addToPocket(uid, 'zine_card', {
                zineId: metadata.id,
                zineTitle: `${metadata.title} · Biosemiotics`,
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
            zineTitle={sanitizeEditorialCopy(metadata.title)}
            userHandle={profile?.handle || 'subject_01'}
            onSaveToPocket={async (mirrorPlate) => {
              await addToPocket(uid, 'zine_card', {
                zineId: metadata.id,
                zineTitle: `${metadata.title} · Mirror Specimen`,
                prompt: mirrorPlate.motifTitle || mirrorPlate.reflectiveInterpretation,
              });
              setRevisionNotice('Saved Mirror Specimen Plate to Pocket');
            }}
          />
        )}

        {/* PLATE: LIVE MARKET & COMPETITOR RESEARCH BRIEF (Google Search Grounded) */}
        {(readerTab === 'continuum' || readerTab === 'market') &&
          metadata.content.marketResearchPlate &&
          (!isReadingMode || metadata.content.marketResearchPlate.includedInPublication !== false) && (
            <MarketResearchPlateComponent
              plate={metadata.content.marketResearchPlate}
              zineTitle={sanitizeEditorialCopy(metadata.title)}
              zineTone={metadata.tone}
              userHandle={profile?.handle || 'subject_01'}
              isReadingMode={isReadingMode}
              onUpdatePlate={handleUpdateMarketResearchPlate}
              onToggleInclude={handleToggleMarketResearchIncluded}
              onSaveToPocket={async (marketPlate) => {
                await addToPocket(uid, 'zine_card', {
                  zineId: metadata.id,
                  zineTitle: `${metadata.title} · Market Brief`,
                  prompt: `${marketPlate.title} — ${marketPlate.executiveSummary}`,
                });
                setRevisionNotice('Saved Market & Competitor Brief to Pocket');
              }}
            />
          )}

        {readerTab === 'market' && !metadata.content.marketResearchPlate && !isReadingMode && (
          <section
            data-testid="market-brief-empty-generator"
            className="w-full my-8 rounded-[15px] border border-stone-200 dark:border-stone-800 bg-[#FBF9F5] dark:bg-stone-950 p-6 sm:p-10 space-y-4"
          >
            <div className="space-y-1">
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400">
                Plate MKT.001 · Live Google Search Grounding
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl text-stone-900 dark:text-stone-100">
                Add a Market &amp; Competitor Research Brief
              </h2>
              <p className="text-sm text-stone-600 dark:text-stone-400 max-w-2xl">
                Compile cited facts, recent news, and a competitor comparison table on any company, brand, or sector and attach it to this issue.
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleGenerateOnDemandMarketBrief(marketBriefDraftSubject);
              }}
              className="flex flex-col sm:flex-row gap-2.5 max-w-2xl"
            >
              <input
                type="text"
                value={marketBriefDraftSubject}
                onChange={(e) => setMarketBriefDraftSubject(e.target.value)}
                placeholder="Company, product, or market topic"
                className="flex-1 min-h-[42px] px-3.5 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:border-[#0D7A53]"
              />
              <button
                type="submit"
                disabled={isGeneratingMarketBrief || !marketBriefDraftSubject.trim()}
                className="min-h-[42px] px-5 py-2 rounded-lg bg-[#0D7A53] hover:bg-[#0B6746] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isGeneratingMarketBrief ? 'Researching Live…' : 'Compile Market Brief'}
              </button>
            </form>
            {marketBriefError && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                {marketBriefError}
              </p>
            )}
          </section>
        )}

        {/* PLATE 07: EDITORIAL CALIBRATION — Semantic Aesthetic Correspondence Engine (+ optional collapsible Celestial Lens) */}
        {(readerTab === 'continuum' || readerTab === 'celestial') && (
          <EditorialCalibrationPlate
            record={editorialCalibration}
            issueTitle={sanitizeEditorialCopy(metadata.title)}
            issueExcerpt={
              sanitizeEditorialCopy(
                metadata.content.oracular_mirror || metadata.content.expanded_reflection || ''
              )
            }
            curatorialNote={sanitizeEditorialCopy(metadata.content.oracular_mirror || '')}
            colorAtmosphereNote={sanitizeEditorialCopy(
              metadata.content.analysis?.colorTheory || metadata.content.ambientDirection || ''
            )}
            archivalFramingNote={sanitizeEditorialCopy(metadata.content.expanded_reflection || '')}
            curatorHandle={metadata.userHandle || profile?.handle}
            registerLabel={metadata.tone || metadata.content.archetype_identity}
            accessionCode={`ACC. ${metadata.id.slice(-6).toUpperCase()}`}
            plateTopics={editorialPlateTopics}
            isReadingMode={isReadingMode}
            onChangeRecord={handleUpdateEditorialCalibration}
            onApplyToIssue={(applied) =>
              handleUpdateEditorialCalibration(
                applied,
                `Applied ${applied.workingDirections[applied.selectedDirectionId].label} tokens to this issue`
              )
            }
            onResetIssueTokens={() =>
              handleUpdateEditorialCalibration(
                { ...editorialCalibration, appliedToIssue: false },
                'Reset issue tokens to default presentation'
              )
            }
            onPromoteToTailor={handlePromoteCalibrationToTailor}
            onSendToLoom={onSendToLoom ? () => onSendToLoom(metadata) : undefined}
            shareBrandingMode={
              metadata.shareBrandingMode || metadata.content.shareBrandingMode || 'cover'
            }
            onChangeShareBrandingMode={(nextMode) => {
              const updatedContent: ZineContent = {
                ...metadata.content,
                shareBrandingMode: nextMode,
                editorialCalibration,
                semioticTouchpoints,
                screenwritePlate,
                conclusionPlate,
              };
              const updatedZine: ZineMetadata = {
                ...metadata,
                shareBrandingMode: nextMode,
                content: updatedContent,
              };
              setMetadata(updatedZine);
              saveZineLocally(updatedZine, uid);
              setRevisionNotice(
                nextMode === 'calibration'
                  ? 'Share & OpenGraph card will lead with Calibration branding.'
                  : 'Share & OpenGraph card will lead with Edition Cover.'
              );
            }}
            celestialLensNode={
              hasAuthorizedCelestial ? (
                <CelestialCalibrationPlate
                  plate={celestialCalibration}
                  onToggleInclude={handleToggleCelestialIncluded}
                  onUpdatePlate={handleUpdateCelestialPlate}
                  zineTitle={sanitizeEditorialCopy(metadata.title)}
                  zineArchetype={metadata.content.archetype_identity}
                  zineTone={metadata.tone}
                  seedPrompt={metadata.content.seedPrompt}
                  createdAtMs={metadata.timestamp}
                  isReadingMode={isReadingMode}
                  defaultExpanded={true}
                  isPlateSaved={savedPlateKeys.has('celestial_plate')}
                  onSavePlate={() =>
                    handleSaveAnyPlate('celestial_plate', {
                      type: 'script',
                      label: 'Celestial Calibration Plate',
                      data: {
                        scriptHeadline: `${sanitizeEditorialCopy(metadata.title)} · Celestial Calibration (${[celestialCalibration.sunSign, celestialCalibration.moonSign, celestialCalibration.risingSign].filter(Boolean).join(' / ')})`,
                        scriptBody: [
                          celestialCalibration.bigThreeSynthesis?.headline || celestialCalibration.narrativeMotif,
                          celestialCalibration.bigThreeSynthesis?.interplay || celestialCalibration.temperamentSummary,
                          celestialCalibration.bigThreeSynthesis?.editorialResonance,
                          celestialCalibration.bigThreeSynthesis?.creativeDirective || celestialCalibration.astrologicalInsight,
                          celestialCalibration.bigThreeSynthesis?.ritualPrompt,
                        ]
                          .filter(Boolean)
                          .join('\n\n'),
                        colors: (celestialCalibration.chromaticCalibration || []).map((s) => s.hex),
                      },
                    })
                  }
                  savedProfileCelestial={
                    hasConfiguredCelestialProfile(profile?.celestialProfile)
                      ? profile!.celestialProfile
                      : null
                  }
                />
              ) : undefined
            }
          />
        )}

        {/* OPTIONAL ADDED PLATE: USER TASTE READING (Profile opt-in; prompt block private unless opted in) */}
        {(readerTab === 'continuum' || readerTab === 'celestial') && (() => {
          const attachedTastePlate = metadata.content.tasteReadingPlate || null;
          const profileTasteOptIn = profile?.tasteReadingProfile || null;
          const canShowInReader = isPublishableTasteReadingPlate(attachedTastePlate);

          if (isReadingMode) {
            if (!canShowInReader) return null;
            return (
              <TasteReadingCard
                reading={attachedTastePlate!}
                variant="plate"
                isReadingMode
                defaultExpanded={false}
              />
            );
          }

          if (attachedTastePlate?.enabled) {
            return (
              <TasteReadingCard
                reading={attachedTastePlate}
                variant="plate"
                isReadingMode={false}
                defaultExpanded={false}
                onToggleIncludeInIssue={(nextIncluded) => {
                  const updatedPlate = {
                    ...attachedTastePlate,
                    includedInPublication: nextIncluded,
                  };
                  const updatedZine: ZineMetadata = {
                    ...metadata,
                    content: {
                      ...metadata.content,
                      tasteReadingPlate: updatedPlate,
                      editorialCalibration,
                      semioticTouchpoints,
                      screenwritePlate,
                      conclusionPlate,
                    },
                  };
                  setMetadata(updatedZine);
                  saveZineLocally(updatedZine, uid);
                  setRevisionNotice(
                    nextIncluded
                      ? 'Taste Reading plate will appear on this edition.'
                      : 'Taste Reading plate hidden on share for this edition.'
                  );
                }}
              />
            );
          }

          if (profileTasteOptIn?.enabled) {
            return (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-nous-border/80 bg-[#FAF8F4]/70 dark:bg-stone-900/40 px-4 py-3">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                  Taste Reading available as an added plate (prompt block{' '}
                  {profileTasteOptIn.includePromptBlock ? 'shared' : 'private'})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const snapshot = buildTasteReadingSnapshot({
                      uid,
                      profile,
                      existing: {
                        ...profileTasteOptIn,
                        includedInPublication: true,
                      },
                    });
                    const updatedZine: ZineMetadata = {
                      ...metadata,
                      content: {
                        ...metadata.content,
                        tasteReadingPlate: snapshot,
                        editorialCalibration,
                        semioticTouchpoints,
                        screenwritePlate,
                        conclusionPlate,
                      },
                    };
                    setMetadata(updatedZine);
                    saveZineLocally(updatedZine, uid);
                    setRevisionNotice('Added Taste Reading plate to this edition.');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-nous-border bg-nous-surface text-xs font-medium text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer whitespace-nowrap"
                >
                  + Attach Taste Reading Plate
                </button>
              </div>
            );
          }

          return null;
        })()}

        {/* ARCHITECTURAL BLUEPRINT — Luminous White Surface with Botanical Ink (#109E6C) Grid */}
        {(readerTab === 'continuum' || readerTab === 'conclusion') && (() => {
          const cleanConclusion = sanitizeEditorialCopy(
            metadata.content.structuralConclusion ||
              conclusionPlate.finalEditorialObservation ||
              'Composure becomes the final architectural revision.'
          );
          const cleanQuestion = sanitizeEditorialCopy(
            conclusionPlate.centralQuestionRevisited || metadata.content.oracular_mirror
          );
          const firstDiscovery = sanitizeEditorialCopy(
            conclusionPlate.keyDiscoveries?.[0] ||
              metadata.content.pages[0]?.headline ||
              'Primary structural motif registered.'
          );
          const firstTension = sanitizeEditorialCopy(
            conclusionPlate.unresolvedTensions?.[0] ||
              metadata.content.pages[metadata.content.pages.length - 1]?.headline ||
              'Counter-tension held in reserve for the sequel issue.'
          );
          const debrisModel = extractRawDebrisAndDirectives(
            metadata,
            activeLensBadges.join(' · ')
          );
          const isPublicProjectedRead = metadata.userId === 'public_edition';
          const canShowSourceNotes =
            !isPublicProjectedRead ||
            (metadata.shareSourceNotes ?? metadata.content.shareSourceNotes) !== false;
          const fullSourcePromptText = debrisModel.rawInput;

          return (
            <section
              data-testid="architectural-blueprint-chamber"
              className="py-10 md:py-14 break-inside-avoid"
            >
              <div
                className="relative rounded-[15px] border border-[#109E6C]/35 dark:border-[#109E6C]/40 bg-white dark:bg-[#0F1714] text-[#171413] dark:text-[#F2F7F5] p-5 sm:p-9 space-y-6 overflow-hidden shadow-[0_1px_3px_rgba(20,20,19,0.04),0_14px_32px_-16px_rgba(16,158,108,0.16)]"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(16,158,108,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(16,158,108,0.14) 1px, transparent 1px)',
                  backgroundSize: '28px 28px',
                }}
              >
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#109E6C]/22 dark:border-[#109E6C]/25 pb-5">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] dark:text-[#34D399] font-semibold">
                      <span>Closing Specification</span>
                    </div>
                    <h3 className="font-serif italic text-3xl sm:text-5xl text-[#171413] dark:text-[#F2F7F5] leading-[1.08]">
                      {toEditorialTitleCase(sanitizeEditorialCopy(conclusionPlate.title))}
                    </h3>
                  </div>
                  <div className="no-print flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="save-conclusion-text-plate-btn"
                      onClick={() =>
                        handleSaveAnyPlate('conclusion_text', {
                          type: 'script',
                          label: 'Closing Specification Plate',
                          data: {
                            scriptHeadline: `${sanitizeEditorialCopy(metadata.title)} · ${sanitizeEditorialCopy(conclusionPlate.title)}`,
                            scriptBody: [
                              cleanConclusion,
                              cleanQuestion,
                              `${firstDiscovery} — ${firstTension}`,
                            ]
                              .filter(Boolean)
                              .join('\n\n'),
                          },
                        })
                      }
                      disabled={savedPlateKeys.has('conclusion_text')}
                      className={`px-3.5 py-1.5 rounded-[10px] border font-mono text-[9.5px] uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        savedPlateKeys.has('conclusion_text')
                          ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                          : 'border-[#109E6C]/40 bg-white/95 dark:bg-[#109E6C]/15 text-[#0D7A53] dark:text-[#6EE7B7] hover:bg-[#E6F7F0]'
                      }`}
                    >
                      {savedPlateKeys.has('conclusion_text') ? <Check size={11} /> : <Bookmark size={11} />}
                      <span>{savedPlateKeys.has('conclusion_text') ? 'Plate Saved' : 'Save Plate'}</span>
                    </button>
                    {!isReadingMode && (
                      <button
                        type="button"
                        onClick={() => handleSelectiveInstrumentRefresh('conclusion')}
                        className="px-3.5 py-1.5 rounded-[10px] border border-[#109E6C]/40 bg-white/95 dark:bg-[#109E6C]/15 hover:bg-[#E6F7F0] dark:hover:bg-[#109E6C]/25 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-[#6EE7B7] font-semibold transition-colors cursor-pointer"
                      >
                        Refresh Spec
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <article className="rounded-[15px] border border-[#109E6C]/28 dark:border-[#109E6C]/30 bg-white/94 dark:bg-[#131F1A]/94 backdrop-blur-[1px] p-5 sm:p-6 space-y-2.5 shadow-[0_1px_2px_rgba(16,158,108,0.06)]">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-[#34D399] font-semibold">
                      01 · Closing Thesis
                    </span>
                    <p className="font-serif italic text-lg text-[#171413] dark:text-[#F2F7F5] leading-relaxed">
                      {normalizeEditorialSentenceCase(cleanConclusion)}
                    </p>
                  </article>

                  <article className="rounded-[15px] border border-[#109E6C]/28 dark:border-[#109E6C]/30 bg-white/94 dark:bg-[#131F1A]/94 backdrop-blur-[1px] p-5 sm:p-6 space-y-2.5 shadow-[0_1px_2px_rgba(16,158,108,0.06)]">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-[#34D399] font-semibold">
                      02 · Central Question
                    </span>
                    <p className="font-serif text-[15px] text-[#2B302E] dark:text-[#DFEBE6] leading-relaxed">
                      {normalizeEditorialSentenceCase(cleanQuestion)}
                    </p>
                  </article>

                  <article className="rounded-[15px] border border-[#109E6C]/28 dark:border-[#109E6C]/30 bg-white/94 dark:bg-[#131F1A]/94 backdrop-blur-[1px] p-5 sm:p-6 space-y-2.5 shadow-[0_1px_2px_rgba(16,158,108,0.06)]">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-[#34D399] font-semibold">
                      03 · Source Prompt
                    </span>
                    {canShowSourceNotes ? (
                      <p className="font-serif italic text-base text-[#2B302E] dark:text-[#DFEBE6] leading-relaxed whitespace-pre-wrap break-words">
                        “{fullSourcePromptText}”
                      </p>
                    ) : (
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-nous-subtle">
                        Source notes hidden for shared view by creator.
                      </p>
                    )}
                  </article>

                  <article className="rounded-[15px] border border-[#109E6C]/28 dark:border-[#109E6C]/30 bg-white/94 dark:bg-[#131F1A]/94 backdrop-blur-[1px] p-5 sm:p-6 space-y-2.5 shadow-[0_1px_2px_rgba(16,158,108,0.06)]">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-[#34D399] font-semibold">
                      04 · Discovery &amp; Tension
                    </span>
                    <p className="font-serif text-[15px] text-[#2B302E] dark:text-[#DFEBE6] leading-relaxed">
                      {firstDiscovery} — {firstTension}
                    </p>
                  </article>
                </div>
              </div>
            </section>
          );
        })()}

        {/* CREATOR-DROPPED FEATURED LINKS & PROMO DISPATCH */}
        {(() => {
          const featuredCreatorLinks = resolveZineFeaturedLinks(metadata);
          if (featuredCreatorLinks.length === 0) return null;
          return (
            <ZineFeaturedLinksSection
              links={featuredCreatorLinks}
              variant="zine"
              authorHandle={metadata.userHandle}
            />
          );
        })()}

        {/* SOURCE PROMPT + EDITION-SPECIFIC PROVOCATION + CONTINUUM LAUNCH */}
        {(() => {
          const debrisModel = extractRawDebrisAndDirectives(
            metadata,
            activeLensBadges.join(' · ')
          );
          const isPublicProjectedRead = metadata.userId === 'public_edition';
          const shareSourceNotesEnabled =
            (metadata.shareSourceNotes ?? metadata.content.shareSourceNotes) !== false;
          const canShowSourceNotes = !isPublicProjectedRead || shareSourceNotesEnabled;
          const sourceUploads = resolveZineSourceUploads(metadata, {
            forPublicShare: isPublicProjectedRead,
          });
          const cleanProvocation = sanitizeEditorialCopy(
            resolveEditionProvocation({
              ...metadata.content,
              title: metadata.title,
            })
          );
          const prov = metadata.content.sessionProvenance;
          const cfg = metadata.content.studioConfig?.studio;
          const privacy = prov?.privacy || cfg?.governance?.privacy || 'private';

          const handleToggleShareSourceNotes = () => {
            const nextEnabled = !shareSourceNotesEnabled;
            const ownerKey = metadata.userId || profile?.uid || 'ghost_user';
            const updated: ZineMetadata = {
              ...metadata,
              shareSourceNotes: nextEnabled,
              content: {
                ...metadata.content,
                shareSourceNotes: nextEnabled,
              },
            };
            setMetadata(updated);
            saveZineLocally(updated, ownerKey);
            saveZineToProfile(
              uid,
              updated.userHandle || profile?.handle || 'subject_01',
              updated.userAvatar || profile?.photoURL,
              updated.content,
              updated.tone,
              updated.coverImageUrl || undefined,
              updated.isDeepThinking,
              { existing: updated, existingId: updated.id }
            ).catch(() => {});
          };

          return (
            <section className="py-16 md:py-24 border-t border-nous-border text-center space-y-14">
              {/* Full Verbatim Source Prompt Reference */}
              {canShowSourceNotes && (
                <div
                  data-testid="zine-full-source-prompt-panel"
                  className="max-w-3xl mx-auto space-y-3"
                >
                  <span className="block font-mono text-[9.5px] uppercase tracking-[0.24em] text-nous-subtle">
                    Source Prompt · {debrisModel.rawLogId}
                  </span>
                  <p className="font-serif italic text-[15px] sm:text-base text-nous-subtle leading-relaxed px-4 whitespace-pre-wrap break-words text-left sm:text-center">
                    “{debrisModel.rawInput}”
                  </p>
                </div>
              )}

              {/* Centered Edition-Specific Provocation for Next Continuum Piece */}
              <div className="max-w-3xl mx-auto space-y-6 pt-4">
                <div className="flex items-center justify-center gap-4 text-[10px] font-mono uppercase tracking-[0.28em] text-[#8B1E24] dark:text-red-400 font-semibold">
                  <span className="w-10 h-px bg-nous-border" />
                  <span>Provocation · Next Continuum</span>
                  <span className="w-10 h-px bg-nous-border" />
                </div>

                <blockquote
                  data-testid="zine-unique-provocation"
                  className="font-serif italic text-2xl sm:text-4xl md:text-[42px] text-nous-text leading-[1.3]"
                >
                  “{normalizeEditorialSentenceCase(cleanProvocation)}”
                </blockquote>

                <p className="font-sans text-xs text-nous-subtle max-w-xl mx-auto">
                  Use this prompt to branch a new Continuum piece directly from this edition.
                </p>

                <div className="no-print pt-3 flex flex-wrap items-center justify-center gap-3">
                  {entitlements.canChainContinuum && (
                    <button
                      type="button"
                      data-testid="provocation-continuum-cta"
                      onClick={handleTriggerContinuum}
                      className="px-7 py-3 rounded-full bg-[#8B1E24] hover:bg-[#6E161B] text-white font-mono text-[10.5px] font-semibold uppercase tracking-[0.24em] inline-flex items-center gap-2 shadow-md transition-colors cursor-pointer"
                    >
                      <ArrowDown size={13} />
                      <span>Write Next Continuum</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleAnchorProvocation}
                    disabled={anchoredProvocation}
                    className="px-5 py-3 rounded-full border border-nous-border bg-white/80 dark:bg-zinc-900 hover:border-nous-text text-nous-text font-mono text-[10px] uppercase tracking-[0.2em] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {anchoredProvocation ? <Check size={12} className="text-[#0D7A53]" /> : <Bookmark size={12} />}
                    <span>{anchoredProvocation ? 'Anchored' : 'Anchor Provocation'}</span>
                  </button>
                </div>
              </div>

              {/* COLLAPSED SOURCE NOTES DRAWER (Full Source Prompt + Source Uploads + Share Visibility Toggle) */}
              {canShowSourceNotes && (
                <div className="no-print pt-6 max-w-3xl mx-auto space-y-6">
                  <button
                    type="button"
                    data-testid="access-raw-debris-toggle"
                    aria-expanded={showRawDebrisDrawer}
                    onClick={() => setShowRawDebrisDrawer((prev) => !prev)}
                    className="px-6 py-2.5 rounded-[10px] border border-nous-text/40 hover:border-nous-text bg-white/80 dark:bg-zinc-900 font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-nous-text transition-colors cursor-pointer"
                  >
                    {showRawDebrisDrawer
                      ? 'Hide Source Notes'
                      : sourceUploads.length > 0
                      ? `Source Notes · ${sourceUploads.length} ${sourceUploads.length === 1 ? 'Upload' : 'Uploads'}`
                      : 'Source Notes'}
                  </button>

                  {showRawDebrisDrawer && (
                    <div
                      data-testid="raw-debris-drawer-panel"
                      className="text-left rounded-[15px] border border-nous-border bg-white dark:bg-zinc-900/90 p-6 sm:p-8 space-y-6 shadow-sm animate-in fade-in duration-150"
                    >
                      {/* Creator Share Visibility Toggle for Source Notes & Uploads */}
                      {!isPublicProjectedRead && !isReadingMode && (
                        <div
                          data-testid="source-notes-share-visibility-bar"
                          className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[12px] border border-nous-border bg-[#F9F8F6] dark:bg-black/30"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-nous-text font-semibold">
                              Share Link Visibility · Source Notes &amp; Uploads
                            </span>
                            <p className="font-sans text-xs text-nous-subtle">
                              {shareSourceNotesEnabled
                                ? 'On — visitors opening your share link will see the full source prompt and attached uploads.'
                                : 'Off — source prompt and attached uploads stay private and are hidden on share links.'}
                            </p>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={shareSourceNotesEnabled}
                            data-testid="source-notes-share-visibility-toggle"
                            onClick={handleToggleShareSourceNotes}
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border font-mono text-[10px] uppercase tracking-[0.16em] font-semibold transition-colors cursor-pointer shrink-0 ${
                              shareSourceNotesEnabled
                                ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                                : 'border-nous-border bg-white dark:bg-zinc-800 text-nous-subtle hover:text-nous-text'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                shareSourceNotesEnabled ? 'bg-white' : 'bg-nous-subtle/60'
                              }`}
                            />
                            <span>{shareSourceNotesEnabled ? 'Visible on Share' : 'Hidden on Share'}</span>
                          </button>
                        </div>
                      )}

                      {/* 1. SOURCE INPUT (THE IMPULSE) — Full verbatim prompt with line breaks intact */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#8B1E24] dark:text-red-400 font-bold">
                            RAW DEBRIS // FULL SOURCE PROMPT
                          </span>
                          <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                            {debrisModel.rawLogId}
                          </span>
                        </div>
                        <div
                          data-testid="raw-debris-user-input-slip"
                          className="p-4 sm:p-5 rounded-[12px] border border-nous-border bg-[#F9F8F6] dark:bg-black/30"
                        >
                          <p className="font-serif italic text-[15px] leading-relaxed text-nous-text whitespace-pre-wrap break-words">
                            {debrisModel.rawInput}
                          </p>
                        </div>
                      </div>

                      {/* 2. SOURCE UPLOADS // CREATOR STUDIO ATTACHMENTS */}
                      {sourceUploads.length > 0 && (
                        <div
                          data-testid="source-notes-uploads-section"
                          className="space-y-3 pt-2 border-t border-nous-border/70"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="block font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                              SOURCE UPLOADS // ATTACHED MEDIA ({sourceUploads.length})
                            </span>
                            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                              {shareSourceNotesEnabled ? 'Included in share' : 'Private only'}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {sourceUploads.map((upload, uIdx) => (
                              <div
                                key={`${upload.url}-${uIdx}`}
                                data-testid="source-notes-upload-card"
                                className="rounded-[12px] border border-nous-border bg-[#F9F8F6] dark:bg-black/30 overflow-hidden flex flex-col"
                              >
                                {upload.type === 'image' && upload.url?.trim() && (
                                  <a
                                    href={upload.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block aspect-[4/3] bg-[#141413] overflow-hidden"
                                  >
                                    <img
                                      src={upload.url.trim()}
                                      alt={upload.name}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                                    />
                                  </a>
                                )}
                                {upload.type === 'video' && upload.url?.trim() && (
                                  <div className="aspect-[16/10] bg-[#141413]">
                                    <video
                                      src={upload.url.trim()}
                                      controls
                                      playsInline
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                )}
                                {upload.type === 'audio' && upload.url?.trim() && (
                                  <div className="p-3 bg-[#141413]/5 dark:bg-white/5">
                                    <audio src={upload.url.trim()} controls className="w-full h-9" />
                                  </div>
                                )}
                                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-sans text-xs font-medium text-nous-text truncate">
                                      {upload.name}
                                    </p>
                                    {upload.roleLabel && (
                                      <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                                        {upload.roleLabel}
                                      </span>
                                    )}
                                  </div>
                                  <a
                                    href={upload.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Open source file"
                                    className="p-1.5 rounded-lg border border-nous-border text-nous-subtle hover:text-nous-text shrink-0"
                                  >
                                    <ExternalLink size={12} />
                                  </a>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 3. EDITORIAL DIRECTIVES (THE ENGINE) — Compact 10px-11px Monospace Key-Value Badges */}
                      <div className="space-y-2.5 pt-2 border-t border-nous-border/70">
                        <span className="block font-mono text-[10px] uppercase tracking-[0.24em] text-nous-subtle font-semibold">
                          EDITORIAL DIRECTIVES // ENGINE PARAMETERS
                        </span>
                        <div
                          data-testid="raw-debris-directive-badges"
                          className="flex flex-wrap gap-2"
                        >
                          {debrisModel.directives.map((badge) => (
                            <span
                              key={badge.key}
                              className="px-2.5 py-1 border border-nous-border bg-[#F9F8F6] dark:bg-white/5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-nous-text"
                            >
                              <span className="text-nous-subtle">{badge.key}:</span>{' '}
                              <span className="font-semibold">{badge.value}</span>
                            </span>
                          ))}
                        </div>
                      </div>

                    {/* 3. CONSOLIDATED COLOPHON & PROVENANCE (Two-Layer Context Colophon + Author Boundary) */}
                    <div
                      data-testid="colophon-session-provenance"
                      className="pt-4 border-t border-nous-border/70 space-y-4"
                    >
                      {(() => {
                        const ownerKey = metadata.userId || profile?.uid || 'ghost_user';
                        const inquiries = getLocalValidatedInquiries(ownerKey);
                        const linkedInq =
                          (metadata.validatedInquiryId
                            ? inquiries.find((i) => i.id === metadata.validatedInquiryId)
                            : undefined) ||
                          inquiries.find((i) => i.linkedZineIds.includes(metadata.id)) ||
                          null;
                        const effectiveVisibility =
                          metadata.visibility || (metadata.isPublic ? 'public' : 'private');
                        const aperture = projectPublicAperture(metadata, {
                          visibility: effectiveVisibility,
                        });
                        const compiledColophon = compileEditionContextColophon({
                          zine: metadata,
                          linkedInquiry: linkedInq,
                          apertureReport: aperture.apertureReport,
                          operationReceipts: getAuthorizedOperationRecords(),
                          visibility: effectiveVisibility,
                        });
                        const authorRefs = extractAuthorCuratedReferences(metadata, linkedInq);
                        return (
                          <ContextColophonCard
                            colophon={compiledColophon}
                            mode="author"
                            compact
                            authorReferences={authorRefs}
                            onToggleReferenceDisclosure={
                              !isReadingMode
                                ? (ref, nextInclude) => {
                                    const updated = setZineReferenceDisclosure(
                                      metadata,
                                      ref,
                                      nextInclude
                                    );
                                    setMetadata(updated);
                                    saveZineLocally(updated, ownerKey);
                                    saveZineToProfile(
                                      uid,
                                      updated.userHandle || profile?.handle || 'subject_01',
                                      updated.userAvatar || profile?.photoURL,
                                      updated.content,
                                      updated.tone,
                                      updated.id,
                                      updated.isDeepThinking
                                    ).catch(() => {});
                                  }
                                : undefined
                            }
                          />
                        );
                      })()}

                      <div className="font-mono text-[10.5px] text-nous-subtle space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>
                            Issue {metadata.id} · Rev {metadata.revisionNumber || 1} · {String(privacy)}
                          </span>
                          {metadata.content.editorialValidation && (
                            <span>
                              Editorial Audit: {metadata.content.editorialValidation.overallScore}/100 (
                              {metadata.content.editorialValidation.passed ? 'Verified' : 'Archival Draft'})
                            </span>
                          )}
                        </div>
                        {debrisModel.provenanceNote && (
                          <p className="text-nous-text/80">{debrisModel.provenanceNote}</p>
                        )}
                      </div>

                      {metadata.content.referenceLedger && metadata.content.referenceLedger.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <span className="block text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle">
                            GROUNDING REFERENCES ({metadata.content.referenceLedger.length})
                          </span>
                          <ul className="space-y-1">
                            {metadata.content.referenceLedger.map((ref, idx) => (
                              <li key={idx} className="truncate">
                                <a
                                  href={ref.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="underline hover:text-nous-text"
                                >
                                  [{idx + 1}] {ref.title || ref.domain || ref.uri}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {Array.isArray(metadata.content.materialIndex) &&
                        metadata.content.materialIndex.length > 0 && (
                          <div className="pt-2">
                            <MaterialIndexPanel
                              entries={metadata.content.materialIndex}
                              mode="creator"
                            />
                          </div>
                        )}
                    </div>
                  </div>
                  )}
                </div>
              )}

              <div className="pt-6 select-none pointer-events-none flex flex-col items-center justify-center opacity-30">
                <MimiWordmark height={52} title="Mimi::you" className="text-nous-text mx-auto" />
                <span className="font-mono text-[9.5px] uppercase tracking-[0.42em] text-nous-text mt-2">
                  END OF ISSUE
                </span>
              </div>
            </section>
          );
        })()}

        {/* Reader's Margin & Context Annotations */}
        <section className="no-print pt-8 border-t border-nous-border/70">
          <AnnotationMargin
            zineId={metadata.id}
            zineTitle={metadata.title}
            zineCoverImageUrl={typeof metadata.coverImageUrl === 'string' ? metadata.coverImageUrl : undefined}
            zineSlug={metadata.slug}
            authorHandle={profile?.handle || 'subject_01'}
          />
        </section>

        {/* Echo Chamber */}
        <div className="no-print">
          <EchoChamber zineId={metadata.id} />
        </div>

        {/* Proscenium Reader Comments */}
        {(isZineEligibleForComments(metadata) ||
          Boolean(user && !user.isAnonymous && metadata.userId === user.uid) ||
          (metadata.visibility === 'unlisted' && metadata.allowComments !== false)) && (
          <div className="no-print" data-testid="zine-reader-comments-section">
            <ZineCommentSection zineMetadata={metadata} variant="inline" />
          </div>
        )}
        {/* Saved Read-Aloud Recitations Shelf (renders only when clips exist on this Zine) */}
        {Array.isArray(metadata.content?.readAloudAudio) &&
          metadata.content.readAloudAudio.length > 0 && (
            <section
              aria-label="Saved read-aloud recitations"
              data-testid="reader-saved-read-aloud-shelf"
              className="no-print mt-10 pt-6 border-t border-nous-border space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 block">
                    Saved Read-Aloud Recitations · {metadata.content.readAloudAudio.length}
                  </span>
                  <p className="text-xs text-nous-subtle">
                    Cached locally in this edition and your Pocket archive.
                  </p>
                </div>
              </div>
              <SavedReadAloudClipsList
                uid={user?.uid}
                activeZine={metadata}
                variant="adaptive"
              />
            </section>
          )}
      </div>

      {/* UNIFIED BOTTOM FLOATING PILL (1-TAP PLAY MIMI · AOEDE + SLIDE TO REVEAL TRANSLATION & READER TOOLBAR) */}
      <UnifiedReaderActionPill
        activeZine={metadata}
        uid={user?.uid}
        isReadAloudOpen={isReadAloudOpen}
        readAloudState={readAloudSnapshot}
        readAloudControllerRef={readAloudControllerRef}
        onToggleReadAloud={() => {
          if (isPlayingVoiceover) {
            void toggleVoiceover();
          }
          setIsReadAloudOpen((prev) => !prev);
        }}
        isPlayingVoiceover={isPlayingVoiceover}
        isLoadingVoiceover={isLoadingVoiceover}
        onToggleVoiceover={() => void toggleVoiceover()}
        showArchivistOracleModal={showArchivistOracleModal}
        onOpenArchivistOracle={() => setShowArchivistOracleModal(true)}
        readingMode={activePresentation.readingMode}
        onToggleReadingMode={() =>
          handleNonDestructiveRestyle({
            ...activePresentation,
            readingMode: activePresentation.readingMode === 'spread' ? 'scroll' : 'spread',
          })
        }
        onOpenOutputs={() => setShowOutputsSheet(true)}
        showTrailerModal={showTrailerModal}
        onOpenTrailer={() => setShowTrailerModal(true)}
        onTriggerContinuum={handleTriggerContinuum}
      />

      {/* Circulate Modal (Audience Permissions: Proscenium Public, Searchable Unlisted Link, Private Takedown) */}
      <CirculateModal
        isOpen={showCirculateModal}
        onClose={() => setShowCirculateModal(false)}
        zine={{
          ...metadata,
          editorialPresentation: activePresentation,
          content: {
            ...metadata.content,
            editorialPresentation: activePresentation,
            semioticTouchpoints,
            celestialCalibration: hasAuthorizedCelestial
              ? celestialCalibration
              : metadata.content.celestialCalibration,
            screenwritePlate,
            conclusionPlate,
          },
        }}
        authorHandle={profile?.handle || 'subject_01'}
        onSuccess={(snapshot) => {
          const syncedVisibility: PublicationVisibility =
            snapshot.visibility === 'public' || snapshot.visibility === 'unlisted'
              ? snapshot.visibility
              : 'private';
          saveZinePublication({
            id: snapshot.id || `pub_${metadata.id}`,
            zineId: metadata.id,
            slug: snapshot.shareSlug,
            shareToken: snapshot.shareToken || `shr_${metadata.id}`,
            canonicalUrl: syncedVisibility === 'public' ? snapshot.publishedUrl : undefined,
            unlistedShareUrl:
              snapshot.unlistedUrl ||
              (syncedVisibility === 'unlisted' ? snapshot.publishedUrl : undefined),
            visibility: syncedVisibility,
            allowComments: snapshot.allowAnnotations,
            allowDownloadPdf: true,
            allowEmbed: syncedVisibility !== 'private',
            allowSearchIndexing: syncedVisibility === 'public',
            publishedAt: new Date(snapshot.publishedAt || Date.now()).toISOString(),
          });
          liveBaselineRef.current = {
            zineId: metadata.id,
            signature: computeEditionLiveSignature(metadata),
          };
          setMetadata((prev) => ({
            ...prev,
            slug: snapshot.shareSlug || prev.slug,
            visibility: syncedVisibility,
            isPublic: syncedVisibility === 'public',
          }));
          setPublicationVersion((v) => v + 1);
          setRevisionNotice(
            syncedVisibility === 'public'
              ? 'Published live on Proscenium.'
              : syncedVisibility === 'unlisted'
              ? 'Unlisted circulation link (/s/) is live (excluded from Proscenium & search).'
              : 'Revoked to Private — removed from Proscenium & external links.'
          );
        }}
      />

      {/* Unified Destination-Based Zine Outputs Sheet */}
      <ZineOutputsSheet
        isOpen={showOutputsSheet}
        onClose={() => setShowOutputsSheet(false)}
        zine={{
          ...metadata,
          editorialPresentation: activePresentation,
          content: {
            ...metadata.content,
            editorialPresentation: activePresentation,
            semioticTouchpoints,
            celestialCalibration: hasAuthorizedCelestial ? celestialCalibration : metadata.content.celestialCalibration,
            screenwritePlate,
            conclusionPlate,
          },
        }}
        onOpenPressProof={() => setShowExportModal(true)}
        onOpenZipBundle={() => setShowZipBundleModal(true)}
        onOpenQrCode={() => setShowQrModal(true)}
        onOpenShare={() => setShowSocialFallbackMenu(true)}
        onOpenEmbed={() => setShowEmbedModal(true)}
        onOpenPublish={() => setShowCirculateModal(true)}
        onOpenTrailer={() => setShowTrailerModal(true)}
        onSendToLoom={onSendToLoom}
      />

      {/* Cinematic Edition Trailer Screening Room */}
      <ZineTrailerModal
        isOpen={showTrailerModal}
        onClose={() => setShowTrailerModal(false)}
        zine={{
          ...metadata,
          editorialPresentation: activePresentation,
          content: {
            ...metadata.content,
            editorialPresentation: activePresentation,
            semioticTouchpoints,
            celestialCalibration: hasAuthorizedCelestial
              ? celestialCalibration
              : metadata.content.celestialCalibration,
            screenwritePlate,
            conclusionPlate,
          },
        }}
        onSaveTrailer={(cut, opts) => {
          const livingCoverEnabled = opts?.enableLivingCover ?? true;
          setMetadata((prev) => ({
            ...prev,
            mediaBindings: {
              ...prev.mediaBindings,
              trailerOrAudioUrl:
                cut.publicVideoUrl ||
                (cut.rawVideoUrl.startsWith('data:') && cut.interactionId
                  ? `/api/gemini/zine-trailer/${encodeURIComponent(cut.interactionId)}/media`
                  : cut.rawVideoUrl),
              posterAspectRatio: cut.aspectRatio,
              livingCoverEnabled,
            },
          }));
          setRevisionNotice(
            livingCoverEnabled
              ? `Set ${cut.label} (${cut.duration}) as this edition's living motion cover.`
              : `Attached ${cut.label} (${cut.duration} · ${cut.aspectRatio}) to this edition.`
          );
        }}
      />

      {/* Highlight-to-Quote-Card Studio Modal */}
      <QuoteCardModal
        isOpen={Boolean(quoteCardDraft)}
        onClose={() => setQuoteCardDraft(null)}
        initialQuote={quoteCardDraft || ''}
        editionTitle={sanitizeEditorialCopy(metadata.title)}
        editionCode={
          metadata.content.episodeCode ||
          metadata.content.issueFraction ||
          metadata.content.tombstone?.accession_note
        }
        authorHandle={metadata.userHandle || profile?.handle || 'subject_01'}
        plateLabel={
          typeof readerTab === 'number'
            ? `Plate ${String(readerTab + 1).padStart(2, '0')}`
            : undefined
        }
        coverImageUrl={
          metadata.coverImageUrl ||
          metadata.content.coverMediaUrl ||
          metadata.content.pages[0]?.originalMediaUrl
        }
        onSaveToPocket={({ quote, imageDataUrl }) =>
          handleSaveHighlightToPocket(quote, imageDataUrl)
        }
      />

      {/* Dedicated Printable QR Code Modal */}
      <PrintableQrCodeModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        zine={metadata}
        onOpenPublish={() => setShowCirculateModal(true)}
      />

      {/* Dual-Persona Archivist & Oracle Salon Modal */}
      <ArchivistOracleModal
        isOpen={showArchivistOracleModal}
        onClose={() => setShowArchivistOracleModal(false)}
        metadata={{
          ...metadata,
          content: {
            ...metadata.content,
            semioticTouchpoints,
            screenwritePlate,
            conclusionPlate,
          },
        }}
        activeReaderTab={
          activePresentation.readingMode === 'spread' && spreadPageCursor > 0
            ? spreadPageCursor - 1
            : readerTab
        }
        onSaveSynthesisToEdition={handleSaveArchivistOracleSynthesis}
        onFeedToContinuum={
          onBeginContinuum
            ? (continuumPrompt) => {
                onBeginContinuum(continuumPrompt, metadata.tone);
              }
            : undefined
        }
      />

      {/* Dedicated Archival ZIP Bundle Modal (Zine Plates + High-Res Brand Identity Assets) */}
      <ZineBundleExportModal
        isOpen={showZipBundleModal}
        onClose={() => setShowZipBundleModal(false)}
        zine={{
          ...metadata,
          editorialPresentation: activePresentation,
          content: {
            ...metadata.content,
            editorialPresentation: activePresentation,
            semioticTouchpoints,
            celestialCalibration: hasAuthorizedCelestial ? celestialCalibration : metadata.content.celestialCalibration,
            screenwritePlate,
            conclusionPlate,
          },
        }}
        presentation={activePresentation}
      />

      {/* Export Chamber & Press Proof Lightbox Modal */}
      <ExportChamber
        zine={{
          ...metadata,
          content: {
            ...metadata.content,
            semioticTouchpoints,
            celestialCalibration: hasAuthorizedCelestial ? celestialCalibration : metadata.content.celestialCalibration,
            screenwritePlate,
            conclusionPlate,
          },
        }}
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
      />

      {/* Reusable Embed Distribution Modal (Private Draft Protection Enforced) */}
      <EmbedDistributionModal
        isOpen={showEmbedModal}
        onClose={() => setShowEmbedModal(false)}
        heading={`Embed — ${metadata.title}`}
        zine={{
          ...metadata,
          content: {
            ...metadata.content,
            semioticTouchpoints,
            celestialCalibration: hasAuthorizedCelestial ? celestialCalibration : metadata.content.celestialCalibration,
            screenwritePlate,
            conclusionPlate,
          },
        }}
        publication={getZinePublication(metadata.id)}
        isConfirmed={Boolean(
          isFoundationalPublicEdition(metadata) ||
            (getZinePublication(metadata.id)?.visibility &&
              getZinePublication(metadata.id)?.visibility !== 'private')
        )}
        onOpenPublishControls={() => {
          setShowEmbedModal(false);
          setShowExportModal(true);
        }}
      />

      {/* Public Link & Friend-Gated Share Zine Modal */}
      <ShareZineModal
        isOpen={showSocialFallbackMenu}
        onClose={() => setShowSocialFallbackMenu(false)}
        zineMetadata={metadata}
        onPublished={() => setPublicationVersion((v) => v + 1)}
        onOpenQrCode={() => setShowQrModal(true)}
        onOpenEmbed={() => setShowEmbedModal(true)}
        onOpenPermissions={() => setShowExportModal(true)}
      />

      {/* Inline Zine Specimen Reference Inspector Modal */}
      <SpecimenReferenceInspectorModal
        isOpen={Boolean(inspectedInlineRef)}
        mode="reader"
        reference={inspectedInlineRef}
        onClose={() => setInspectedInlineRef(null)}
        canEditVisibilityInReader={metadata.userId === uid}
        onUpdateReaderVisibility={handleUpdateInlineRefVisibility}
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
        zineTitle={metadata.title}
        zineCoverImageUrl={typeof metadata.coverImageUrl === 'string' ? metadata.coverImageUrl : undefined}
        zineSlug={metadata.slug}
        authorHandle={profile?.handle || 'subject_01'}
        pageIndex={composerPageIndex}
        initialQuote={composerQuote}
        initialMediaAnchor={composerMediaAnchor}
        onCreated={(created) => {
          setAnnotations((prev) => {
            const withoutDup = prev.filter((item) => item.id !== created.id);
            return [created, ...withoutDup];
          });
        }}
      />
      {/* Full-Zine Read Aloud Player */}
      <ZineReadAloudPlayer
        zine={{
          ...metadata,
          content: {
            ...metadata.content,
            semioticTouchpoints: semioticTouchpoints || metadata.content.semioticTouchpoints,
            celestialCalibration: hasAuthorizedCelestial
              ? celestialCalibration
              : metadata.content.celestialCalibration,
            screenwritePlate: screenwritePlate || metadata.content.screenwritePlate,
            conclusionPlate: conclusionPlate || metadata.content.conclusionPlate,
          },
        }}
        isOpen={isReadAloudOpen}
        headless
        controllerRef={readAloudControllerRef}
        onStateChange={setReadAloudSnapshot}
        onClose={() => setIsReadAloudOpen(false)}
        onActiveChapterChange={(chapter) => {
          if (readerTab === 'continuum') return;
          if (chapter.kind === 'plate' && typeof chapter.plateIndex === 'number') {
            setReaderTab(chapter.plateIndex);
          } else if (chapter.kind === 'conclusion') {
            setReaderTab('conclusion');
          } else if (chapter.kind === 'semiotic') {
            setReaderTab('semiotic');
          } else if (chapter.kind === 'screenplay') {
            setReaderTab('screenwrite');
          } else if (chapter.kind === 'celestial') {
            setReaderTab('celestial');
          }
        }}
      />
      {/* Omni Loop Doll Passport Collectible Modal */}
      <UseDollPassportModal
        isOpen={Boolean(dollPassportTarget)}
        target={dollPassportTarget}
        uid={uid}
        creatorHandle={profile?.handle}
        isOwnedIssue={metadata.userId === uid}
        currentOverrideUrl={
          dollPassportTarget ? dollPassportOverrides[dollPassportTarget.plateKey] : undefined
        }
        onClose={() => setDollPassportTarget(null)}
        onApplyToPlate={(imageUrl) => {
          if (dollPassportTarget) {
            const next = savePrivatePassportCastOverride(
              uid,
              dollPassportTarget.plateKey,
              imageUrl
            );
            setDollPassportOverrides(next);
          }
        }}
        onResetPlate={() => {
          if (dollPassportTarget) {
            const next = removePrivatePassportCastOverride(uid, dollPassportTarget.plateKey);
            setDollPassportOverrides(next);
          }
        }}
        onSavePlateToIssue={async (imageUrl, doll) => {
          if (!dollPassportTarget) {
            throw new Error('No plate selected to save.');
          }
          const result = await saveDollPassportPlateToPersonalIssue({
            uid,
            userHandle: profile?.handle || metadata.userHandle,
            sourceZine: latestMetadata.current,
            target: dollPassportTarget,
            imageUrl,
            doll,
            allOverrides: dollPassportOverrides,
          });
          // Clear temporary local override once saved directly into the user's owned issue
          // so future edits/republishing operate on the real saved plate image.
          if (!result.createdFork && result.issue.id === metadata.id) {
            setMetadata(result.issue);
            latestMetadata.current = result.issue;
            const next = removePrivatePassportCastOverride(uid, dollPassportTarget.plateKey);
            setDollPassportOverrides(next);
          }
          setRevisionNotice(result.message);
          return result;
        }}
        onOpenSavedIssue={(issue) => {
          setMetadata(issue);
          latestMetadata.current = issue;
          stageOpenIssueInStudio(issue);
          setRevisionNotice(`Opened "${issue.title}" for editing and republishing under your likeness.`);
        }}
        onOpenDollPassport={openVaultDollPassport}
      />
    </div>
  );
};

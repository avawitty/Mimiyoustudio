import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Eye,
  EyeOff,
  Loader2,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import type { CelestialCalibrationPlate as CelestialPlateType, CelestialProfile } from '../types';
import {
  buildChromaticSwatchesForBigThree,
  buildIssueCreationCelestialPlate,
  buildZinePlateFromPersonalProfile,
  getZodiacMeta,
  hasConfiguredCelestialProfile,
  synthesizeInformedCosmicReading,
} from '../utils/celestialReadingEngine';
import { CosmicCoordinatesEditor } from './CosmicCoordinatesEditor';
import { FortuneFishSeal, OracleSelfWritingText } from './OracleReveal';
import { exportFortuneSlipCardPng } from '../utils/fortuneSlipCardRenderer';

interface CelestialCalibrationPlateProps {
  plate: CelestialPlateType;
  onToggleInclude?: (included: boolean) => void;
  onUpdatePlate?: (updatedPlate: CelestialPlateType) => void;
  onSavePlate?: () => void;
  isPlateSaved?: boolean;
  zineTitle?: string;
  zineArchetype?: string;
  zineTone?: string;
  seedPrompt?: string;
  createdAtMs?: number;
  defaultExpanded?: boolean;
  isReadingMode?: boolean;
  savedProfileCelestial?: CelestialProfile | null;
}

function plateToEditableProfile(plate: CelestialPlateType): CelestialProfile | null {
  if (!plate.sunSign && !plate.moonSign && !plate.risingSign) return null;
  const isManual =
    plate.sourceKind === 'personal_manual' ||
    plate.inputSnapshot?.inputMode === 'manual_big_three' ||
    (!plate.inputSnapshot?.birthDate && plate.sourceKind !== 'issue_creation_chart');

  if (plate.sourceKind === 'issue_creation_chart') {
    return null;
  }

  return {
    enabled: true,
    isUserAuthorized: true,
    inputMode: isManual ? 'manual_big_three' : 'birth_chart',
    birthDate: plate.inputSnapshot?.birthDate || '',
    birthTime: plate.inputSnapshot?.birthTime || null,
    utcOffsetMinutes: plate.inputSnapshot?.utcOffsetMinutes ?? null,
    timezone: plate.inputSnapshot?.timezone || null,
    birthLocation: plate.inputSnapshot?.birthLocation || null,
    latitude: plate.inputSnapshot?.latitude ?? null,
    longitude: plate.inputSnapshot?.longitude ?? null,
    hideOnShareByDefault: plate.includedInPublication === false,
    influenceStrength: 'Subtle',
    sunSign: plate.sunSign || '',
    moonSign: plate.moonSign || null,
    risingSign: plate.risingSign || null,
    astronomical: plate.astronomical || undefined,
    elementalBalance: {
      dominantElement: plate.dominantElement || 'Earth',
      dominantModality: 'Cardinal',
      temperamentSummary: plate.temperamentSummary || '',
    },
    symbolicTranslation: {
      paletteBias: plate.elementalPaletteBias || [],
      materialityAndTexture: plate.materialAffinity || [],
      recurringMotifs: plate.symbolicAlignments || [],
    },
    computedAt: Date.now(),
  };
}

export const CelestialCalibrationPlate: React.FC<CelestialCalibrationPlateProps> = ({
  plate,
  onToggleInclude,
  onUpdatePlate,
  onSavePlate,
  isPlateSaved = false,
  zineTitle,
  zineArchetype,
  zineTone,
  seedPrompt,
  createdAtMs,
  defaultExpanded = false,
  isReadingMode = false,
  savedProfileCelestial = null,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(defaultExpanded);
  const [showWhyThisReading, setShowWhyThisReading] = useState(false);
  const [isExportingCard, setIsExportingCard] = useState(false);
  const [exportedCardDone, setExportedCardDone] = useState(false);

  const synthesis = useMemo(() => {
    const transitMs =
      plate.createdAtIso && !Number.isNaN(Date.parse(plate.createdAtIso))
        ? Date.parse(plate.createdAtIso)
        : createdAtMs;
    const computed = synthesizeInformedCosmicReading({
      sunSign: plate.sunSign,
      moonSign: plate.moonSign,
      risingSign: plate.risingSign,
      lunarPhaseLabel: plate.astronomical?.lunarPhaseLabel,
      zineTitle,
      zineArchetype,
      zineTone,
      seedPrompt,
      activeScryTags: plate.activeScryTags,
      sourceKind: plate.sourceKind,
      ephemeris: plate.astronomical || null,
      transitDate: transitMs,
      situationContext: 'editorial',
    });
    if (plate.bigThreeSynthesis) {
      return {
        ...computed,
        ...plate.bigThreeSynthesis,
        planetaryRulershipNote:
          plate.bigThreeSynthesis.planetaryRulershipNote || computed.planetaryRulershipNote,
        aspectualTension: plate.bigThreeSynthesis.aspectualTension || computed.aspectualTension,
        modalityDynamics: plate.bigThreeSynthesis.modalityDynamics || computed.modalityDynamics,
        elementalBreakdown:
          plate.bigThreeSynthesis.elementalBreakdown || computed.elementalBreakdown,
        missingElementInvitation:
          plate.bigThreeSynthesis.missingElementInvitation || computed.missingElementInvitation,
        editorialResonance:
          plate.bigThreeSynthesis.editorialResonance || computed.editorialResonance,
        ritualPrompt: plate.bigThreeSynthesis.ritualPrompt || computed.ritualPrompt,
        situationalReading:
          plate.bigThreeSynthesis.situationalReading || computed.situationalReading,
        reflectionQuestion:
          plate.bigThreeSynthesis.reflectionQuestion || computed.reflectionQuestion,
        whyThisReading: plate.bigThreeSynthesis.whyThisReading || computed.whyThisReading,
        solarSeason: plate.bigThreeSynthesis.solarSeason || computed.solarSeason,
        personalSolarTransit:
          plate.bigThreeSynthesis.personalSolarTransit !== undefined
            ? plate.bigThreeSynthesis.personalSolarTransit
            : computed.personalSolarTransit,
        referenceVersion:
          plate.bigThreeSynthesis.referenceVersion || computed.referenceVersion,
      };
    }
    return computed;
  }, [plate, zineTitle, zineArchetype, zineTone, seedPrompt, createdAtMs]);

  const swatches = useMemo(() => {
    if (plate.chromaticCalibration && plate.chromaticCalibration.length > 0) {
      return plate.chromaticCalibration;
    }
    return buildChromaticSwatchesForBigThree(plate.sunSign, plate.moonSign, plate.risingSign)
      .chromaticCalibration;
  }, [plate.chromaticCalibration, plate.sunSign, plate.moonSign, plate.risingSign]);

  const materials = useMemo(() => {
    if (plate.materialAffinity && plate.materialAffinity.length > 0) {
      return plate.materialAffinity;
    }
    return buildChromaticSwatchesForBigThree(plate.sunSign, plate.moonSign, plate.risingSign)
      .materialAffinity;
  }, [plate.materialAffinity, plate.sunSign, plate.moonSign, plate.risingSign]);

  // Strictly omit module from DOM when disabled, unauthorized, or excluded in reading mode
  if (
    plate.enabled === false ||
    plate.isUserAuthorized === false ||
    (isReadingMode && plate.includedInPublication === false)
  ) {
    return null;
  }

  const includedOnShare = plate.includedInPublication !== false;
  const sourceLabel =
    plate.sourceLabel ||
    (plate.sourceKind === 'issue_creation_chart'
      ? 'Issue Creation Chart'
      : plate.sourceKind === 'personal_manual'
      ? 'Profile Big Three'
      : 'Profile Natal Chart');

  const triadSlots = [
    {
      key: 'rising',
      label: 'Rising',
      role: 'First Move',
      question: 'What is your first move in an unfamiliar setting?',
      sign: plate.risingSign || '',
      voice: synthesis.risingVoice,
    },
    {
      key: 'sun',
      label: 'Sun',
      role: 'Worth Claiming',
      question: 'What feels worth choosing or putting your name on?',
      sign: plate.sunSign,
      voice: synthesis.sunVoice,
    },
    {
      key: 'moon',
      label: 'Moon',
      role: 'How You Settle',
      question: 'What helps you feel settled enough to respond honestly?',
      sign: plate.moonSign || '',
      voice: synthesis.moonVoice,
    },
  ];

  const handleApplyCreationChart = () => {
    if (!onUpdatePlate) return;
    const creationPlate = buildIssueCreationCelestialPlate({
      createdAtMs,
      zineTitle,
      zineArchetype,
      zineTone,
      seedPrompt,
      activeScryTags: plate.activeScryTags,
      includedInPublication: includedOnShare,
      userExplicitOverride: true,
    });
    onUpdatePlate(creationPlate);
  };

  const handleApplyPersonalProfile = () => {
    if (!onUpdatePlate || !savedProfileCelestial) return;
    const nextPlate = buildZinePlateFromPersonalProfile(savedProfileCelestial, {
      zineTitle,
      zineArchetype,
      zineTone,
      seedPrompt,
      activeScryTags: plate.activeScryTags,
      includedInPublication: includedOnShare,
    });
    onUpdatePlate(nextPlate);
  };

  const handleEditorChange = (nextProfile: CelestialProfile | null) => {
    if (!onUpdatePlate) return;
    if (!nextProfile) {
      handleApplyCreationChart();
      return;
    }
    const nextPlate = buildZinePlateFromPersonalProfile(nextProfile, {
      zineTitle,
      zineArchetype,
      zineTone,
      seedPrompt,
      activeScryTags: plate.activeScryTags,
      includedInPublication: includedOnShare,
    });
    onUpdatePlate({ ...nextPlate, userExplicitOverride: true });
  };

  return (
    <section
      data-testid="celestial-calibration-plate"
      className="py-10 md:py-14"
    >
      <div className="relative rounded-2xl border border-[#6D3FA6]/22 dark:border-[#A78BFA]/22 bg-[#FCFBFD] dark:bg-[#17151D] text-[#171413] dark:text-[#F5F3F8] overflow-hidden shadow-xs">
        {/* Editorial Plate Header */}
        <div className="px-6 sm:px-9 pt-7 pb-6 border-b border-[#6D3FA6]/15 dark:border-[#A78BFA]/15 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#5B5565] dark:text-[#B8B0C8]">
              <span className="inline-flex items-center gap-1.5 text-[#8B1E24] dark:text-[#E89494] font-semibold">
                <FortuneFishSeal size={13} />
                Oracle Provenance · Fortune Reading
              </span>
              <span aria-hidden="true" className="opacity-45">·</span>
              <span className="truncate">{sourceLabel}</span>
              {plate.astronomical?.lunarPhaseLabel && (
                <>
                  <span aria-hidden="true" className="opacity-45">·</span>
                  <span>{plate.astronomical.lunarPhaseLabel}</span>
                </>
              )}
            </div>

            <h3 className="font-serif italic text-3xl sm:text-4xl text-[#171413] dark:text-[#F5F3F8] tracking-tight leading-snug">
              {synthesis.headline}
            </h3>

            {synthesis.planetaryRulershipNote && (
              <p className="font-serif text-sm text-[#4A4454] dark:text-[#C8C1D6] max-w-3xl leading-relaxed">
                {synthesis.planetaryRulershipNote}
              </p>
            )}
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="export-celestial-fortune-card-btn"
              disabled={isExportingCard}
              onClick={async () => {
                if (isExportingCard) return;
                setIsExportingCard(true);
                try {
                  const triadLine = [
                    plate.sunSign ? `${plate.sunSign} Sun` : null,
                    plate.moonSign ? `${plate.moonSign} Moon` : null,
                    plate.risingSign ? `${plate.risingSign} Rising` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  const ok = await exportFortuneSlipCardPng(
                    {
                      slipNumber: plate.sunSign
                        ? `☉ ${plate.sunSign.toUpperCase()}`
                        : 'ORACLE READING',
                      postureLabel: triadLine || sourceLabel,
                      posture: 'both_curl',
                      temperament: synthesis.headline,
                      omen: synthesis.situationalReading || synthesis.interplay,
                      editorialSeed: synthesis.ritualPrompt || synthesis.editorialResonance,
                      editionTitle: zineTitle,
                      materialNote: materials.slice(0, 2).join(' · '),
                      swatches: swatches.slice(0, 4).map((s) => s.hex),
                      shareUrl:
                        typeof window !== 'undefined' ? window.location.href : 'https://mimi.you',
                    },
                    '9:16'
                  );
                  if (ok) {
                    setExportedCardDone(true);
                    window.setTimeout(() => setExportedCardDone(false), 2000);
                  }
                } finally {
                  setIsExportingCard(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#9E2A2B]/30 bg-[#FCF9F5] dark:bg-[#231B1C] text-[#8B1E24] dark:text-[#E89494] hover:border-[#9E2A2B] font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer disabled:opacity-60"
            >
              {isExportingCard ? (
                <Loader2 size={12} className="animate-spin" />
              ) : exportedCardDone ? (
                <Check size={12} />
              ) : (
                <Download size={12} />
              )}
              <span>{exportedCardDone ? 'Card Saved' : 'Fortune Card PNG'}</span>
            </button>

            {!isReadingMode && (
              <>
                {onSavePlate && (
                  <button
                    type="button"
                    data-testid="save-celestial-plate-btn"
                    onClick={onSavePlate}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                      isPlateSaved
                        ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                        : 'border-[#6D3FA6]/25 bg-white dark:bg-white/5 text-[#171413] dark:text-[#F5F3F8] hover:border-[#6D3FA6]'
                    }`}
                  >
                    {isPlateSaved ? <Check size={12} /> : <Bookmark size={12} />}
                    <span>{isPlateSaved ? 'Saved' : 'Save Plate'}</span>
                  </button>
                )}

                {onToggleInclude && (
                  <button
                    type="button"
                    data-testid="celestial-share-toggle"
                    onClick={() => onToggleInclude(!includedOnShare)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                      includedOnShare
                        ? 'border-[#6D3FA6]/35 bg-[#F4EEFB] text-[#5B2D90] dark:border-[#A78BFA]/40 dark:bg-[#6D3FA6]/25 dark:text-[#DDD6FE]'
                        : 'border-[#6D3FA6]/20 bg-white dark:bg-white/5 text-[#5B5565] dark:text-[#B8B0C8] hover:border-[#6D3FA6]/45 hover:text-[#5B2D90]'
                    }`}
                  >
                    {includedOnShare ? <Eye size={12} /> : <EyeOff size={12} />}
                    <span>{includedOnShare ? 'In Edition' : 'Hidden'}</span>
                  </button>
                )}

                {onUpdatePlate && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isCollapsed) setIsCollapsed(false);
                      setIsCustomizing((prev) => !prev);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                      isCustomizing
                        ? 'border-[#5B2D90] bg-[#5B2D90] text-white dark:border-[#A78BFA] dark:bg-[#A78BFA] dark:text-[#14101C]'
                        : 'border-[#6D3FA6]/22 bg-white dark:bg-white/5 text-[#171413] dark:text-[#F5F3F8] hover:border-[#6D3FA6]/55 hover:text-[#5B2D90]'
                    }`}
                  >
                    <SlidersHorizontal size={12} />
                    <span>{isCustomizing ? 'Done' : 'Calibrate'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsCollapsed((prev) => !prev)}
                  aria-label={isCollapsed ? 'Expand Fortune Reading' : 'Collapse Fortune Reading'}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#6D3FA6]/20 bg-white dark:bg-white/5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5B5565] dark:text-[#B8B0C8] hover:border-[#6D3FA6]/45 hover:text-[#5B2D90] dark:hover:text-[#DDD6FE] transition-colors cursor-pointer"
                >
                  {isCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
                  <span>{isCollapsed ? 'Show' : 'Hide'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Collapsible Body */}
        {!isCollapsed && (
          <div className="p-6 sm:p-9 space-y-7">
            {/* Inline Customize Drawer */}
            {isCustomizing && !isReadingMode && onUpdatePlate && (
              <div className="no-print rounded-xl border border-[#6D3FA6]/25 bg-[#FAF8FD] dark:bg-[#1E1B26] text-[#171413] dark:text-[#F5F3F8] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#6D3FA6]/15">
                  <div className="space-y-0.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] font-semibold text-[#5B2D90] dark:text-[#C4B5FD]">
                      Tune Fortune Reading Coordinates for This Issue
                    </p>
                    <p className="font-sans text-[11px] text-[#5B5565] dark:text-[#B8B0C8]">
                      Personal birth details are always stripped before sharing or exporting.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {hasConfiguredCelestialProfile(savedProfileCelestial) && (
                      <button
                        type="button"
                        onClick={handleApplyPersonalProfile}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#6D3FA6]/35 bg-[#F4EEFB] text-[#5B2D90] dark:border-[#A78BFA]/40 dark:bg-[#6D3FA6]/25 dark:text-[#DDD6FE] font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                      >
                        <UserCheck size={12} />
                        <span>Use My Profile</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleApplyCreationChart}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#6D3FA6]/20 bg-white dark:bg-white/5 text-[#171413] dark:text-[#F5F3F8] font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                    >
                      <Clock size={12} />
                      <span>Creation Chart</span>
                    </button>
                  </div>
                </div>

                <CosmicCoordinatesEditor
                  value={plateToEditableProfile(plate)}
                  onChange={handleEditorChange}
                  variant="editorial"
                  showInfluenceStrength={false}
                  showHideOnShareDefault={false}
                  compact
                />
              </div>
            )}

            {/* Big Three Triad: Sun · Moon · Rising */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {triadSlots.map((slot) => {
                const meta = getZodiacMeta(slot.sign);
                return (
                  <article
                    key={slot.key}
                    className="rounded-xl border border-[#6D3FA6]/18 dark:border-[#A78BFA]/18 bg-white dark:bg-[#1E1B27] p-5 sm:p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 border-b border-[#6D3FA6]/12 dark:border-[#A78BFA]/15 pb-3">
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                          {slot.label} · {slot.role}
                        </span>
                        {meta && (
                          <span
                            aria-hidden="true"
                            className="unicode-glyph text-lg leading-none text-[#5B2D90] dark:text-[#DDD6FE]"
                          >
                            {meta.glyph}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <h4
                            className={`font-serif italic text-2xl sm:text-3xl leading-tight ${
                              meta
                                ? 'text-[#171413] dark:text-[#F5F3F8]'
                                : 'text-[#171413]/35 dark:text-white/35'
                            }`}
                          >
                            {meta ? meta.sign : 'Unset'}
                          </h4>
                          {meta && (
                            <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#6D3FA6] dark:text-[#C4B5FD]/85">
                              {meta.element} · {meta.modality}
                            </span>
                          )}
                        </div>
                        {meta && (
                          <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#5B5565] dark:text-[#B8B0C8]">
                            {meta.archetype} · Traditional Ruler: {meta.ruler}
                          </p>
                        )}
                      </div>

                      <p className="font-sans text-[11px] text-[#5B5565] dark:text-[#B8B0C8] leading-snug">
                        {slot.question}
                      </p>
                    </div>

                    <p className="font-serif text-[15px] text-[#35303A] dark:text-[#D9D4E3] leading-relaxed">
                      {slot.voice}
                    </p>
                  </article>
                );
              })}
            </div>

            {/* Deep Reading Synthesis & Compositional Resonance */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 rounded-xl border border-[#6D3FA6]/18 dark:border-[#A78BFA]/18 bg-[#FAF8FD] dark:bg-[#1E1B27] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#6D3FA6]/12 dark:border-[#A78BFA]/15 pb-3">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                    Oracle Reading &amp; Fortune Synthesis
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5B5565] dark:text-[#B8B0C8]">
                    {synthesis.elementalSummary}
                  </span>
                </div>

                {/* Situational Big Three Reading (2–4 sentences + closing question) */}
                {synthesis.situationalReading ? (
                  <div className="space-y-3">
                    <OracleSelfWritingText
                      as="p"
                      revealKey={`fortune-${plate.sunSign}-${plate.moonSign || ''}-${plate.risingSign || ''}-${zineTitle || ''}`}
                      text={synthesis.situationalReading}
                      baseWordDelayMs={30}
                      maxDurationMs={2200}
                      className="font-serif text-lg sm:text-[19px] text-[#171413] dark:text-[#F5F3F8] leading-relaxed"
                    />
                    {synthesis.reflectionQuestion && (
                      <p className="font-serif italic text-[15.5px] text-[#5B2D90] dark:text-[#DDD6FE] leading-relaxed pt-2 border-t border-[#6D3FA6]/12 dark:border-[#A78BFA]/15">
                        {synthesis.reflectionQuestion}
                      </p>
                    )}
                  </div>
                ) : (
                  <OracleSelfWritingText
                    as="p"
                    revealKey={`fortune-interplay-${plate.sunSign}-${plate.moonSign || ''}-${plate.risingSign || ''}`}
                    text={synthesis.interplay}
                    baseWordDelayMs={30}
                    maxDurationMs={2000}
                    className="font-serif italic text-lg sm:text-xl text-[#171413] dark:text-[#F5F3F8] leading-relaxed"
                  />
                )}

                {/* Traceable "Why this reading?" disclosure */}
                {synthesis.whyThisReading && synthesis.whyThisReading.entries.length > 0 && (
                  <div className="pt-3 border-t border-[#6D3FA6]/12 dark:border-[#A78BFA]/15 space-y-3">
                    <button
                      type="button"
                      onClick={() => setShowWhyThisReading((prev) => !prev)}
                      aria-expanded={showWhyThisReading}
                      className="no-print w-full flex items-center justify-between gap-2 text-left py-1 text-[#5B2D90] dark:text-[#C4B5FD] hover:text-[#171413] dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] font-semibold">
                        Why this reading? · {synthesis.whyThisReading.entries.map((e) => e.label).join(' · ')}
                      </span>
                      {showWhyThisReading ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    {showWhyThisReading && (
                      <div className="space-y-3 pt-1">
                        {synthesis.whyThisReading.sharedSignNotes.length > 0 && (
                          <div className="p-3 rounded-lg border border-[#6D3FA6]/15 dark:border-[#A78BFA]/20 bg-white/80 dark:bg-white/[0.03] space-y-1">
                            <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                              Repeated Sign Distinction
                            </span>
                            {synthesis.whyThisReading.sharedSignNotes.map((note, idx) => (
                              <p
                                key={idx}
                                className="font-sans text-xs text-[#2B2730] dark:text-[#E5E0EE] leading-relaxed"
                              >
                                {note}
                              </p>
                            ))}
                          </div>
                        )}

                        <dl className="divide-y divide-[#6D3FA6]/12 dark:divide-[#A78BFA]/15 border-t border-b border-[#6D3FA6]/12 dark:border-[#A78BFA]/15">
                          {synthesis.whyThisReading.entries.map((entry) => (
                            <div key={entry.placementId} className="py-2.5 space-y-1">
                              <dt className="flex flex-wrap items-baseline justify-between gap-2">
                                <span className="font-serif font-medium text-sm text-[#171413] dark:text-[#F5F3F8]">
                                  {entry.label}
                                </span>
                                <span className="font-mono text-[9.5px] tracking-wider text-[#5B5565] dark:text-[#B8B0C8]">
                                  {entry.placementId} · {entry.modality} {entry.element} · ruler: {entry.traditionalRuler}
                                </span>
                              </dt>
                              <dd className="space-y-0.5">
                                <p className="font-sans text-[11px] text-[#5B5565] dark:text-[#B8B0C8]">
                                  Question: {entry.roleQuestion}
                                </p>
                                <p className="font-serif text-[13.5px] text-[#2B2730] dark:text-[#E5E0EE] leading-relaxed">
                                  {entry.promptText}
                                </p>
                              </dd>
                            </div>
                          ))}
                        </dl>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#5B5565] dark:text-[#B8B0C8]">
                          <p className="font-sans leading-relaxed max-w-lg">
                            {synthesis.whyThisReading.epistemicNote}
                          </p>
                          <a
                            href={synthesis.whyThisReading.referenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#5B2D90] dark:text-[#C4B5FD] underline underline-offset-4 hover:opacity-80"
                          >
                            Reference JSON-LD (v{synthesis.whyThisReading.referenceVersion})
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Solar Season (general) & Personal Solar Transit (verified natal degrees only) */}
                {(synthesis.solarSeason || synthesis.personalSolarTransit) && (
                  <div className="space-y-2 pt-3 border-t border-[#6D3FA6]/12 dark:border-[#A78BFA]/15">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                      Solar Season &amp; Transits
                    </span>
                    {synthesis.solarSeason && (
                      <p className="font-serif text-[14.5px] text-[#2B2730] dark:text-[#E5E0EE] leading-relaxed">
                        {synthesis.solarSeason.seasonalNote}
                      </p>
                    )}
                    {synthesis.personalSolarTransit && (
                      <div className="pt-1.5 space-y-1">
                        <p className="font-serif text-[14.5px] text-[#171413] dark:text-[#F5F3F8] leading-relaxed">
                          {synthesis.personalSolarTransit.summary}{' '}
                          <span className="italic text-[#5B2D90] dark:text-[#DDD6FE]">
                            {synthesis.personalSolarTransit.reflectionPrompt}
                          </span>
                        </p>
                        <p className="font-mono text-[9.5px] uppercase tracking-wider text-[#5B5565] dark:text-[#B8B0C8]">
                          {synthesis.personalSolarTransit.aspect} · orb {synthesis.personalSolarTransit.orbDegrees}° (≤{synthesis.personalSolarTransit.orbLimitDegrees}° policy) · {synthesis.personalSolarTransit.zodiac} · {synthesis.personalSolarTransit.transitInstantUtc.slice(0, 10)} UTC
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {synthesis.aspectualTension && (
                  <div className="space-y-1.5 pt-3 border-t border-[#6D3FA6]/12 dark:border-[#A78BFA]/15">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                      Placement Relation
                    </span>
                    <p className="font-serif text-[15px] text-[#2B2730] dark:text-[#E5E0EE] leading-relaxed">
                      {synthesis.aspectualTension}
                    </p>
                  </div>
                )}

                {synthesis.editorialResonance && (
                  <div className="space-y-1.5 pt-3 border-t border-[#6D3FA6]/12 dark:border-[#A78BFA]/15">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                      Edition Resonance
                    </span>
                    <p className="font-serif text-[15px] text-[#2B2730] dark:text-[#E5E0EE] leading-relaxed">
                      {synthesis.editorialResonance}
                    </p>
                  </div>
                )}

                <div className="space-y-1.5 pt-3 border-t border-[#6D3FA6]/12 dark:border-[#A78BFA]/15">
                  <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                    Fortune Counsel · Direction
                  </span>
                  <p className="font-serif text-sm text-[#35303A] dark:text-[#D9D4E3] leading-relaxed">
                    {synthesis.creativeDirective}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between gap-5 rounded-xl border border-[#6D3FA6]/18 dark:border-[#A78BFA]/18 bg-white dark:bg-[#1E1B27] p-6">
                <div className="space-y-4">
                  {/* Elemental Balance Distribution */}
                  {synthesis.elementalBreakdown && synthesis.elementalBreakdown.length > 0 && (
                    <div className="space-y-2.5">
                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                        Elemental Balance
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {synthesis.elementalBreakdown.map((entry) => (
                          <div
                            key={entry.element}
                            className="p-2.5 rounded-lg border border-[#6D3FA6]/12 dark:border-[#A78BFA]/15 bg-[#FAF8FD]/70 dark:bg-white/[0.03] space-y-1"
                          >
                            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                              <span className="font-semibold text-[#171413] dark:text-[#F5F3F8]">
                                {entry.element}
                              </span>
                              <span className="text-[#6D3FA6] dark:text-[#C4B5FD] tabular-nums">
                                {entry.count}/3
                              </span>
                            </div>
                            <p className="font-serif text-xs text-[#5B5565] dark:text-[#B8B0C8] leading-snug">
                              {entry.placements.length > 0
                                ? entry.placements.join(' · ')
                                : 'Quiet in triad'}
                            </p>
                          </div>
                        ))}
                      </div>
                      {synthesis.missingElementInvitation && (
                        <p className="font-serif italic text-xs text-[#4A4454] dark:text-[#C8C1D6] leading-relaxed">
                          {synthesis.missingElementInvitation}
                        </p>
                      )}
                    </div>
                  )}

                  {synthesis.modalityDynamics && (
                    <div className="space-y-1 pt-3 border-t border-[#6D3FA6]/12 dark:border-[#A78BFA]/15">
                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                        Modality Pacing
                      </span>
                      <p className="font-serif text-sm text-[#35303A] dark:text-[#D9D4E3] leading-relaxed">
                        {synthesis.modalityDynamics}
                      </p>
                    </div>
                  )}

                  {synthesis.lunarPhaseNote && (
                    <div className="space-y-1 pt-3 border-t border-[#6D3FA6]/12 dark:border-[#A78BFA]/15">
                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6D3FA6] dark:text-[#C4B5FD] font-semibold">
                        Lunar Cadence
                      </span>
                      <p className="font-serif text-sm text-[#2B2730] dark:text-[#E5E0EE] leading-relaxed">
                        {synthesis.lunarPhaseNote}
                      </p>
                    </div>
                  )}

                  <div className="space-y-1 pt-3 border-t border-[#6D3FA6]/12 dark:border-[#A78BFA]/15">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                      Curling Edge · Watchpoint
                    </span>
                    <p className="font-serif text-sm text-[#35303A] dark:text-[#D9D4E3] leading-relaxed">
                      {synthesis.shadowTension}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#6D3FA6]/12 dark:border-[#A78BFA]/15 space-y-2.5">
                  <div className="grid grid-cols-4 gap-2">
                    {swatches.slice(0, 4).map((sw) => (
                      <div key={`${sw.name}-${sw.hex}`} className="space-y-1">
                        <div
                          className="h-6 rounded-md border border-[#171413]/12 dark:border-white/15"
                          style={{ backgroundColor: sw.hex }}
                          title={`${sw.name} (${sw.hex})`}
                        />
                        <span className="block font-mono text-[8.5px] uppercase text-[#5B5565] dark:text-[#B8B0C8] truncate">
                          {sw.name}
                        </span>
                      </div>
                    ))}
                  </div>

                  {materials.length > 0 && (
                    <p className="font-mono text-[9.5px] uppercase tracking-wider text-[#5B5565] dark:text-[#B8B0C8]">
                      Materials: {materials.join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default CelestialCalibrationPlate;

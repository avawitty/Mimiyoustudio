import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Eye,
  EyeOff,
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

interface CelestialCalibrationPlateProps {
  plate: CelestialPlateType;
  onToggleInclude?: (included: boolean) => void;
  onUpdatePlate?: (updatedPlate: CelestialPlateType) => void;
  zineTitle?: string;
  zineArchetype?: string;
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
  zineTitle,
  zineArchetype,
  createdAtMs,
  defaultExpanded = false,
  isReadingMode = false,
  savedProfileCelestial = null,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(defaultExpanded);

  // Strictly omit module from DOM when disabled, unauthorized, or excluded in reading mode
  if (
    plate.enabled === false ||
    plate.isUserAuthorized === false ||
    (isReadingMode && plate.includedInPublication === false)
  ) {
    return null;
  }

  const synthesis = useMemo(() => {
    if (plate.bigThreeSynthesis) return plate.bigThreeSynthesis;
    return synthesizeInformedCosmicReading({
      sunSign: plate.sunSign,
      moonSign: plate.moonSign,
      risingSign: plate.risingSign,
      lunarPhaseLabel: plate.astronomical?.lunarPhaseLabel,
      zineTitle,
      zineArchetype,
      activeScryTags: plate.activeScryTags,
      sourceKind: plate.sourceKind,
    });
  }, [plate, zineTitle, zineArchetype]);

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

  const includedOnShare = plate.includedInPublication !== false;
  const sourceLabel =
    plate.sourceLabel ||
    (plate.sourceKind === 'issue_creation_chart'
      ? 'Issue Creation Chart'
      : plate.sourceKind === 'personal_manual'
      ? 'Personal Big Three (Manual)'
      : 'Personal Natal Chart');

  const triadSlots = [
    {
      key: 'sun',
      label: 'Sun',
      role: 'Core Drive',
      sign: plate.sunSign,
      voice: synthesis.sunVoice,
    },
    {
      key: 'moon',
      label: 'Moon',
      role: 'Inner Weather',
      sign: plate.moonSign || '',
      voice: synthesis.moonVoice,
    },
    {
      key: 'rising',
      label: 'Rising',
      role: 'Outer Frame',
      sign: plate.risingSign || '',
      voice: synthesis.risingVoice,
    },
  ];

  const handleApplyCreationChart = () => {
    if (!onUpdatePlate) return;
    const creationPlate = buildIssueCreationCelestialPlate({
      createdAtMs,
      zineTitle,
      zineArchetype,
      activeScryTags: plate.activeScryTags,
      includedInPublication: includedOnShare,
    });
    onUpdatePlate(creationPlate);
  };

  const handleApplyPersonalProfile = () => {
    if (!onUpdatePlate || !savedProfileCelestial) return;
    const nextPlate = buildZinePlateFromPersonalProfile(savedProfileCelestial, {
      zineTitle,
      zineArchetype,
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
      activeScryTags: plate.activeScryTags,
      includedInPublication: includedOnShare,
    });
    onUpdatePlate(nextPlate);
  };

  return (
    <section
      data-testid="celestial-calibration-plate"
      className="py-10 md:py-14"
    >
      <div
        className="relative rounded-[15px] border border-[#6D3FA6]/25 dark:border-[#A78BFA]/25 bg-white dark:bg-[#17151D] text-[#171413] dark:text-[#F5F3F8] overflow-hidden shadow-[0_1px_3px_rgba(23,20,19,0.04),0_14px_32px_-16px_rgba(109,63,166,0.14)]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(109,63,166,0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(109,63,166,0.055) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      >
        {/* Modular Chamber Header */}
        <div className="px-5 sm:px-9 pt-7 pb-6 border-b border-[#6D3FA6]/15 dark:border-[#A78BFA]/15 bg-white/85 dark:bg-[#17151D]/85 backdrop-blur-[1px] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.22em] text-[#5B5565] dark:text-[#B8B0C8]">
              <span className="inline-flex items-center gap-1.5 text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                <Compass size={12} className="text-[#6D3FA6] dark:text-[#A78BFA]" />
                CELESTIAL CALIBRATION
              </span>
              <span className="text-[#6D3FA6]/35 dark:text-[#A78BFA]/35">//</span>
              <span className="truncate">{sourceLabel}</span>
              {plate.astronomical?.lunarPhaseLabel && (
                <>
                  <span className="text-[#6D3FA6]/35 dark:text-[#A78BFA]/35">·</span>
                  <span>{plate.astronomical.lunarPhaseLabel}</span>
                </>
              )}
              <span className="hidden sm:inline text-[#6D3FA6]/35 dark:text-[#A78BFA]/35">·</span>
              <span className="hidden sm:inline text-[9px] tracking-[0.2em] text-[#6D3FA6]/70 dark:text-[#C4B5FD]/60">
                CEL_REF_01
              </span>
            </div>

            <h3 className="font-serif italic text-3xl sm:text-4xl text-[#171413] dark:text-[#F5F3F8] tracking-tight leading-snug">
              {synthesis.headline}
            </h3>
          </div>

          {/* Purple-Accented Modular Controls */}
          {!isReadingMode && (
            <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
              {onToggleInclude && (
                <button
                  type="button"
                  data-testid="celestial-share-toggle"
                  onClick={() => onToggleInclude(!includedOnShare)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[10px] border font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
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
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[10px] border font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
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
                aria-label={isCollapsed ? 'Expand Celestial Calibration' : 'Collapse Celestial Calibration'}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] border border-[#6D3FA6]/20 bg-white dark:bg-white/5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5B5565] dark:text-[#B8B0C8] hover:border-[#6D3FA6]/45 hover:text-[#5B2D90] dark:hover:text-[#DDD6FE] transition-colors cursor-pointer"
              >
                {isCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
                <span>{isCollapsed ? 'Show' : 'Hide'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Modular Body */}
        {!isCollapsed && (
          <div className="p-5 sm:p-9 space-y-6">
            {/* Inline Customize Drawer */}
            {isCustomizing && !isReadingMode && onUpdatePlate && (
              <div className="no-print rounded-[15px] border border-[#6D3FA6]/25 bg-[#FAF8FD] dark:bg-[#1E1B26] text-[#171413] dark:text-[#F5F3F8] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#6D3FA6]/15">
                  <div className="space-y-0.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] font-semibold text-[#5B2D90] dark:text-[#C4B5FD]">
                      Customize Chart for This Issue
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#6D3FA6]/35 bg-[#F4EEFB] text-[#5B2D90] dark:border-[#A78BFA]/40 dark:bg-[#6D3FA6]/25 dark:text-[#DDD6FE] font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                      >
                        <UserCheck size={12} />
                        <span>Use My Profile</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleApplyCreationChart}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#6D3FA6]/20 bg-white dark:bg-white/5 text-[#171413] dark:text-[#F5F3F8] font-mono text-[10px] uppercase tracking-wider cursor-pointer"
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

            {/* Big Three Modular Triad Cards: Sun · Moon · Rising */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {triadSlots.map((slot) => {
                const meta = getZodiacMeta(slot.sign);
                return (
                  <article
                    key={slot.key}
                    className="rounded-[15px] border border-[#6D3FA6]/20 dark:border-[#A78BFA]/20 bg-white/95 dark:bg-[#1E1B27]/95 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(109,63,166,0.06)] transition-colors hover:border-[#6D3FA6]/40"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 border-b border-[#6D3FA6]/12 dark:border-[#A78BFA]/15 pb-3">
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                          {slot.label} // {slot.role}
                        </span>
                        {meta && (
                          <span
                            aria-hidden="true"
                            className="unicode-glyph inline-flex items-center justify-center w-8 h-8 rounded-[10px] border border-[#6D3FA6]/20 bg-[#F5F0FC] dark:bg-[#6D3FA6]/25 text-[#5B2D90] dark:text-[#DDD6FE] text-base leading-none shrink-0"
                          >
                            {meta.glyph}
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline justify-between gap-2 pt-0.5">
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
                    </div>

                    <p className="font-serif text-[15px] text-[#35303A] dark:text-[#D9D4E3] leading-relaxed">
                      {slot.voice}
                    </p>
                  </article>
                );
              })}
            </div>

            {/* Informed Synthesis & Chromatic Frequency Modules */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 rounded-[15px] border border-[#6D3FA6]/20 dark:border-[#A78BFA]/20 bg-[#FAF8FD]/90 dark:bg-[#1E1B27]/90 p-5 sm:p-6 space-y-3.5 shadow-[0_1px_2px_rgba(109,63,166,0.05)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#6D3FA6]/12 dark:border-[#A78BFA]/15 pb-2.5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                    TRANSIT SYNTHESIS
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5B5565] dark:text-[#B8B0C8]">
                    {synthesis.elementalSummary}
                  </span>
                </div>

                <p className="font-serif italic text-lg sm:text-xl text-[#171413] dark:text-[#F5F3F8] leading-relaxed">
                  {synthesis.interplay}
                </p>

                <p className="font-mono text-[11px] text-[#4A4454] dark:text-[#C8C1D6] leading-relaxed pt-3 border-t border-[#6D3FA6]/12 dark:border-[#A78BFA]/15">
                  {synthesis.creativeDirective}
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-[15px] border border-[#6D3FA6]/20 dark:border-[#A78BFA]/20 bg-white/95 dark:bg-[#1E1B27]/95 p-5 sm:p-6 shadow-[0_1px_2px_rgba(109,63,166,0.05)]">
                <div className="space-y-3.5">
                  {synthesis.lunarPhaseNote && (
                    <div className="space-y-1">
                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6D3FA6] dark:text-[#C4B5FD] font-semibold">
                        LUNAR CADENCE
                      </span>
                      <p className="font-serif text-sm text-[#2B2730] dark:text-[#E5E0EE] leading-relaxed">
                        {synthesis.lunarPhaseNote}
                      </p>
                    </div>
                  )}

                  <div className="space-y-1">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#5B2D90] dark:text-[#C4B5FD] font-semibold">
                      HOUSE WATCHPOINT
                    </span>
                    <p className="font-serif text-sm text-[#35303A] dark:text-[#D9D4E3] leading-relaxed">
                      {synthesis.shadowTension}
                    </p>
                  </div>
                </div>

                <div className="pt-3.5 border-t border-[#6D3FA6]/12 dark:border-[#A78BFA]/15 space-y-2.5">
                  <div className="grid grid-cols-4 gap-2">
                    {swatches.slice(0, 4).map((sw) => (
                      <div key={`${sw.name}-${sw.hex}`} className="space-y-1">
                        <div
                          className="h-6 rounded-[7px] border border-[#171413]/12 dark:border-white/15"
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
                      MATERIAL AFFINITY: {materials.join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Quiet Archival Registration Footer */}
            <div className="flex items-center justify-between pt-1 font-mono text-[8.5px] uppercase tracking-[0.22em] text-[#6D3FA6]/55 dark:text-[#C4B5FD]/50">
              <span>CEL_REF_01</span>
              <span>TRANSIT_LOCK</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default CelestialCalibrationPlate;

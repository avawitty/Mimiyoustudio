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
      className="py-12 md:py-16"
    >
      <div
        className="relative border border-white/15 bg-[#0A0A0A] text-[#F9F8F6] overflow-hidden shadow-2xl"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      >
        {/* Corner Registration Marks */}
        <span className="pointer-events-none absolute top-3 left-4 font-mono text-[8.5px] uppercase tracking-[0.22em] text-white/35">
          CEL_REF_01
        </span>
        <span className="pointer-events-none absolute bottom-3 right-4 font-mono text-[8.5px] uppercase tracking-[0.22em] text-white/35">
          TRANSIT_LOCK
        </span>

        {/* Obsidian Chamber Header */}
        <div className="px-6 sm:px-10 pt-9 pb-6 border-b border-white/12 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.24em] text-white/60">
              <span className="inline-flex items-center gap-1.5 text-[#DC2626] font-semibold">
                <Compass size={12} />
                CELESTIAL CALIBRATION
              </span>
              <span className="text-white/25">//</span>
              <span className="truncate">{sourceLabel}</span>
              {plate.astronomical?.lunarPhaseLabel && (
                <>
                  <span className="text-white/25">·</span>
                  <span>{plate.astronomical.lunarPhaseLabel}</span>
                </>
              )}
            </div>

            <h3 className="font-serif italic text-3xl sm:text-4xl text-[#F9F8F6] tracking-tight leading-snug">
              {synthesis.headline}
            </h3>
          </div>

          {/* Crisp Dark-Surface Controls */}
          {!isReadingMode && (
            <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
              {onToggleInclude && (
                <button
                  type="button"
                  data-testid="celestial-share-toggle"
                  onClick={() => onToggleInclude(!includedOnShare)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 border font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                    includedOnShare
                      ? 'border-[#991B1B] bg-[#991B1B]/20 text-[#FCA5A5]'
                      : 'border-white/20 bg-white/5 text-white/70 hover:text-white'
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
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 border font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                    isCustomizing
                      ? 'border-[#F9F8F6] bg-[#F9F8F6] text-[#0A0A0A]'
                      : 'border-white/20 bg-white/5 text-white/85 hover:border-white/50'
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
                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-white/20 bg-white/5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/70 hover:text-white transition-colors cursor-pointer"
              >
                {isCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
                <span>{isCollapsed ? 'Show' : 'Hide'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Body */}
        {!isCollapsed && (
          <div className="p-6 sm:p-10 space-y-8">
            {/* Inline Customize Drawer */}
            {isCustomizing && !isReadingMode && onUpdatePlate && (
              <div className="no-print border border-white/15 bg-white text-[#141413] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/10">
                  <div className="space-y-0.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] font-semibold text-[#141413]">
                      Customize Chart for This Issue
                    </p>
                    <p className="font-sans text-[11px] text-black/65">
                      Personal birth details are always stripped before sharing or exporting.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {hasConfiguredCelestialProfile(savedProfileCelestial) && (
                      <button
                        type="button"
                        onClick={handleApplyPersonalProfile}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0D7A53]/40 bg-[#E6F7F0] text-[#0D7A53] font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                      >
                        <UserCheck size={12} />
                        <span>Use My Profile</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleApplyCreationChart}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-black/20 bg-stone-50 text-[#141413] font-mono text-[10px] uppercase tracking-wider cursor-pointer"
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

            {/* Big Three Triad Cards: Sun · Moon · Rising */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {triadSlots.map((slot) => {
                const meta = getZodiacMeta(slot.sign);
                return (
                  <div
                    key={slot.key}
                    className="border border-white/15 bg-white/[0.03] p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/60">
                          {slot.label} // {slot.role}
                        </span>
                        {meta && (
                          <span className="text-base text-[#DC2626]">{meta.glyph}</span>
                        )}
                      </div>

                      <div className="flex items-baseline justify-between gap-2 pt-1">
                        <h4
                          className={`font-serif italic text-2xl sm:text-3xl leading-tight ${
                            meta ? 'text-[#F9F8F6]' : 'text-white/40'
                          }`}
                        >
                          {meta ? meta.sign : 'Unset'}
                        </h4>
                        {meta && (
                          <span className="font-mono text-[9.5px] uppercase tracking-wider text-white/55">
                            {meta.element} · {meta.modality}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="font-serif text-sm text-white/75 leading-relaxed">
                      {slot.voice}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Informed Synthesis & Chromatic Frequency */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 border border-white/15 bg-white/[0.025] p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#DC2626] font-semibold">
                    TRANSIT SYNTHESIS
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-white/55">
                    {synthesis.elementalSummary}
                  </span>
                </div>

                <p className="font-serif italic text-lg sm:text-xl text-[#F9F8F6] leading-relaxed">
                  {synthesis.interplay}
                </p>

                <p className="font-mono text-[11px] text-white/70 leading-relaxed pt-3 border-t border-white/10">
                  {synthesis.creativeDirective}
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between gap-4 border border-white/15 bg-white/[0.025] p-6">
                <div className="space-y-3">
                  {synthesis.lunarPhaseNote && (
                    <div className="space-y-1">
                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-white/55">
                        LUNAR CADENCE
                      </span>
                      <p className="font-serif text-sm text-[#F9F8F6]/90 leading-relaxed">
                        {synthesis.lunarPhaseNote}
                      </p>
                    </div>
                  )}

                  <div className="space-y-1">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#DC2626]">
                      HOUSE WATCHPOINT
                    </span>
                    <p className="font-serif text-sm text-white/75 leading-relaxed">
                      {synthesis.shadowTension}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 space-y-2.5">
                  <div className="grid grid-cols-4 gap-2">
                    {swatches.slice(0, 4).map((sw) => (
                      <div key={`${sw.name}-${sw.hex}`} className="space-y-1">
                        <div
                          className="h-6 border border-white/20"
                          style={{ backgroundColor: sw.hex }}
                          title={`${sw.name} (${sw.hex})`}
                        />
                        <span className="block font-mono text-[8.5px] uppercase text-white/60 truncate">
                          {sw.name}
                        </span>
                      </div>
                    ))}
                  </div>

                  {materials.length > 0 && (
                    <p className="font-mono text-[9.5px] uppercase tracking-wider text-white/60">
                      MATERIAL AFFINITY: {materials.join(' · ')}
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

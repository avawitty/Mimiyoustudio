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

  // If shared/reading mode and user hid cosmic coordinates for sharing, omit cleanly
  if (isReadingMode && plate.includedInPublication === false) {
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
      className="py-12 md:py-16 border-t border-nous-border/70"
    >
      <div className="rounded-3xl border border-nous-border/85 bg-nous-surface/95 dark:bg-zinc-900/80 shadow-xs overflow-hidden">
        {/* Clean Editorial Header */}
        <div className="px-6 sm:px-8 py-6 border-b border-nous-border/60 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
              <span className="inline-flex items-center gap-1.5 text-[#0D7A53] dark:text-[#109E6C] font-semibold">
                <Compass size={12} />
                Cosmic Coordinates
              </span>
              <span>·</span>
              <span className="truncate">{sourceLabel}</span>
              {plate.astronomical?.lunarPhaseLabel && (
                <>
                  <span>·</span>
                  <span>{plate.astronomical.lunarPhaseLabel}</span>
                </>
              )}
            </div>

            <h3 className="font-serif italic text-2xl sm:text-3xl text-nous-text tracking-tight leading-snug">
              {synthesis.headline}
            </h3>
          </div>

          {/* Crisp, Simple Action Controls */}
          {!isReadingMode && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onToggleInclude && (
                <button
                  type="button"
                  data-testid="celestial-share-toggle"
                  onClick={() => onToggleInclude(!includedOnShare)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-sans font-medium transition-colors cursor-pointer ${
                    includedOnShare
                      ? 'border-[#109E6C]/45 bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#109E6C]'
                      : 'border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {includedOnShare ? <Eye size={13} /> : <EyeOff size={13} />}
                  <span>{includedOnShare ? 'Shown when sharing' : 'Hidden when sharing'}</span>
                </button>
              )}

              {onUpdatePlate && (
                <button
                  type="button"
                  onClick={() => {
                    if (isCollapsed) setIsCollapsed(false);
                    setIsCustomizing((prev) => !prev);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-sans font-medium transition-colors cursor-pointer ${
                    isCustomizing
                      ? 'border-nous-text bg-nous-text text-nous-base'
                      : 'border-nous-border bg-nous-base text-nous-text hover:border-nous-text'
                  }`}
                >
                  <SlidersHorizontal size={13} />
                  <span>{isCustomizing ? 'Done' : 'Customize'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsCollapsed((prev) => !prev)}
                aria-label={isCollapsed ? 'Expand Cosmic Coordinates' : 'Hide Cosmic Coordinates'}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-sans text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                <span>{isCollapsed ? 'Show' : 'Hide'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Body */}
        {!isCollapsed && (
          <div className="p-6 sm:p-8 space-y-6">
            {/* Inline Customize Drawer */}
            {isCustomizing && !isReadingMode && onUpdatePlate && (
              <div className="rounded-2xl border border-nous-border bg-nous-base/65 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-nous-border/50">
                  <div className="space-y-0.5">
                    <p className="font-sans text-xs font-semibold text-nous-text">
                      Customize Chart for This Issue
                    </p>
                    <p className="font-sans text-[11px] text-nous-subtle">
                      Search a birth city, enter Sun · Moon · Rising manually, or use this zine’s
                      creation chart. Personal birth details are always stripped when sharing.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {hasConfiguredCelestialProfile(savedProfileCelestial) && (
                      <button
                        type="button"
                        onClick={handleApplyPersonalProfile}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#109E6C]/40 bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#109E6C] font-sans text-xs font-medium hover:bg-[#109E6C]/15 transition-colors cursor-pointer"
                      >
                        <UserCheck size={12} />
                        <span>Use My Profile</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleApplyCreationChart}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-sans text-xs font-medium hover:border-nous-text transition-colors cursor-pointer"
                    >
                      <Clock size={12} />
                      <span>Use Creation Chart</span>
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
                    className="rounded-2xl border border-nous-border/75 bg-nous-base/55 p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                          {slot.label} · {slot.role}
                        </span>
                        {meta && (
                          <span className="text-base text-[#0D7A53] dark:text-[#109E6C]">
                            {meta.glyph}
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline justify-between gap-2">
                        <h4
                          className={`font-serif italic text-2xl leading-tight ${
                            meta ? 'text-nous-text' : 'text-nous-subtle/60'
                          }`}
                        >
                          {meta ? meta.sign : 'Not set'}
                        </h4>
                        {meta && (
                          <span className="font-mono text-[10px] text-nous-subtle">
                            {meta.element} · {meta.modality}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      {slot.voice}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Informed Synthesis & Zine Relevance */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
              <div className="lg:col-span-7 rounded-2xl border border-nous-border/70 bg-nous-base/40 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-[#109E6C] font-semibold">
                    Editorial Synthesis
                  </span>
                  <span className="font-mono text-[10px] text-nous-subtle">
                    {synthesis.elementalSummary}
                  </span>
                </div>

                <p className="font-serif text-base sm:text-lg text-nous-text leading-relaxed">
                  {synthesis.interplay}
                </p>

                <p className="font-sans text-xs sm:text-sm text-nous-subtle leading-relaxed pt-2 border-t border-nous-border/50">
                  {synthesis.creativeDirective}
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-2xl border border-nous-border/70 bg-nous-base/40 p-5">
                <div className="space-y-3">
                  {synthesis.lunarPhaseNote && (
                    <div className="space-y-1">
                      <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                        Lunar Cadence
                      </span>
                      <p className="font-sans text-xs text-nous-text leading-relaxed">
                        {synthesis.lunarPhaseNote}
                      </p>
                    </div>
                  )}

                  <div className="space-y-1">
                    <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                      Creative Watchpoint
                    </span>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      {synthesis.shadowTension}
                    </p>
                  </div>
                </div>

                {/* Compact Palette & Materiality Footer */}
                <div className="pt-3 border-t border-nous-border/50 space-y-2.5">
                  <div className="grid grid-cols-4 gap-2">
                    {swatches.slice(0, 4).map((sw) => (
                      <div key={`${sw.name}-${sw.hex}`} className="space-y-1">
                        <div
                          className="h-7 rounded-lg border border-black/10 dark:border-white/10"
                          style={{ backgroundColor: sw.hex }}
                          title={`${sw.name} (${sw.hex})`}
                        />
                        <span className="block font-mono text-[9px] text-nous-subtle truncate">
                          {sw.name}
                        </span>
                      </div>
                    ))}
                  </div>

                  {materials.length > 0 && (
                    <p className="font-mono text-[10px] text-nous-subtle">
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

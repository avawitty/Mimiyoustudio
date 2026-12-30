import React, { useMemo } from 'react';
import { Loader2, RefreshCw, Sparkles } from 'lucide-react';
import type { StyleDNA, TailorCalibrationInput, TasteProfileVersion } from '../../types';
import {
  derivePresentationFromTailorCalibration,
  resolveEditorialPresentationTokens,
} from '../../utils/editorialPresentation';
import { normalizeCompositionSubject } from '../../utils/preGenPromptAutocomplete';

interface TailorLiveSpreadPreviewProps {
  calibration: TailorCalibrationInput;
  compiledDna?: StyleDNA | null;
  manifestationUrl?: string;
  referencePreviewUrl?: string;
  compact?: boolean;
  label?: string;
  sublabel?: string;
  isGeneratingMood?: boolean;
  onGenerateMoodRender?: () => void;
  showMoodAction?: boolean;
  showSpecsFooter?: boolean;
  className?: string;
}

function getLuminance(hex: string): number {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return 0.94;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function pickSpreadSurfaceColors(
  calibration: TailorCalibrationInput,
  compiledDna?: StyleDNA | null
) {
  const rawPalette = [
    ...(calibration.chromatics?.favoriteColors || []),
    ...(compiledDna?.paletteHexes || []),
  ]
    .map((h) => (typeof h === 'string' ? h.trim() : ''))
    .filter((h) => /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(h));

  const uniquePalette = Array.from(new Set(rawPalette));
  const byLuminance = [...uniquePalette].sort((a, b) => getLuminance(b) - getLuminance(a));

  const lightest = byLuminance[0];
  const darkest = byLuminance[byLuminance.length - 1];

  // Respect explicit dark canvas if user favored mostly dark colors; otherwise editorial archival paper
  const isDarkPaper =
    uniquePalette.length > 0 &&
    getLuminance(lightest) < 0.35;

  const paperHex = isDarkPaper
    ? darkest || '#161514'
    : lightest && getLuminance(lightest) > 0.76
    ? lightest
    : '#FAF8F5';

  const paperLum = getLuminance(paperHex);
  const inkHex = paperLum > 0.45 ? '#181715' : '#F5F2EC';
  const mutedInkHex = paperLum > 0.45 ? '#66615A' : '#A9A298';
  const borderHex = paperLum > 0.45 ? 'rgba(24, 23, 21, 0.12)' : 'rgba(245, 242, 236, 0.14)';

  // Pick accent that contrasts gently against paper
  const accentHex =
    uniquePalette.find((hex) => Math.abs(getLuminance(hex) - paperLum) > 0.25) ||
    '#0D7A53';

  return {
    paperHex,
    inkHex,
    mutedInkHex,
    borderHex,
    accentHex,
    swatches: (uniquePalette.length > 0 ? uniquePalette : ['#FAF8F5', '#181715', '#0D7A53']).slice(0, 5),
  };
}

export function describeCalibrationDiffList(
  base: TailorCalibrationInput | undefined | null,
  current: TailorCalibrationInput
): string[] {
  if (!base) return [];
  const changes: string[] = [];

  const basePres = derivePresentationFromTailorCalibration(base);
  const currPres = derivePresentationFromTailorCalibration(current);

  if (
    JSON.stringify(base.chromatics?.favoriteColors || []) !==
      JSON.stringify(current.chromatics?.favoriteColors || []) ||
    JSON.stringify(base.chromatics?.rejectedColors || []) !==
      JSON.stringify(current.chromatics?.rejectedColors || []) ||
    (base.chromatics?.activeThemeRef?.themeId || '') !==
      (current.chromatics?.activeThemeRef?.themeId || '') ||
    (base.chromatics?.warmth ?? null) !== (current.chromatics?.warmth ?? null) ||
    (base.chromatics?.contrast ?? null) !== (current.chromatics?.contrast ?? null)
  ) {
    changes.push('palette');
  }

  if (
    basePres.typography !== currPres.typography ||
    basePres.fontPairing !== currPres.fontPairing ||
    JSON.stringify(basePres.customFontPairing || null) !==
      JSON.stringify(currPres.customFontPairing || null) ||
    (base.composition?.typography || '') !== (current.composition?.typography || '')
  ) {
    changes.push('typography');
  }

  if (
    basePres.spacing !== currPres.spacing ||
    basePres.preset !== currPres.preset ||
    Math.abs((basePres.imageToTextRatio || 50) - (currPres.imageToTextRatio || 50)) >= 2 ||
    (base.composition?.spacing || '') !== (current.composition?.spacing || '')
  ) {
    changes.push('page layout');
  }

  if (
    JSON.stringify(base.composition?.subject || null) !==
    JSON.stringify(current.composition?.subject || null)
  ) {
    changes.push('image subjects');
  }

  if (
    JSON.stringify(base.visualVocabulary || []) !== JSON.stringify(current.visualVocabulary || []) ||
    JSON.stringify(base.materiality || []) !== JSON.stringify(current.materiality || [])
  ) {
    changes.push('visual references');
  }

  if (
    JSON.stringify(base.narrativeRegister || []) !== JSON.stringify(current.narrativeRegister || []) ||
    (base.editorialIntent || '').trim() !== (current.editorialIntent || '').trim()
  ) {
    changes.push('voice');
  }

  if (
    JSON.stringify(base.creativeBoundaries || []) !== JSON.stringify(current.creativeBoundaries || [])
  ) {
    changes.push('boundaries');
  }

  return changes;
}

export function formatChangedAspectsPhrase(changes: string[]): string {
  if (changes.length === 0) return '';
  if (changes.length === 1) return changes[0];
  if (changes.length === 2) return `${changes[0]} and ${changes[1]}`;
  return `${changes.slice(0, 2).join(', ')}, and ${changes.length - 2} more`;
}

export const TailorLiveSpreadPreview: React.FC<TailorLiveSpreadPreviewProps> = ({
  calibration,
  compiledDna,
  manifestationUrl,
  referencePreviewUrl,
  compact = false,
  label,
  sublabel,
  isGeneratingMood = false,
  onGenerateMoodRender,
  showMoodAction = false,
  showSpecsFooter = true,
  className = '',
}) => {
  const presentation = useMemo(
    () => derivePresentationFromTailorCalibration(calibration),
    [calibration]
  );
  const tokens = useMemo(
    () => resolveEditorialPresentationTokens(presentation),
    [presentation]
  );
  const spread = useMemo(() => tokens.getPlateGridSpans(0), [tokens]);
  const surface = useMemo(
    () => pickSpreadSurfaceColors(calibration, compiledDna),
    [calibration, compiledDna]
  );
  const subjectConfig = useMemo(
    () => normalizeCompositionSubject(calibration.composition?.subject),
    [calibration.composition?.subject]
  );

  const imageUrl = manifestationUrl?.trim() || referencePreviewUrl?.trim() || '';
  const spacingPadding =
    presentation.spacing === 'generous'
      ? compact
        ? 'p-5 sm:p-6'
        : 'p-6 sm:p-8'
      : presentation.spacing === 'compact'
      ? compact
        ? 'p-3'
        : 'p-4'
      : compact
      ? 'p-4'
      : 'p-5 sm:p-6';

  const spacingGap =
    presentation.spacing === 'generous'
      ? 'gap-5'
      : presentation.spacing === 'compact'
      ? 'gap-2.5'
      : 'gap-4';

  const headlineText = useMemo(() => {
    const firstVocab = calibration.visualVocabulary?.find((v) => v.trim());
    const firstMaterial = calibration.materiality?.find((m) => m.trim());
    if (firstVocab && firstMaterial) {
      return `${firstVocab} in ${firstMaterial.toLowerCase()}`;
    }
    if (firstVocab) return `Notes on ${firstVocab}`;
    if (calibration.brandIdentity?.brandName?.trim()) {
      return calibration.brandIdentity.brandName.trim();
    }
    return 'Quiet Rooms & Unhurried Light';
  }, [calibration.visualVocabulary, calibration.materiality, calibration.brandIdentity?.brandName]);

  const excerptText = useMemo(() => {
    const intent = calibration.editorialIntent?.trim();
    if (intent && intent.length >= 24) {
      return intent.length > 145 ? `${intent.slice(0, 142).trimEnd()}…` : intent;
    }
    const register = calibration.narrativeRegister?.slice(0, 2).join(', ');
    if (register) {
      return `Composed with a ${register.toLowerCase()} cadence—balancing open margin air with tactile focus on surface, shadow, and proportion.`;
    }
    return 'Balancing open margin air with tactile focus on proportion, paper grain, and quiet typographic hierarchy.';
  }, [calibration.editorialIntent, calibration.narrativeRegister]);

  const activeMotif =
    subjectConfig.subjectFocus?.trim() ||
    subjectConfig.primaryTypes[0]?.replace(/-/g, ' ') ||
    calibration.materiality?.[0] ||
    'Still study';

  const mediaWidth = Math.min(72, Math.max(30, tokens.mediaWidthPct));
  const proseWidth = 100 - mediaWidth;

  return (
    <div
      data-testid="tailor-live-spread-preview"
      className={`space-y-3 min-w-0 ${className}`}
    >
      {(label || sublabel) && (
        <div className="flex items-baseline justify-between gap-2 min-w-0">
          {label && (
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-text font-semibold truncate">
              {label}
            </span>
          )}
          {sublabel && (
            <span className="font-mono text-[10px] text-nous-subtle tabular-nums shrink-0">
              {sublabel}
            </span>
          )}
        </div>
      )}

      {/* Live Editorial Spread Canvas — reacts immediately to fonts, spacing, palette & image-to-text ratio */}
      <div
        className={`rounded-2xl border overflow-hidden transition-all duration-300 ${spacingPadding}`}
        style={{
          backgroundColor: surface.paperHex,
          borderColor: surface.borderHex,
          color: surface.inkHex,
        }}
      >
        {/* Running Masthead */}
        <div
          className="flex items-center justify-between gap-2 pb-2.5 mb-3.5 border-b"
          style={{ borderColor: surface.borderHex }}
        >
          <span
            className="text-[9px] uppercase tracking-[0.18em] truncate"
            style={{ fontFamily: tokens.fonts.meta, color: surface.mutedInkHex }}
          >
            {tokens.presetDef.name}
          </span>
          <span
            className="text-[9px] uppercase tracking-[0.16em] tabular-nums shrink-0"
            style={{ fontFamily: tokens.fonts.meta, color: surface.accentHex }}
          >
            {presentation.spacing} space · {spread.isFullPlate ? 'Full plate' : `${mediaWidth}/${proseWidth}`}
          </span>
        </div>

        {/* Spread Body: Full Plate vs Split Image-to-Text Ratio */}
        {spread.isFullPlate ? (
          <div className={`flex flex-col ${spacingGap}`}>
            <div
              className={`relative w-full overflow-hidden rounded-xl border ${
                compact ? 'aspect-[16/10]' : 'aspect-[4/3]'
              }`}
              style={{ borderColor: surface.borderHex }}
            >
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Editorial spread plate"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex flex-col justify-between p-4"
                  style={{
                    background: `linear-gradient(135deg, ${surface.swatches[0]} 0%, ${
                      surface.swatches[1] || surface.accentHex
                    }26 100%)`,
                  }}
                >
                  <span
                    className="text-[9px] uppercase tracking-[0.18em]"
                    style={{ fontFamily: tokens.fonts.meta, color: surface.mutedInkHex }}
                  >
                    Plate I · {activeMotif}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {surface.swatches.map((hex, i) => (
                      <span
                        key={`${hex}-${i}`}
                        className="w-5 h-5 rounded-full border"
                        style={{ backgroundColor: hex, borderColor: surface.borderHex }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div
              className={`space-y-1.5 ${
                tokens.isCenteredMasthead ? 'text-center mx-auto max-w-[90%]' : 'text-left'
              }`}
            >
              <h3
                className={`${compact ? 'text-lg' : 'text-2xl'} leading-[1.12] [text-wrap:balance]`}
                style={{
                  fontFamily: tokens.fonts.heading,
                  fontStyle: tokens.fonts.headingClass.includes('italic') ? 'italic' : 'normal',
                }}
              >
                {headlineText}
              </h3>
              <p
                className={`${compact ? 'text-[11px]' : 'text-xs'} leading-relaxed`}
                style={{
                  fontFamily: tokens.fonts.body,
                  color: surface.mutedInkHex,
                }}
              >
                {excerptText}
              </p>
            </div>
          </div>
        ) : (
          <div className={`flex flex-row items-stretch ${spacingGap}`}>
            {/* Media Column scaled live by imageToTextRatio */}
            <div
              className="min-w-0 shrink-0 transition-all duration-300"
              style={{ width: `${mediaWidth}%` }}
            >
              <div
                className={`relative w-full h-full min-h-[145px] ${
                  compact ? 'aspect-[4/5]' : 'aspect-[3/4]'
                } overflow-hidden rounded-xl border`}
                style={{ borderColor: surface.borderHex }}
              >
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt="Editorial spread plate"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    className="w-full h-full flex flex-col justify-between p-3.5"
                    style={{
                      background: `linear-gradient(155deg, ${
                        surface.swatches[1] || surface.accentHex
                      }24 0%, ${surface.swatches[0]} 68%, ${surface.accentHex}20 100%)`,
                    }}
                  >
                    <span
                      className="text-[8.5px] uppercase tracking-[0.16em]"
                      style={{ fontFamily: tokens.fonts.meta, color: surface.mutedInkHex }}
                    >
                      Fig. 01
                    </span>
                    <div className="space-y-1.5">
                      <span
                        className="block text-[9.5px] capitalize leading-tight"
                        style={{ fontFamily: tokens.fonts.meta, color: surface.inkHex }}
                      >
                        {activeMotif}
                      </span>
                      <div className="flex items-center gap-1">
                        {surface.swatches.slice(0, 4).map((hex, i) => (
                          <span
                            key={`${hex}-${i}`}
                            className="w-3.5 h-3.5 rounded-full border"
                            style={{ backgroundColor: hex, borderColor: surface.borderHex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Prose Column scaled live by remaining ratio */}
            <div
              className={`min-w-0 flex-1 flex flex-col justify-between py-0.5 ${
                tokens.isCenteredMasthead ? 'text-center items-center' : 'text-left items-start'
              }`}
            >
              <div className="space-y-2 min-w-0 w-full">
                <span
                  className="block text-[8.5px] uppercase tracking-[0.16em] truncate"
                  style={{ fontFamily: tokens.fonts.meta, color: surface.accentHex }}
                >
                  {calibration.narrativeRegister?.[0] || 'Editorial Folio'}
                </span>
                <h3
                  className={`${compact ? 'text-base' : 'text-xl'} leading-[1.15] [text-wrap:balance] break-words`}
                  style={{
                    fontFamily: tokens.fonts.heading,
                    fontStyle: tokens.fonts.headingClass.includes('italic') ? 'italic' : 'normal',
                  }}
                >
                  {headlineText}
                </h3>
                <p
                  className={`${compact ? 'text-[10.5px] line-clamp-4' : 'text-[11.5px] line-clamp-5'} leading-relaxed`}
                  style={{
                    fontFamily: tokens.fonts.body,
                    color: surface.mutedInkHex,
                  }}
                >
                  {excerptText}
                </p>
              </div>

              <div
                className="w-full pt-2.5 mt-3 border-t flex items-center justify-between gap-2"
                style={{ borderColor: surface.borderHex }}
              >
                <div className="flex items-center gap-1">
                  {surface.swatches.slice(0, 4).map((hex, i) => (
                    <span
                      key={`${hex}-${i}`}
                      className="w-2.5 h-2.5 rounded-full border"
                      style={{ backgroundColor: hex, borderColor: surface.borderHex }}
                    />
                  ))}
                </div>
                <span
                  className="text-[8.5px] uppercase tracking-[0.14em] truncate"
                  style={{ fontFamily: tokens.fonts.meta, color: surface.mutedInkHex }}
                >
                  {tokens.fonts.pairing?.shortLabel || tokens.fonts.fontStyle}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Unboxed Live Specs & Optional AI Mood Render trigger */}
      {showSpecsFooter && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] text-nous-subtle min-w-0">
            <span className="text-nous-text font-medium truncate">
              {tokens.fonts.pairing?.displayName || tokens.fonts.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{presentation.spacing} whitespace</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {spread.isFullPlate ? 'Full plate' : `${mediaWidth}% image`}
            </span>
          </div>

          {showMoodAction && onGenerateMoodRender && (
            <button
              type="button"
              data-testid="tailor-generate-mood-render-btn"
              onClick={onGenerateMoodRender}
              disabled={isGeneratingMood}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-nous-border bg-nous-surface hover:border-[#0D7A53] text-nous-text font-sans text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isGeneratingMood ? (
                <Loader2 size={12} className="animate-spin text-[#0D7A53]" />
              ) : manifestationUrl ? (
                <RefreshCw size={12} className="text-[#0D7A53]" />
              ) : (
                <Sparkles size={12} className="text-[#0D7A53]" />
              )}
              <span>
                {isGeneratingMood
                  ? 'Rendering mood…'
                  : manifestationUrl
                  ? 'Refresh mood render'
                  : 'Generate mood render'}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

interface TailorSpreadCompareViewProps {
  leftTitle: string;
  leftSubtitle?: string;
  leftCalibration: TailorCalibrationInput;
  leftStyleDna?: StyleDNA | null;
  leftImageUrl?: string;
  rightTitle: string;
  rightSubtitle?: string;
  rightCalibration: TailorCalibrationInput;
  rightStyleDna?: StyleDNA | null;
  rightImageUrl?: string;
}

export const TailorSpreadCompareView: React.FC<TailorSpreadCompareViewProps> = ({
  leftTitle,
  leftSubtitle,
  leftCalibration,
  leftStyleDna,
  leftImageUrl,
  rightTitle,
  rightSubtitle,
  rightCalibration,
  rightStyleDna,
  rightImageUrl,
}) => {
  const leftPres = useMemo(
    () => derivePresentationFromTailorCalibration(leftCalibration),
    [leftCalibration]
  );
  const rightPres = useMemo(
    () => derivePresentationFromTailorCalibration(rightCalibration),
    [rightCalibration]
  );
  const leftTokens = useMemo(
    () => resolveEditorialPresentationTokens(leftPres),
    [leftPres]
  );
  const rightTokens = useMemo(
    () => resolveEditorialPresentationTokens(rightPres),
    [rightPres]
  );
  const diffAspects = useMemo(
    () => describeCalibrationDiffList(leftCalibration, rightCalibration),
    [leftCalibration, rightCalibration]
  );

  const observations: string[] = [];
  if (leftPres.spacing !== rightPres.spacing) {
    observations.push(`Empty space shifted from ${leftPres.spacing} to ${rightPres.spacing}`);
  }
  if (Math.abs((leftPres.imageToTextRatio || 50) - (rightPres.imageToTextRatio || 50)) >= 2) {
    observations.push(
      `Image ratio moved from ${leftPres.imageToTextRatio}% to ${rightPres.imageToTextRatio}%`
    );
  }
  if (leftTokens.fonts.label !== rightTokens.fonts.label) {
    observations.push(
      `Typography changed from ${leftTokens.fonts.pairing?.displayName || leftTokens.fonts.label} to ${
        rightTokens.fonts.pairing?.displayName || rightTokens.fonts.label
      }`
    );
  }
  if (leftPres.preset !== rightPres.preset) {
    observations.push(`Layout changed from ${leftTokens.presetDef.name} to ${rightTokens.presetDef.name}`);
  }
  if (diffAspects.includes('palette')) {
    observations.push('Palette swatches shifted');
  }

  return (
    <div data-testid="tailor-spread-compare" className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <TailorLiveSpreadPreview
          calibration={leftCalibration}
          compiledDna={leftStyleDna}
          manifestationUrl={leftImageUrl}
          compact
          label={leftTitle}
          sublabel={leftSubtitle}
          showMoodAction={false}
          showSpecsFooter
        />
        <TailorLiveSpreadPreview
          calibration={rightCalibration}
          compiledDna={rightStyleDna}
          manifestationUrl={rightImageUrl}
          compact
          label={rightTitle}
          sublabel={rightSubtitle}
          showMoodAction={false}
          showSpecsFooter
        />
      </div>

      <div className="pt-3 border-t border-nous-border/70 text-xs font-sans text-nous-subtle leading-relaxed">
        {observations.length > 0 ? (
          <span>
            <strong className="font-medium text-nous-text">What shifted:</strong>{' '}
            {observations.join(' · ')}.
          </span>
        ) : diffAspects.length > 0 ? (
          <span>
            <strong className="font-medium text-nous-text">What shifted:</strong>{' '}
            Updated {formatChangedAspectsPhrase(diffAspects)}.
          </span>
        ) : (
          <span>Both spreads share the same page proportions, typography, and palette.</span>
        )}
      </div>
    </div>
  );
};

export function summarizeProofMeta(ver: TasteProfileVersion): {
  fontName: string;
  spacing: string;
  ratio: number;
  swatches: string[];
} {
  const pres = derivePresentationFromTailorCalibration(ver.calibration);
  const tokens = resolveEditorialPresentationTokens(pres);
  const candidateColors = [
    ...(ver.calibration?.chromatics?.favoriteColors || []),
    ...(ver.styleDna?.paletteHexes || []),
  ].filter((c) => typeof c === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(c.trim()));
  const swatches = Array.from(new Set(candidateColors)).slice(0, 4);
  return {
    fontName: tokens.fonts.pairing?.displayName || tokens.fonts.fontStyle,
    spacing: pres.spacing,
    ratio: pres.imageToTextRatio,
    swatches,
  };
}

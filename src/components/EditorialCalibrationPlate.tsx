import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Unlock,
} from 'lucide-react';
import {
  EPISTEMIC_LABELS,
  FONT_CATALOG,
  getFontCatalogEntry,
  getMaterialAnalogy,
  getOntologySource,
  getTypographicClassification,
} from '../data/aestheticCorrespondenceOntology';
import {
  PRIMARY_CHROMATIC_ROLES,
  adjustCalibrationDials,
  clearPlateOverride,
  diffFromOriginalProposal,
  evaluateContrastLevel,
  exportDesignBriefJson,
  exportDesignBriefMarkdown,
  regenerateUnlockedTokens,
  resetSingleTokenToOriginal,
  restoreRevision,
  saveNamedRevision,
  selectEditorialDirection,
  setPlateOverride,
  toggleColorTokenLock,
  toggleTypeTokenLock,
  updateColorToken,
  updateTypeToken,
  validateFontToken,
  type EditorialCalibrationRecord,
  type EditorialDirectionId,
} from '../utils/aestheticCorrespondenceEngine';

interface EditorialCalibrationPlateProps {
  record: EditorialCalibrationRecord;
  issueTitle: string;
  issueExcerpt?: string;
  curatorialNote?: string;
  colorAtmosphereNote?: string;
  archivalFramingNote?: string;
  curatorHandle?: string;
  registerLabel?: string;
  accessionCode?: string;
  plateTopics?: Array<{ key: string; label: string; summary?: string }>;
  isReadingMode?: boolean;
  defaultExpanded?: boolean;
  onChangeRecord: (next: EditorialCalibrationRecord, note?: string) => void;
  onApplyToIssue?: (next: EditorialCalibrationRecord) => void;
  onResetIssueTokens?: () => void;
  onPromoteToTailor?: (record: EditorialCalibrationRecord) => void;
  onSendToLoom?: () => void;
  shareBrandingMode?: 'cover' | 'calibration';
  onChangeShareBrandingMode?: (mode: 'cover' | 'calibration') => void;
  /** Optional collapsible symbolic interpretation layer (CelestialCalibrationPlate) */
  celestialLensNode?: React.ReactNode;
  celestialLensLabel?: string;
}

const DIRECTION_OPTIONS: Array<{ id: EditorialDirectionId; short: string }> = [
  { id: 'congruence', short: 'Congruence' },
  { id: 'counterpoint', short: 'Counterpoint' },
  { id: 'metaphor', short: 'Metaphor' },
];

export const EditorialCalibrationPlate: React.FC<EditorialCalibrationPlateProps> = ({
  record,
  issueTitle,
  issueExcerpt,
  curatorialNote,
  colorAtmosphereNote,
  archivalFramingNote,
  curatorHandle,
  registerLabel,
  accessionCode,
  plateTopics = [],
  isReadingMode = false,
  defaultExpanded = false,
  onChangeRecord,
  onApplyToIssue,
  onResetIssueTokens,
  onPromoteToTailor,
  onSendToLoom,
  shareBrandingMode = 'cover',
  onChangeShareBrandingMode,
  celestialLensNode,
  celestialLensLabel = 'Celestial Lens',
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [showFineTune, setShowFineTune] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showCelestialLens, setShowCelestialLens] = useState(false);
  const [selectedPlateKey, setSelectedPlateKey] = useState<string>(plateTopics[0]?.key || '');
  const [revisionLabel, setRevisionLabel] = useState('');
  const [copiedFormat, setCopiedFormat] = useState<'md' | 'json' | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const activeDirId = record.selectedDirectionId;
  const activeDir = record.workingDirections[activeDirId];
  const origDir = record.originalProposal.directions[activeDirId];
  const displayType = activeDir.typography.display;
  const displayEntry = getFontCatalogEntry(displayType.fontId);
  const displayClass = getTypographicClassification(displayType.classificationId);
  const displayValidation = useMemo(() => validateFontToken(displayType), [displayType]);

  const activePlateOverride = selectedPlateKey ? record.plateOverrides[selectedPlateKey] : undefined;
  const previewGround = activePlateOverride?.groundHex || activeDir.colors.ground.hex;
  const previewInk = activePlateOverride?.inkHex || activeDir.colors.ink.hex;
  const previewAccent = activePlateOverride?.accentHex || activeDir.colors.accent.hex;
  const previewDisplayEntry = activePlateOverride?.displayFontId
    ? getFontCatalogEntry(activePlateOverride.displayFontId)
    : undefined;
  const previewDisplayStack = previewDisplayEntry?.cssStack || displayType.cssStack;

  const inkContrast = useMemo(
    () => evaluateContrastLevel(previewInk, previewGround),
    [previewInk, previewGround]
  );
  const accentContrast = useMemo(
    () => evaluateContrastLevel(previewAccent, previewGround),
    [previewAccent, previewGround]
  );

  const diffs = useMemo(
    () => diffFromOriginalProposal(record, activeDirId),
    [record, activeDirId]
  );

  const lockedCount = useMemo(() => {
    const colorLocks = PRIMARY_CHROMATIC_ROLES.filter((r) => activeDir.colors[r].locked).length;
    return colorLocks + (displayType.locked ? 1 : 0);
  }, [activeDir, displayType.locked]);

  const resolvedSources = useMemo(
    () =>
      activeDir.sourceIds
        .map((id) => getOntologySource(id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [activeDir.sourceIds]
  );

  const resolvedMaterials = useMemo(
    () =>
      activeDir.materialAnalogyIds
        .map((id) => getMaterialAnalogy(id))
        .filter((m): m is NonNullable<typeof m> => Boolean(m)),
    [activeDir.materialAnalogyIds]
  );

  const primarySubject = record.entities.find((e) => e.kind === 'subject');
  const primaryPerception = record.entities.find((e) => e.kind === 'perception');
  const primaryMetaphor = record.entities.find((e) => e.kind === 'metaphor');

  const resolvedCuratorialNote =
    (curatorialNote || issueExcerpt || '').trim() ||
    activeDir.strategySummary;

  const resolvedColorNote =
    (colorAtmosphereNote || '').trim() ||
    `A restrained 4-register palette anchored by ${activeDir.colors.ground.hex} paper and ${activeDir.colors.ink.hex} ink, punctuated by ${activeDir.colors.accent.hex}${resolvedMaterials[0] ? ` evocative of ${resolvedMaterials[0].label.toLowerCase()}` : ''}.`;

  const resolvedFramingNote =
    (archivalFramingNote || '').trim() || activeDir.semanticRationale;

  const flashNotice = (msg: string) => {
    setActionNotice(msg);
    window.setTimeout(() => {
      setActionNotice((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const handleCopyBrief = async (format: 'md' | 'json') => {
    const payload =
      format === 'md'
        ? exportDesignBriefMarkdown(record, issueTitle)
        : exportDesignBriefJson(record);
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedFormat(format);
      flashNotice(`Copied ${format.toUpperCase()} brief`);
      window.setTimeout(() => setCopiedFormat(null), 1800);
    } catch {
      flashNotice('Clipboard unavailable');
    }
  };

  const handleDownloadJson = () => {
    const payload = exportDesignBriefJson(record);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `editorial-calibration-${activeDir.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashNotice('Downloaded brief JSON');
  };

  const handleSaveSnapshot = () => {
    const next = saveNamedRevision(record, revisionLabel || `${activeDir.label} · Draft`);
    setRevisionLabel('');
    onChangeRecord(next, 'Saved editorial calibration snapshot');
    flashNotice('Saved revision');
  };

  const handleRegenerateUnlocked = () => {
    const next = regenerateUnlockedTokens(record, activeDirId);
    onChangeRecord(next, `Refreshed unlocked tokens (${lockedCount} locked preserved)`);
    flashNotice(
      lockedCount > 0 ? `Refreshed · ${lockedCount} locked kept` : 'Refreshed suggestion'
    );
  };

  const isDisplayModified =
    displayType.fontId !== origDir.typography.display.fontId ||
    displayType.weight !== origDir.typography.display.weight ||
    displayType.trackingEm !== origDir.typography.display.trackingEm ||
    displayType.leading !== origDir.typography.display.leading;

  const displayTracking = Number(
    (displayType.trackingEm + activeDir.dials.trackingDeltaEm).toFixed(3)
  );
  const displayLeading = Number(
    (displayType.leading + activeDir.dials.leadingDelta * 0.25).toFixed(2)
  );

  return (
    <section
      id="plate-07-editorial-calibration"
      aria-label="Notes and provenance editorial calibration"
      className="max-w-xl mx-auto my-8 space-y-2.5"
    >
      {/* UNDERSTATED COLLAPSIBLE DRAWER — matching Pocket Stands Notes & Provenance */}
      <div
        className={`rounded-2xl border transition-colors ${
          expanded
            ? 'border-nous-border bg-[#FAF8F4] dark:bg-stone-900/75'
            : 'border-nous-border/75 bg-nous-base/60 hover:border-nous-text/40'
        }`}
      >
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-nous-text">
                {expanded ? 'Hide notes' : 'Notes & provenance'}
              </span>
              {!expanded && (
                <span className="font-mono text-[9.5px] text-nous-subtle tabular-nums">
                  · 1 type · 4 swatches
                  {curatorHandle ? ` · @${curatorHandle.replace(/^@/, '')}` : ''}
                </span>
              )}
            </div>
            {!expanded && resolvedCuratorialNote && (
              <p className="font-serif italic text-[12px] text-nous-subtle truncate">
                {resolvedCuratorialNote}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1" aria-hidden="true">
              {PRIMARY_CHROMATIC_ROLES.map((role) => (
                <span
                  key={role}
                  title={`${activeDir.colors[role].label} ${activeDir.colors[role].hex}`}
                  className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                  style={{ backgroundColor: activeDir.colors[role].hex }}
                />
              ))}
            </div>
            {expanded ? (
              <ChevronUp size={14} className="text-nous-subtle" aria-hidden="true" />
            ) : (
              <ChevronDown size={14} className="text-nous-subtle" aria-hidden="true" />
            )}
          </div>
        </button>

        {expanded && (
          <div className="px-4 pb-4 pt-3 border-t border-nous-border/65 space-y-4">
            {/* Subtle direction switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
              <div className="flex items-center gap-2.5" role="group" aria-label="Reading lens">
                {DIRECTION_OPTIONS.map((opt, idx) => {
                  const isActive = opt.id === activeDirId;
                  return (
                    <React.Fragment key={opt.id}>
                      {idx > 0 && <span className="text-nous-border" aria-hidden="true">·</span>}
                      <button
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onChangeRecord(selectEditorialDirection(record, opt.id))}
                        className={`uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                          isActive
                            ? 'text-nous-text underline underline-offset-4'
                            : 'text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        {opt.short}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
              {actionNotice && (
                <span className="text-nous-subtle">{actionNotice}</span>
              )}
              {!actionNotice && record.appliedToIssue && (
                <span className="text-nous-subtle">Applied to issue</span>
              )}
            </div>

            {/* Brief Notes (Curatorial Note / Color & Atmosphere / Archival Framing) */}
            <div className="space-y-3">
              <div className="space-y-0.5">
                <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                  Curatorial Note
                </span>
                <p className="font-sans text-[12px] text-nous-text leading-relaxed">
                  {resolvedCuratorialNote}
                </p>
              </div>

              <div className="space-y-0.5">
                <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                  Color &amp; Atmosphere
                </span>
                <p className="font-sans text-[12px] text-nous-text leading-relaxed">
                  {resolvedColorNote}
                </p>
              </div>

              <div className="space-y-0.5">
                <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                  Archival Framing
                </span>
                <p className="font-sans text-[12px] text-nous-text leading-relaxed line-clamp-5">
                  {resolvedFramingNote}
                </p>
              </div>
            </div>

            {/* CHROMATIC REGISTER — 4 Swatches (2x2 pocket card grid) */}
            <div className="pt-3 border-t border-nous-border/60 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                  Chromatic Register · 4
                </span>
                <span className="font-mono text-[9.5px] text-nous-subtle tabular-nums">
                  Ink {inkContrast.label} · Accent {accentContrast.ratio.toFixed(1)}:1
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {PRIMARY_CHROMATIC_ROLES.map((role) => {
                  const token = activeDir.colors[role];
                  return (
                    <div
                      key={role}
                      className="flex items-center justify-between gap-1.5 rounded-lg border border-nous-border/65 bg-nous-surface px-2 py-1.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <label
                          className="relative w-4 h-4 rounded-sm border border-black/15 dark:border-white/20 shrink-0 cursor-pointer block"
                          style={{ backgroundColor: token.hex }}
                          title={`Edit ${token.label}`}
                        >
                          <span className="sr-only">Pick color for {token.label}</span>
                          <input
                            type="color"
                            value={token.hex}
                            disabled={isReadingMode}
                            onChange={(e) =>
                              onChangeRecord(updateColorToken(record, activeDirId, role, e.target.value))
                            }
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                        </label>
                        <div className="min-w-0 leading-tight">
                          <input
                            type="text"
                            value={token.hex}
                            disabled={isReadingMode}
                            aria-label={`${token.label} hex code`}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (/^#?[0-9a-fA-F]{3,6}$/.test(val.trim())) {
                                onChangeRecord(updateColorToken(record, activeDirId, role, val));
                              }
                            }}
                            className="w-[62px] bg-transparent font-sans text-[10.5px] text-nous-text uppercase tabular-nums focus:outline-none"
                          />
                          <span className="block font-mono text-[8.5px] text-nous-subtle truncate">
                            {token.label}
                          </span>
                        </div>
                      </div>

                      {!isReadingMode && (
                        <button
                          type="button"
                          onClick={() => onChangeRecord(toggleColorTokenLock(record, activeDirId, role))}
                          aria-pressed={token.locked}
                          aria-label={`${token.locked ? 'Unlock' : 'Lock'} ${token.label}`}
                          title={token.locked ? 'Locked against regeneration' : 'Lock color'}
                          className="p-1 text-nous-subtle hover:text-nous-text cursor-pointer shrink-0"
                        >
                          {token.locked ? <Lock size={11} /> : <Unlock size={11} />}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* TYPOGRAPHIC SUGGESTION — 1 per reading */}
            <div className="pt-3 border-t border-nous-border/60 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                  Typographic Suggestion · 1
                </span>
                <span className="font-mono text-[9px] text-nous-subtle">
                  {displayValidation.availability === 'loaded'
                    ? 'Preloaded'
                    : displayValidation.availability === 'system_fallback'
                      ? 'System'
                      : 'On-Demand'}{' '}
                  · {displayValidation.license.replace('Open Font License ', 'OFL ')}
                </span>
              </div>

              {/* Quiet specimen preview tied to this zine */}
              <div
                className="rounded-xl border px-3.5 py-3 transition-colors"
                style={{
                  backgroundColor: previewGround,
                  borderColor: activeDir.colors.rule.hex,
                  color: previewInk,
                }}
              >
                <div
                  className="text-xl leading-snug [text-wrap:balance]"
                  style={{
                    fontFamily: previewDisplayStack,
                    fontWeight: displayType.weight,
                    fontStyle: displayType.italic ? 'italic' : 'normal',
                    letterSpacing: `${displayTracking}em`,
                    lineHeight: displayLeading,
                  }}
                >
                  {issueTitle || 'Untitled Edition'}
                </div>
                <div
                  className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[9.5px] font-mono tabular-nums"
                  style={{ color: activeDir.colors.muted.hex }}
                >
                  <span>
                    {previewDisplayEntry?.family || displayType.family} · w{displayType.weight}
                    {displayType.italic ? ' · italic' : ''}
                  </span>
                  <span>
                    {displayClass?.label || displayType.classificationId}
                  </span>
                </div>
              </div>

              {!isReadingMode && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={displayType.fontId}
                    aria-label="Typographic suggestion typeface"
                    onChange={(e) =>
                      onChangeRecord(
                        updateTypeToken(record, activeDirId, 'display', { fontId: e.target.value })
                      )
                    }
                    className="flex-1 min-w-[140px] h-8 px-2 text-[11px] rounded-lg border border-nous-border/70 bg-nous-surface text-nous-text cursor-pointer"
                  >
                    {FONT_CATALOG.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.family}
                      </option>
                    ))}
                  </select>

                  <label className="inline-flex items-center gap-1.5 h-8 px-2 rounded-lg border border-nous-border/70 bg-nous-surface font-mono text-[9.5px] text-nous-subtle tabular-nums">
                    <span>w{displayType.weight}</span>
                    <input
                      type="range"
                      min={displayEntry?.variableAxes.weight.min ?? 400}
                      max={displayEntry?.variableAxes.weight.max ?? 700}
                      step={displayEntry?.variableAxes.weight.step ?? 100}
                      value={displayType.weight}
                      aria-label="Typeface weight"
                      onChange={(e) =>
                        onChangeRecord(
                          updateTypeToken(record, activeDirId, 'display', {
                            weight: Number(e.target.value),
                          })
                        )
                      }
                      className="w-14 accent-nous-text cursor-pointer"
                    />
                  </label>

                  {displayEntry?.variableAxes.italicSupported && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeRecord(
                          updateTypeToken(record, activeDirId, 'display', {
                            italic: !displayType.italic,
                          })
                        )
                      }
                      className={`h-8 px-2 rounded-lg border font-serif italic text-[11px] cursor-pointer ${
                        displayType.italic
                          ? 'border-nous-text text-nous-text'
                          : 'border-nous-border/70 text-nous-subtle hover:text-nous-text'
                      }`}
                      title="Toggle italic"
                    >
                      I
                    </button>
                  )}

                  {isDisplayModified && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeRecord(
                          resetSingleTokenToOriginal(record, activeDirId, 'type', 'display')
                        )
                      }
                      aria-label="Reset typography"
                      title="Reset to original proposal"
                      className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-nous-border/70 text-nous-subtle hover:text-nous-text cursor-pointer"
                    >
                      <RotateCcw size={11} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onChangeRecord(toggleTypeTokenLock(record, activeDirId, 'display'))}
                    aria-pressed={displayType.locked}
                    aria-label={displayType.locked ? 'Unlock typography' : 'Lock typography'}
                    title={displayType.locked ? 'Locked against regeneration' : 'Lock typography'}
                    className={`h-8 w-8 inline-flex items-center justify-center rounded-lg border cursor-pointer ${
                      displayType.locked
                        ? 'border-nous-text bg-nous-text text-nous-base'
                        : 'border-nous-border/70 text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {displayType.locked ? <Lock size={11} /> : <Unlock size={11} />}
                  </button>
                </div>
              )}

              {displayValidation.warnings.length > 0 && (
                <p className="text-[10px] font-mono text-amber-800 dark:text-amber-300">
                  {displayValidation.warnings[0]}
                </p>
              )}
            </div>

            {/* PROVENANCE LEDGER — matching Pocket Stands dl rows */}
            <dl className="pt-2 border-t border-nous-border/60 divide-y divide-nous-border/50">
              {curatorHandle && (
                <div className="py-1 flex items-baseline justify-between gap-3">
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle shrink-0">
                    Curator
                  </dt>
                  <dd className="font-mono text-[10px] text-nous-text text-right truncate">
                    @{curatorHandle.replace(/^@/, '')}
                  </dd>
                </div>
              )}
              <div className="py-1 flex items-baseline justify-between gap-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle shrink-0">
                  Direction
                </dt>
                <dd className="font-mono text-[10px] text-nous-text text-right truncate">
                  {activeDir.label}
                </dd>
              </div>
              {registerLabel && (
                <div className="py-1 flex items-baseline justify-between gap-3">
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle shrink-0">
                    Register
                  </dt>
                  <dd className="font-mono text-[10px] text-nous-text text-right truncate">
                    {registerLabel}
                  </dd>
                </div>
              )}
              <div className="py-1 flex items-baseline justify-between gap-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle shrink-0">
                  Sequence
                </dt>
                <dd className="font-mono text-[10px] text-nous-text text-right truncate tabular-nums">
                  {plateTopics.length} Plates
                </dd>
              </div>
              {primarySubject && (
                <div className="py-1 flex items-baseline justify-between gap-3">
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle shrink-0">
                    Subject
                  </dt>
                  <dd className="font-mono text-[10px] text-nous-text text-right truncate">
                    {primarySubject.alias}
                  </dd>
                </div>
              )}
              {primaryPerception && (
                <div className="py-1 flex items-baseline justify-between gap-3">
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle shrink-0">
                    Perception
                  </dt>
                  <dd className="font-mono text-[10px] text-nous-text text-right truncate">
                    {primaryPerception.alias}
                  </dd>
                </div>
              )}
              {primaryMetaphor && (
                <div className="py-1 flex items-baseline justify-between gap-3">
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle shrink-0">
                    Metaphor
                  </dt>
                  <dd className="font-mono text-[10px] text-nous-text text-right truncate">
                    {primaryMetaphor.alias}
                  </dd>
                </div>
              )}
              {accessionCode && (
                <div className="py-1 flex items-baseline justify-between gap-3">
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle shrink-0">
                    Accession
                  </dt>
                  <dd className="font-mono text-[10px] text-nous-text text-right truncate tabular-nums">
                    {accessionCode}
                  </dd>
                </div>
              )}
              <div className="py-1 flex items-baseline justify-between gap-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle shrink-0">
                  Ontology
                </dt>
                <dd className="font-mono text-[10px] text-nous-text text-right truncate tabular-nums">
                  v{record.ontologyVersion} · {EPISTEMIC_LABELS[activeDir.epistemicBasis].short}
                </dd>
              </div>
            </dl>

            {/* TINY CITATIONS backing proposed colors and typography */}
            <div className="pt-2.5 border-t border-nous-border/60 space-y-1.5">
              <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                Color &amp; Type Citations
              </span>
              <ul className="space-y-1 text-[10px] text-nous-subtle leading-snug">
                {(() => {
                  const colorIds = new Set(activeDir.colors.accent.sourceIds.slice(0, 2));
                  const typeIds = new Set(displayType.sourceIds.slice(0, 2));
                  const items: Array<{ scope: 'Color' | 'Type'; id: string }> = [];
                  const seen = new Set<string>();
                  colorIds.forEach((id) => {
                    if (!seen.has(id)) {
                      seen.add(id);
                      items.push({ scope: 'Color', id });
                    }
                  });
                  typeIds.forEach((id) => {
                    if (!seen.has(id)) {
                      seen.add(id);
                      items.push({ scope: 'Type', id });
                    }
                  });
                  return items
                    .map((item) => ({ ...item, src: getOntologySource(item.id) }))
                    .filter((item): item is { scope: 'Color' | 'Type'; id: string; src: NonNullable<typeof item.src> } => Boolean(item.src))
                    .map(({ scope, src }) => (
                      <li key={`${scope}-${src.id}`}>
                        <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-nous-text">
                          {scope}
                        </span>{' '}
                        · <span className="text-nous-text">{src.authors}</span> ({src.year}),{' '}
                        <em>{src.title}</em>{' '}
                        <span className="font-mono text-[8.5px] uppercase tracking-[0.06em]">
                          [{EPISTEMIC_LABELS[src.epistemicBasis].short}]
                        </span>
                      </li>
                    ));
                })()}
              </ul>
              {activeDir.alternativeInterpretations[0] && (
                <p className="pt-1 text-[10px] italic text-nous-subtle leading-snug">
                  Caveat: {activeDir.alternativeInterpretations[0]}
                </p>
              )}
            </div>

            {/* QUIET ACTION ROW */}
            <div className="pt-2.5 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {!isReadingMode && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const applied: EditorialCalibrationRecord = {
                          ...record,
                          appliedToIssue: true,
                          appliedAt: new Date().toISOString(),
                        };
                        if (onApplyToIssue) {
                          onApplyToIssue(applied);
                        } else {
                          onChangeRecord(applied, 'Applied calibration to issue');
                        }
                        flashNotice('Applied to this issue');
                      }}
                      className="h-7 px-2.5 inline-flex items-center gap-1 rounded-full bg-nous-text text-nous-base font-mono text-[9.5px] uppercase tracking-[0.1em] cursor-pointer"
                    >
                      <Check size={10} aria-hidden="true" />
                      <span>{record.appliedToIssue ? 'Re-Apply' : 'Apply to issue'}</span>
                    </button>

                    {record.appliedToIssue && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onResetIssueTokens) {
                            onResetIssueTokens();
                          } else {
                            onChangeRecord({ ...record, appliedToIssue: false }, 'Reset issue tokens');
                          }
                          flashNotice('Reset issue tokens');
                        }}
                        className="h-7 px-2 font-mono text-[9.5px] uppercase tracking-[0.08em] text-nous-subtle hover:text-nous-text underline cursor-pointer"
                      >
                        Reset
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleRegenerateUnlocked}
                      title="Refresh unlocked colors & type while keeping locked choices"
                      className="h-7 px-2.5 inline-flex items-center gap-1 rounded-full border border-nous-border/80 text-nous-text hover:border-nous-text/50 font-mono text-[9.5px] uppercase tracking-[0.08em] cursor-pointer"
                    >
                      <RefreshCw size={10} aria-hidden="true" />
                      <span>Refresh</span>
                    </button>

                    {onChangeShareBrandingMode && (
                      <button
                        type="button"
                        aria-pressed={shareBrandingMode === 'calibration'}
                        onClick={() => {
                          const nextMode = shareBrandingMode === 'calibration' ? 'cover' : 'calibration';
                          onChangeShareBrandingMode(nextMode);
                          flashNotice(
                            nextMode === 'calibration'
                              ? 'Share OG card set to Calibration first'
                              : 'Share OG card set to Edition Cover first'
                          );
                        }}
                        title="Choose whether this calibration card or the edition cover leads first in OpenGraph link previews"
                        className={`h-7 px-2.5 inline-flex items-center gap-1 rounded-full border font-mono text-[9.5px] uppercase tracking-[0.08em] cursor-pointer ${
                          shareBrandingMode === 'calibration'
                            ? 'border-nous-text bg-nous-text/10 text-nous-text'
                            : 'border-nous-border/80 text-nous-subtle hover:text-nous-text hover:border-nous-text/50'
                        }`}
                      >
                        <span>
                          {shareBrandingMode === 'calibration' ? 'OG: Calibration' : 'Use as OG Card'}
                        </span>
                      </button>
                    )}
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[9.5px] font-mono uppercase tracking-[0.08em] text-nous-subtle">
                <button
                  type="button"
                  onClick={() => handleCopyBrief('md')}
                  className="inline-flex items-center gap-1 hover:text-nous-text cursor-pointer"
                >
                  {copiedFormat === 'md' ? <Check size={10} /> : <Copy size={10} />}
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex items-center gap-1 hover:text-nous-text cursor-pointer"
                >
                  <Download size={10} />
                  <span>JSON</span>
                </button>
                {!isReadingMode && (
                  <button
                    type="button"
                    aria-expanded={showFineTune}
                    onClick={() => setShowFineTune((v) => !v)}
                    className="inline-flex items-center gap-1 hover:text-nous-text cursor-pointer"
                  >
                    <SlidersHorizontal size={10} />
                    <span>{showFineTune ? 'Hide tools' : 'Fine-tune'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* OPTIONAL FINE-TUNE / COMPARE / PLATE OVERRIDES / REVISIONS */}
            {showFineTune && !isReadingMode && (
              <div className="pt-3 border-t border-nous-border/60 space-y-3.5 text-[11px]">
                {/* Dials */}
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <div className="flex justify-between font-mono text-[9px] text-nous-subtle tabular-nums">
                      <span>Contrast</span>
                      <span>{activeDir.dials.contrastShift >= 0 ? `+${activeDir.dials.contrastShift}` : activeDir.dials.contrastShift}</span>
                    </div>
                    <input
                      type="range"
                      min={-25}
                      max={25}
                      step={1}
                      value={activeDir.dials.contrastShift}
                      onChange={(e) =>
                        onChangeRecord(
                          adjustCalibrationDials(record, activeDirId, { contrastShift: Number(e.target.value) })
                        )
                      }
                      className="w-full accent-nous-text cursor-pointer"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between font-mono text-[9px] text-nous-subtle tabular-nums">
                      <span>Warmth</span>
                      <span>{activeDir.dials.temperatureShift >= 0 ? `+${activeDir.dials.temperatureShift}` : activeDir.dials.temperatureShift}</span>
                    </div>
                    <input
                      type="range"
                      min={-25}
                      max={25}
                      step={1}
                      value={activeDir.dials.temperatureShift}
                      onChange={(e) =>
                        onChangeRecord(
                          adjustCalibrationDials(record, activeDirId, { temperatureShift: Number(e.target.value) })
                        )
                      }
                      className="w-full accent-nous-text cursor-pointer"
                    />
                  </label>
                </div>

                {/* Plate override */}
                {plateTopics.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={selectedPlateKey}
                      onChange={(e) => setSelectedPlateKey(e.target.value)}
                      className="flex-1 min-w-[120px] h-8 px-2 text-[11px] rounded-lg border border-nous-border/70 bg-nous-surface text-nous-text"
                    >
                      {plateTopics.map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.label}{record.plateOverrides[p.key] ? ' *' : ''}
                        </option>
                      ))}
                    </select>
                    <input
                      type="color"
                      title="Override plate ground"
                      value={activePlateOverride?.groundHex || activeDir.colors.ground.hex}
                      onChange={(e) => {
                        const plate = plateTopics.find((p) => p.key === selectedPlateKey);
                        if (!plate) return;
                        onChangeRecord(
                          setPlateOverride(record, {
                            ...(activePlateOverride || {}),
                            plateKey: plate.key,
                            plateLabel: plate.label,
                            groundHex: e.target.value,
                          })
                        );
                      }}
                      className="w-8 h-8 rounded border border-nous-border bg-nous-surface cursor-pointer"
                    />
                    <input
                      type="color"
                      title="Override plate accent"
                      value={activePlateOverride?.accentHex || activeDir.colors.accent.hex}
                      onChange={(e) => {
                        const plate = plateTopics.find((p) => p.key === selectedPlateKey);
                        if (!plate) return;
                        onChangeRecord(
                          setPlateOverride(record, {
                            ...(activePlateOverride || {}),
                            plateKey: plate.key,
                            plateLabel: plate.label,
                            accentHex: e.target.value,
                          })
                        );
                      }}
                      className="w-8 h-8 rounded border border-nous-border bg-nous-surface cursor-pointer"
                    />
                    {activePlateOverride && (
                      <button
                        type="button"
                        onClick={() => onChangeRecord(clearPlateOverride(record, selectedPlateKey))}
                        className="font-mono text-[9.5px] underline text-nous-subtle hover:text-nous-text cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                )}

                {/* Compare / Revisions */}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={revisionLabel}
                    onChange={(e) => setRevisionLabel(e.target.value)}
                    placeholder="Snapshot name..."
                    className="flex-1 min-w-[120px] h-7 px-2 rounded-lg border border-nous-border/70 bg-nous-surface text-[11px] text-nous-text"
                  />
                  <button
                    type="button"
                    onClick={handleSaveSnapshot}
                    className="h-7 px-2.5 inline-flex items-center gap-1 rounded-lg border border-nous-border/70 font-mono text-[9.5px] uppercase text-nous-text cursor-pointer"
                  >
                    <Save size={10} />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCompare((v) => !v)}
                    className="h-7 px-2 inline-flex items-center gap-1 font-mono text-[9.5px] uppercase text-nous-subtle hover:text-nous-text cursor-pointer"
                  >
                    <ArrowRightLeft size={10} />
                    <span>Diff ({diffs.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowHistory((v) => !v)}
                    className="h-7 px-2 font-mono text-[9.5px] uppercase text-nous-subtle hover:text-nous-text cursor-pointer"
                  >
                    History ({record.revisions.length})
                  </button>
                </div>

                {showCompare && (
                  <div className="rounded-lg border border-nous-border/60 bg-nous-surface divide-y divide-nous-border/50 text-[10px] font-mono">
                    {diffs.length === 0 ? (
                      <div className="px-3 py-2 text-nous-subtle">Matches original engine proposal.</div>
                    ) : (
                      diffs.map((d) => (
                        <div key={`${d.scope}-${d.field}`} className="px-3 py-1.5 flex justify-between gap-2">
                          <span className="text-nous-text truncate">{d.label}</span>
                          <span className="text-nous-subtle tabular-nums shrink-0">
                            {d.originalValue} → <strong className="text-nous-text">{d.currentValue}</strong>
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {showHistory && (
                  <div className="rounded-lg border border-nous-border/60 bg-nous-surface divide-y divide-nous-border/50 text-[10px]">
                    {record.revisions.map((rev) => (
                      <div key={rev.id} className="px-3 py-1.5 flex items-center justify-between gap-2">
                        <span className="text-nous-text truncate">{rev.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            onChangeRecord(restoreRevision(record, rev.id), `Restored ${rev.label}`);
                            flashNotice('Restored snapshot');
                          }}
                          className="font-mono text-[9px] uppercase underline text-nous-subtle hover:text-nous-text cursor-pointer shrink-0"
                        >
                          Restore
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {(onPromoteToTailor || onSendToLoom) && (
                  <div className="pt-2 border-t border-nous-border/50 flex flex-wrap items-center justify-between gap-2 text-[9.5px] font-mono">
                    <span className="text-nous-subtle">Scoped to issue until promoted</span>
                    <div className="flex items-center gap-3">
                      {onPromoteToTailor && (
                        <button
                          type="button"
                          onClick={() => {
                            onPromoteToTailor({
                              ...record,
                              lastPromotedTarget: 'tailor',
                              lastPromotedAt: new Date().toISOString(),
                            });
                            flashNotice('Promoted to Tailor');
                          }}
                          className="uppercase underline text-nous-text cursor-pointer"
                        >
                          Promote to Tailor
                        </button>
                      )}
                      {onSendToLoom && (
                        <button
                          type="button"
                          onClick={onSendToLoom}
                          className="uppercase underline text-nous-text cursor-pointer"
                        >
                          Send to Loom
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* OPTIONAL COLLAPSIBLE CELESTIAL LENS */}
      {celestialLensNode && (
        <div className="rounded-2xl border border-nous-border/75 bg-nous-base/60 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowCelestialLens((v) => !v)}
            aria-expanded={showCelestialLens}
            className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles size={12} className="text-nous-subtle shrink-0" aria-hidden="true" />
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-text truncate">
                {celestialLensLabel} · Optional
              </span>
            </div>
            {showCelestialLens ? (
              <ChevronUp size={14} className="text-nous-subtle shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown size={14} className="text-nous-subtle shrink-0" aria-hidden="true" />
            )}
          </button>
          {showCelestialLens && (
            <div className="px-3 pb-4 border-t border-nous-border/60">
              {celestialLensNode}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

import React, { useEffect, useState } from 'react';
import {
  CelestialCalibrationPlate as CelestialPlateType,
  CelestialProfile,
} from '../types';
import {
  Moon,
  Sun,
  Compass,
  Eye,
  EyeOff,
  Sparkles,
  RefreshCw,
  Palette,
  Layers,
  ShieldCheck,
  ShieldOff,
  AlertCircle,
} from 'lucide-react';
import {
  createUnauthorizedCelestialPlate,
  isAuthorizedCelestialPlate,
  synthesizeCelestialPlate,
} from '../utils/celestialProvider';

interface CelestialCalibrationPlateProps {
  plate: CelestialPlateType;
  onToggleInclude?: (included: boolean) => void;
  onUpdatePlate?: (updated: CelestialPlateType) => void;
  zineTitle?: string;
  zineArchetype?: string;
  defaultExpanded?: boolean;
  savedProfileCelestial?: CelestialProfile | null;
}

function formatOffsetMinutesToString(minutes?: number | null): string {
  if (minutes === undefined || minutes === null || !Number.isFinite(minutes)) return '';
  if (minutes === 0) return '+00:00';
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(Math.round(minutes));
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

export const CelestialCalibrationPlate: React.FC<CelestialCalibrationPlateProps> = ({
  plate,
  onToggleInclude,
  onUpdatePlate,
  zineTitle,
  zineArchetype,
  defaultExpanded = false,
  savedProfileCelestial = null,
}) => {
  const authorized = isAuthorizedCelestialPlate(plate);

  const [birthDateInput, setBirthDateInput] = useState(
    plate.inputSnapshot?.birthDate || ''
  );
  const [birthTimeInput, setBirthTimeInput] = useState(
    plate.inputSnapshot?.birthTime || ''
  );
  const [utcOffsetInput, setUtcOffsetInput] = useState(
    formatOffsetMinutesToString(plate.inputSnapshot?.utcOffsetMinutes)
  );
  const [latitudeInput, setLatitudeInput] = useState(
    typeof plate.inputSnapshot?.latitude === 'number'
      ? String(plate.inputSnapshot.latitude)
      : ''
  );
  const [longitudeInput, setLongitudeInput] = useState(
    typeof plate.inputSnapshot?.longitude === 'number'
      ? String(plate.inputSnapshot.longitude)
      : ''
  );
  const [birthLocationInput, setBirthLocationInput] = useState(
    plate.inputSnapshot?.birthLocation || ''
  );
  const [consentChecked, setConsentChecked] = useState(authorized);
  const [includeInPubDraft, setIncludeInPubDraft] = useState(
    Boolean(plate.includedInPublication === true && authorized)
  );
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [showCalibrator, setShowCalibrator] = useState<boolean>(
    Boolean(defaultExpanded && !authorized)
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (defaultExpanded && !authorized) {
      setShowCalibrator(true);
    }
  }, [defaultExpanded, authorized]);

  useEffect(() => {
    setBirthDateInput(plate.inputSnapshot?.birthDate || '');
    setBirthTimeInput(plate.inputSnapshot?.birthTime || '');
    setUtcOffsetInput(formatOffsetMinutesToString(plate.inputSnapshot?.utcOffsetMinutes));
    setLatitudeInput(
      typeof plate.inputSnapshot?.latitude === 'number'
        ? String(plate.inputSnapshot.latitude)
        : ''
    );
    setLongitudeInput(
      typeof plate.inputSnapshot?.longitude === 'number'
        ? String(plate.inputSnapshot.longitude)
        : ''
    );
    setBirthLocationInput(plate.inputSnapshot?.birthLocation || '');
    setConsentChecked(isAuthorizedCelestialPlate(plate));
    setIncludeInPubDraft(
      Boolean(plate.includedInPublication === true && isAuthorizedCelestialPlate(plate))
    );
  }, [plate]);

  const handlePrefillFromTailor = () => {
    if (!savedProfileCelestial) return;
    setBirthDateInput(savedProfileCelestial.birthDate || '');
    setBirthTimeInput(savedProfileCelestial.birthTime || '');
    setUtcOffsetInput(formatOffsetMinutesToString(savedProfileCelestial.utcOffsetMinutes));
    setLatitudeInput(
      typeof savedProfileCelestial.latitude === 'number'
        ? String(savedProfileCelestial.latitude)
        : ''
    );
    setLongitudeInput(
      typeof savedProfileCelestial.longitude === 'number'
        ? String(savedProfileCelestial.longitude)
        : ''
    );
    setBirthLocationInput(savedProfileCelestial.birthLocation || '');
    setValidationError(null);
  };

  const handleRevokeAuthorization = () => {
    const cleared = createUnauthorizedCelestialPlate(zineTitle, plate.activeScryTags);
    setBirthDateInput('');
    setBirthTimeInput('');
    setUtcOffsetInput('');
    setLatitudeInput('');
    setLongitudeInput('');
    setBirthLocationInput('');
    setConsentChecked(false);
    setIncludeInPubDraft(false);
    setValidationError(null);
    if (onUpdatePlate) {
      onUpdatePlate(cleared);
    }
  };

  const handleAuthorizeAndCalibrate = async () => {
    setValidationError(null);
    if (!consentChecked) {
      setValidationError(
        'Check the authorization box to confirm opt-in Celestial calculation for this issue.'
      );
      return;
    }
    if (!birthDateInput.trim()) {
      setValidationError(
        'A verified birth date (YYYY-MM-DD) is required. Missing dates are never inferred.'
      );
      return;
    }

    const latTrim = latitudeInput.trim();
    const lonTrim = longitudeInput.trim();
    if ((latTrim && !lonTrim) || (!latTrim && lonTrim)) {
      setValidationError(
        'Provide both numeric Latitude and Longitude together, or leave both blank.'
      );
      return;
    }

    const parsedLat = latTrim ? Number(latTrim) : null;
    const parsedLon = lonTrim ? Number(lonTrim) : null;
    if (
      (latTrim && (!Number.isFinite(parsedLat) || parsedLat! < -90 || parsedLat! > 90)) ||
      (lonTrim && (!Number.isFinite(parsedLon) || parsedLon! < -180 || parsedLon! > 180))
    ) {
      setValidationError(
        'Latitude must be between -90 and 90, and Longitude between -180 and 180.'
      );
      return;
    }

    const payloadInput = {
      isUserAuthorized: true,
      includedInPublication: Boolean(includeInPubDraft),
      birthDate: birthDateInput.trim(),
      birthTime: birthTimeInput.trim() || null,
      utcOffset: utcOffsetInput.trim() || null,
      birthLocation: birthLocationInput.trim() || null,
      latitude: parsedLat,
      longitude: parsedLon,
      zineTitle: zineTitle || undefined,
      zineTheme: zineArchetype || undefined,
      activeScryTags: plate.activeScryTags || [],
    };

    setIsCalibrating(true);
    try {
      const resp = await fetch('/api/celestial/calibrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: payloadInput }),
      });
      if (resp.ok) {
        const nextPlate: CelestialPlateType = await resp.json();
        if (onUpdatePlate) {
          onUpdatePlate(nextPlate);
        }
        setShowCalibrator(false);
        return;
      }
      const errBody = await resp.json().catch(() => ({}));
      if (resp.status === 400) {
        setValidationError(
          errBody.error ||
            'Inputs could not be astronomically verified. Check date (YYYY-MM-DD), time (HH:MM), and UTC offset (±HH:MM).'
        );
        return;
      }
      const localPlate = synthesizeCelestialPlate(payloadInput, null);
      if (onUpdatePlate) {
        onUpdatePlate(localPlate);
      }
      setShowCalibrator(false);
    } catch (err: any) {
      try {
        const localPlate = synthesizeCelestialPlate(payloadInput, null);
        if (onUpdatePlate) {
          onUpdatePlate(localPlate);
        }
        setShowCalibrator(false);
      } catch (localErr: any) {
        setValidationError(
          localErr?.message ||
            err?.message ||
            'Celestial inputs could not be verified.'
        );
      }
    } finally {
      setIsCalibrating(false);
    }
  };

  const swatches =
    plate.chromaticCalibration && plate.chromaticCalibration.length > 0
      ? plate.chromaticCalibration
      : [];

  const canPublishPlate = Boolean(authorized && plate.sunSign && plate.sunSign.trim());

  return (
    <section
      aria-label="Celestial Calibration Section"
      className="py-16 md:py-20 border-t border-nous-border/70 space-y-8"
    >
      {/* Canonical Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#0D7A53] tabular-nums font-semibold">
              PLATE 07 // CELESTIAL CALIBRATION
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#0D7A53]" />
            <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
              {authorized
                ? 'AUTHORIZED FOR THIS ISSUE · ASTRONOMICAL EPHEMERIS + SYMBOLIC LAYER'
                : 'STRICTLY OPT-IN · DISABLED BY DEFAULT'}
            </span>
          </div>

          <h3 className="font-serif italic text-3xl md:text-5xl text-nous-text tracking-tight leading-none">
            Planetary Resonance &amp; Chromatic Calibration
          </h3>

          <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.22em] text-nous-subtle pt-1">
            Part I Verified Astronomical Ephemeris · Part II Symbolic Editorial Correspondence
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setValidationError(null);
              setShowCalibrator((prev) => !prev);
            }}
            className="px-3.5 py-2 rounded-xl font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-1.5 border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text transition-colors"
          >
            <RefreshCw size={12} className={isCalibrating ? 'animate-spin' : ''} />
            <span>
              {authorized
                ? showCalibrator
                  ? 'Close Inputs'
                  : 'Edit / Recalibrate Inputs'
                : showCalibrator
                ? 'Hide Opt-In Form'
                : 'Configure & Authorize Celestial'}
            </span>
          </button>

          {authorized && (
            <button
              type="button"
              onClick={handleRevokeAuthorization}
              className="px-3.5 py-2 rounded-xl font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-1.5 border border-nous-border bg-nous-surface text-nous-subtle hover:text-red-700 hover:border-red-400 transition-colors"
            >
              <ShieldOff size={12} />
              <span>Revoke Authorization</span>
            </button>
          )}

          {authorized && onToggleInclude && (
            <button
              type="button"
              disabled={!canPublishPlate}
              onClick={() => onToggleInclude(!plate.includedInPublication)}
              className={`px-3.5 py-2 rounded-xl font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-1.5 transition-all border ${
                plate.includedInPublication
                  ? 'bg-[#E6F7F0] text-[#0D7A53] border-[#109E6C]/40 hover:bg-[#D1F2E4]'
                  : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text disabled:opacity-50'
              }`}
            >
              {plate.includedInPublication ? (
                <>
                  <Eye size={12} className="text-[#0D7A53]" />
                  <span>INCLUDED IN PUBLICATION</span>
                </>
              ) : (
                <>
                  <EyeOff size={12} />
                  <span>HIDDEN FROM PUBLICATION</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Unauthorized Empty / Discoverable Canonical State */}
      {!authorized && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white/70 dark:bg-white/[0.02] border border-nous-border space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldOff size={15} className="text-nous-subtle" />
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-text font-semibold">
                NO CELESTIAL CONTENT AUTHORIZED FOR THIS PUBLICATION
              </span>
            </div>
            <span className="px-2.5 py-1 rounded-md border border-nous-border font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
              EXCLUDED FROM PUBLIC EDITION &amp; EXPORTS
            </span>
          </div>

          <p className="font-serif text-sm sm:text-base text-nous-subtle leading-relaxed max-w-3xl">
            Celestial calibration is strictly opt-in per issue. Birth dates, birth times, UTC offsets,
            and geographic coordinates are never pre-filled, guessed, or carried into new generations
            without explicit authorization. When authorized, physical astronomical ephemeris calculations
            are kept distinct from symbolic editorial interpretation, and publication visibility remains
            off until you explicitly include the plate.
          </p>

          {!showCalibrator && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowCalibrator(true)}
                className="px-4 py-2.5 rounded-xl bg-[#141413] text-white font-mono text-[10px] uppercase tracking-widest hover:bg-black transition-colors"
              >
                Open Celestial Authorization Form
              </button>
            </div>
          )}
        </div>
      )}

      {/* Opt-In Authorization & Ephemeris Input Form */}
      {showCalibrator && (
        <div className="p-6 rounded-3xl bg-[#F4F0E8] dark:bg-white/5 border border-nous-border space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-text font-bold">
                VERIFIED EPHEMERIS INPUTS &amp; EXPLICIT AUTHORIZATION
              </h4>
              <p className="font-sans text-xs text-nous-subtle mt-0.5">
                Only measurements verifiable from your provided inputs will be calculated. Ascendant / Rising
                requires birth time, UTC offset, and numeric latitude/longitude.
              </p>
            </div>
            {savedProfileCelestial && (
              <button
                type="button"
                onClick={handlePrefillFromTailor}
                className="px-3 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 font-mono text-[9px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] transition-colors"
              >
                Copy Saved Tailor Inputs
              </button>
            )}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label
                htmlFor="celestial-birth-date"
                className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle"
              >
                BIRTH DATE (REQUIRED · YYYY-MM-DD)
              </label>
              <input
                id="celestial-birth-date"
                type="date"
                value={birthDateInput}
                onChange={(e) => setBirthDateInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border font-mono text-xs text-nous-text"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="celestial-birth-time"
                className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle"
              >
                BIRTH TIME (OPTIONAL · HH:MM)
              </label>
              <input
                id="celestial-birth-time"
                type="time"
                value={birthTimeInput}
                onChange={(e) => setBirthTimeInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border font-mono text-xs text-nous-text"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="celestial-utc-offset"
                className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle"
              >
                UTC OFFSET (OPTIONAL · E.G. +01:00, -05:00, UTC)
              </label>
              <input
                id="celestial-utc-offset"
                type="text"
                value={utcOffsetInput}
                onChange={(e) => setUtcOffsetInput(e.target.value)}
                placeholder="e.g. +00:00 or -05:00"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border font-mono text-xs text-nous-text"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="celestial-latitude"
                className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle"
              >
                LATITUDE (OPTIONAL · DECIMAL DEGREES)
              </label>
              <input
                id="celestial-latitude"
                type="text"
                inputMode="decimal"
                value={latitudeInput}
                onChange={(e) => setLatitudeInput(e.target.value)}
                placeholder="e.g. 51.4769"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border font-mono text-xs text-nous-text"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="celestial-longitude"
                className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle"
              >
                LONGITUDE (OPTIONAL · DECIMAL DEGREES)
              </label>
              <input
                id="celestial-longitude"
                type="text"
                inputMode="decimal"
                value={longitudeInput}
                onChange={(e) => setLongitudeInput(e.target.value)}
                placeholder="e.g. -0.0005"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border font-mono text-xs text-nous-text"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="celestial-place-label"
                className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle"
              >
                PLACE LABEL (OPTIONAL NOTE ONLY)
              </label>
              <input
                id="celestial-place-label"
                type="text"
                value={birthLocationInput}
                onChange={(e) => setBirthLocationInput(e.target.value)}
                placeholder="Optional label (kept private)"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border font-mono text-xs text-nous-text"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-nous-border/60">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 accent-[#109E6C]"
              />
              <span className="font-sans text-xs text-nous-text">
                I authorize computing Celestial ephemeris &amp; symbolic correspondence for this issue
                from the inputs entered above.
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeInPubDraft}
                onChange={(e) => setIncludeInPubDraft(e.target.checked)}
                className="mt-0.5 accent-[#109E6C]"
              />
              <span className="font-sans text-xs text-nous-subtle">
                Include the resulting Celestial summary in published &amp; exported editions (off by default;
                raw birth date, time, and coordinates are always redacted when publishing).
              </span>
            </label>
          </div>

          {validationError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-800 flex items-start gap-2 text-xs text-red-800 dark:text-red-200"
            >
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <span>{validationError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleAuthorizeAndCalibrate}
              disabled={isCalibrating}
              className="px-5 py-2.5 rounded-xl bg-[#141413] text-white font-mono text-[10px] uppercase tracking-widest hover:bg-black transition-colors disabled:opacity-50"
            >
              {isCalibrating ? 'Verifying Ephemeris...' : 'Authorize & Compute Ephemeris'}
            </button>
          </div>
        </div>
      )}

      {/* Authorized Plate View: Strictly Separated Astronomical vs Symbolic Sections */}
      {authorized && (
        <div className="p-8 sm:p-10 rounded-3xl bg-white/70 dark:bg-white/[0.02] border border-nous-border space-y-8 shadow-sm">
          {/* PART I: ASTRONOMICAL EPHEMERIS (PHYSICAL MEASUREMENTS) */}
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-nous-border">
              <div className="flex items-center gap-2">
                <Layers size={14} className="text-[#0D7A53]" />
                <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-nous-text font-bold">
                  PART I // ASTRONOMICAL CALCULATIONS (PHYSICAL EPHEMERIS)
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider text-[#0D7A53]">
                <ShieldCheck size={12} />
                <span>
                  {plate.astronomical
                    ? plate.astronomical.exactInstantVerified
                      ? 'EXACT UTC INSTANT VERIFIED'
                      : 'DATE-WINDOW BOUNDED (PARTIAL INPUTS)'
                    : 'SAVED LEGACY AUTHORIZED RECORD'}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-[#F4F0E8]/70 dark:bg-white/[0.03] border border-nous-border space-y-1">
                <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle">
                  <Sun size={11} className="text-amber-600" />
                  <span>APPARENT SOLAR POSITION</span>
                </span>
                <p className="font-serif italic text-2xl text-nous-text">
                  {plate.sunSign ||
                    (plate.astronomical?.sunCuspCandidates
                      ? `${plate.astronomical.sunCuspCandidates.join(' / ')} Cusp`
                      : 'Unresolved Cusp')}
                </p>
                {plate.astronomical && (
                  <p className="font-mono text-[10px] text-nous-subtle">
                    {plate.astronomical.exactInstantVerified
                      ? `${plate.astronomical.solarLongitudeDeg.toFixed(2)}° ecliptic longitude`
                      : plate.astronomical.solarLongitudeRangeDeg
                      ? `${plate.astronomical.solarLongitudeRangeDeg[0].toFixed(2)}°–${plate.astronomical.solarLongitudeRangeDeg[1].toFixed(2)}° window`
                      : `${plate.astronomical.solarLongitudeDeg.toFixed(2)}° reference`}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-[#F4F0E8]/70 dark:bg-white/[0.03] border border-nous-border space-y-1">
                <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle">
                  <Moon size={11} className="text-indigo-500" />
                  <span>LUNAR ECLIPTIC POSITION</span>
                </span>
                <p className="font-serif italic text-2xl text-nous-text">
                  {plate.moonSign || 'Omitted (Unverified Time Window)'}
                </p>
                <p className="font-mono text-[10px] text-nous-subtle">
                  {plate.astronomical
                    ? plate.astronomical.lunarLongitudeDeg !== null
                      ? `${plate.astronomical.lunarLongitudeDeg.toFixed(2)}° · ${plate.astronomical.lunarPhaseLabel || ''}`
                      : plate.astronomical.moonCuspCandidates
                      ? `Crosses ${plate.astronomical.moonCuspCandidates.join('/')} without birth time & UTC offset`
                      : 'Sign bounded across date; exact degree requires birth time & UTC offset'
                    : plate.moonSign
                    ? 'Saved legacy lunar sign'
                    : 'Not recorded'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#F4F0E8]/70 dark:bg-white/[0.03] border border-nous-border space-y-1">
                <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle">
                  <Compass size={11} className="text-[#0D7A53]" />
                  <span>EASTERN HORIZON ASCENDANT</span>
                </span>
                <p className="font-serif italic text-2xl text-nous-text">
                  {plate.risingSign || 'Omitted (Requires Time, UTC & Coords)'}
                </p>
                <p className="font-mono text-[10px] text-nous-subtle">
                  {plate.astronomical
                    ? plate.astronomical.ascendantLongitudeDeg !== null
                      ? `${plate.astronomical.ascendantLongitudeDeg.toFixed(2)}° · LST ${plate.astronomical.localSiderealTimeDeg?.toFixed(2)}°`
                      : 'Not computed unless birth time, UTC offset, and numeric lat/lon are verified'
                    : plate.risingSign
                    ? 'Saved legacy rising sign'
                    : 'Not recorded'}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#F4F0E8]/60 dark:bg-white/[0.02] border border-nous-border space-y-2">
              <p className="font-mono text-xs text-nous-text leading-relaxed">
                {plate.astronomical?.astronomicalSummary ||
                  plate.calculatedDataSummary ||
                  `Authorized celestial record (${plate.sunSign || 'Unresolved'} Sun).`}
              </p>
              {plate.astronomical && plate.astronomical.omittedMeasurements.length > 0 && (
                <ul className="space-y-1 pt-1 border-t border-nous-border/50 font-mono text-[10px] text-nous-subtle">
                  {plate.astronomical.omittedMeasurements.map((note, idx) => (
                    <li key={idx}>• {note}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* PART II: SYMBOLIC & ASTROLOGICAL INTERPRETATION (NON-ASTRONOMICAL) */}
          <div className="space-y-5 pt-4 border-t border-nous-border">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-[#7E22CE]" />
                <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-nous-text font-bold">
                  PART II // SYMBOLIC &amp; EDITORIAL INTERPRETATION (NON-ASTRONOMICAL)
                </span>
              </div>
              <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                {plate.dominantElement
                  ? `SYMBOLIC ELEMENT: ${plate.dominantElement.toUpperCase()}`
                  : 'SYMBOLIC CORRESPONDENCE'}
              </span>
            </div>

            <p className="font-mono text-[10px] text-nous-subtle">
              {plate.symbolic?.symbolicDisclaimer ||
                'Symbolic & astrological correspondences below are interpretive editorial metaphors, strictly separate from the astronomical ephemeris measurements in Part I.'}
            </p>

            <div className="grid md:grid-cols-2 gap-5">
              <div className="p-5 rounded-2xl bg-[#F4F0E8]/70 dark:bg-white/[0.03] border border-nous-border space-y-2">
                <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle font-bold">
                  CANONICAL SYMBOLISM
                </span>
                <p className="font-serif italic text-sm text-nous-text leading-relaxed">
                  {plate.symbolic?.canonicalSymbolism ||
                    plate.canonicalSymbolism ||
                    plate.temperamentSummary ||
                    'Symbolic interpretation withheld until solar sign cusp is resolved.'}
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#E6F7F0] dark:bg-emerald-950/40 border border-[#109E6C]/35 space-y-2">
                <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-300 font-bold">
                  EDITORIAL THEME CROSSOVER
                </span>
                <p className="font-serif italic text-sm text-nous-text leading-relaxed">
                  {plate.symbolic?.scryThemeCrossover ||
                    plate.scryThemeCrossover ||
                    'Editorial crossover awaits a verified solar sign.'}
                </p>
              </div>
            </div>

            {swatches.length > 0 && (
              <div className="space-y-4 pt-2 border-t border-nous-border">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.24em] text-nous-text font-bold">
                    <Palette size={12} className="text-[#7E22CE]" />
                    <span>SYMBOLIC CHROMATIC PALETTE ({swatches.length} SWATCHES)</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(plate.materialAffinity || []).map((mat, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-0.5 rounded-md bg-[#F4F0E8] dark:bg-zinc-800 border border-nous-border text-[9px] font-mono uppercase tracking-wider text-nous-text"
                      >
                        {mat}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {swatches.map((sw, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-white/[0.03] border border-nous-border space-y-3"
                    >
                      <div className="flex items-center gap-3">
                        <svg
                          className="w-10 h-10 rounded-xl border border-black/15 shrink-0"
                          viewBox="0 0 40 40"
                          aria-hidden="true"
                        >
                          <rect width="40" height="40" fill={sw.hex} />
                        </svg>
                        <div>
                          <span className="block font-serif italic text-base text-nous-text font-semibold leading-tight">
                            {sw.name}
                          </span>
                          <span className="block font-mono text-[10px] uppercase text-nous-subtle">
                            {sw.hex}
                          </span>
                        </div>
                      </div>
                      <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                        {sw.astrologicalRationale}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

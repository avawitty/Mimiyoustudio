import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { CelestialProfile } from '../types';
import { calculateCelestialProfile } from '../utils/celestialLogic';
import {
  formatCoordinatesBrief,
  formatUtcOffsetMinutes,
  resolveUtcOffsetMinutesForDate,
  searchBirthLocations,
  searchLocalBirthLocations,
  type BirthLocationSuggestion,
} from '../utils/birthLocationSearch';
import {
  buildManualCelestialProfile,
  getZodiacMeta,
  ZODIAC_SIGN_LIST,
} from '../utils/celestialReadingEngine';

export interface CosmicCoordinatesEditorProps {
  value: CelestialProfile | null | undefined;
  onChange: (nextProfile: CelestialProfile | null) => void;
  variant?: 'editorial' | 'obsidian';
  showInfluenceStrength?: boolean;
  showHideOnShareDefault?: boolean;
  compact?: boolean;
  onClear?: () => void;
}

export const CosmicCoordinatesEditor: React.FC<CosmicCoordinatesEditorProps> = ({
  value,
  onChange,
  variant = 'editorial',
  showInfluenceStrength = false,
  showHideOnShareDefault = true,
  compact = false,
  onClear,
}) => {
  const isObsidian = variant === 'obsidian';

  const initialMode: 'birth_chart' | 'manual_big_three' =
    value?.inputMode === 'manual_big_three' || (!value?.birthDate && Boolean(value?.sunSign || value?.moonSign || value?.risingSign))
      ? 'manual_big_three'
      : 'birth_chart';

  const [mode, setMode] = useState<'birth_chart' | 'manual_big_three'>(initialMode);

  // Birth Chart fields
  const [birthDate, setBirthDate] = useState(value?.birthDate || '');
  const [birthTime, setBirthTime] = useState(value?.birthTime || '');
  const [birthLocation, setBirthLocation] = useState(value?.birthLocation || '');
  const [timezone, setTimezone] = useState<string>(value?.timezone || '');
  const [latitude, setLatitude] = useState<number | null>(
    typeof value?.latitude === 'number' ? value.latitude : null
  );
  const [longitude, setLongitude] = useState<number | null>(
    typeof value?.longitude === 'number' ? value.longitude : null
  );
  const [utcOffsetMinutes, setUtcOffsetMinutes] = useState<number | null>(
    typeof value?.utcOffsetMinutes === 'number' ? value.utcOffsetMinutes : null
  );

  // Manual Big Three fields
  const [manualSun, setManualSun] = useState(value?.sunSign || '');
  const [manualMoon, setManualMoon] = useState(value?.moonSign || '');
  const [manualRising, setManualRising] = useState(value?.risingSign || '');

  // Preferences
  const [influenceStrength, setInfluenceStrength] = useState<'Off' | 'Subtle' | 'Expressive'>(
    value?.influenceStrength || 'Subtle'
  );
  const [hideOnShareByDefault, setHideOnShareByDefault] = useState<boolean>(
    Boolean(value?.hideOnShareByDefault)
  );

  // Location autocomplete state
  const [locationQuery, setLocationQuery] = useState(value?.birthLocation || '');
  const [suggestions, setSuggestions] = useState<BirthLocationSuggestion[]>([]);
  const [isSearchingLocation, setIsSearchingLocation] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showAdvancedCoords, setShowAdvancedCoords] = useState(false);
  const locationWrapperRef = useRef<HTMLDivElement | null>(null);

  // Keep synced when external value identity changes meaningfully
  const valueSignature = value
    ? `${value.inputMode || 'birth_chart'}|${value.birthDate}|${value.birthTime || ''}|${value.birthLocation || ''}|${value.sunSign}|${value.moonSign || ''}|${value.risingSign || ''}|${value.hideOnShareByDefault ? '1' : '0'}`
    : 'null';
  const lastEmittedRef = useRef<string>(valueSignature);

  useEffect(() => {
    if (valueSignature === lastEmittedRef.current) return;
    lastEmittedRef.current = valueSignature;
    if (!value) {
      setBirthDate('');
      setBirthTime('');
      setBirthLocation('');
      setLocationQuery('');
      setTimezone('');
      setLatitude(null);
      setLongitude(null);
      setUtcOffsetMinutes(null);
      setManualSun('');
      setManualMoon('');
      setManualRising('');
      setHideOnShareByDefault(false);
      return;
    }
    const nextMode: 'birth_chart' | 'manual_big_three' =
      value.inputMode === 'manual_big_three' || (!value.birthDate && Boolean(value.sunSign || value.moonSign || value.risingSign))
        ? 'manual_big_three'
        : 'birth_chart';
    setMode(nextMode);
    setBirthDate(value.birthDate || '');
    setBirthTime(value.birthTime || '');
    setBirthLocation(value.birthLocation || '');
    setLocationQuery(value.birthLocation || '');
    setTimezone(value.timezone || '');
    setLatitude(typeof value.latitude === 'number' ? value.latitude : null);
    setLongitude(typeof value.longitude === 'number' ? value.longitude : null);
    setUtcOffsetMinutes(typeof value.utcOffsetMinutes === 'number' ? value.utcOffsetMinutes : null);
    setManualSun(value.sunSign || '');
    setManualMoon(value.moonSign || '');
    setManualRising(value.risingSign || '');
    setInfluenceStrength(value.influenceStrength || 'Subtle');
    setHideOnShareByDefault(Boolean(value.hideOnShareByDefault));
  }, [value, valueSignature]);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    if (!showSuggestions) return;
    const handleOutside = (e: MouseEvent) => {
      if (locationWrapperRef.current && !locationWrapperRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showSuggestions]);

  // Debounced location search (instant local matches + Open-Meteo geocoding)
  useEffect(() => {
    if (!showSuggestions) return;
    const trimmed = locationQuery.trim();
    setSuggestions(searchLocalBirthLocations(trimmed, 7));

    if (trimmed.length < 2) {
      setIsSearchingLocation(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingLocation(true);
    const timer = window.setTimeout(async () => {
      try {
        const results = await searchBirthLocations(trimmed, {
          limit: 7,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setSuggestions(results);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingLocation(false);
        }
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [locationQuery, showSuggestions]);

  const emitProfile = (next: CelestialProfile | null) => {
    const sig = next
      ? `${next.inputMode || 'birth_chart'}|${next.birthDate}|${next.birthTime || ''}|${next.birthLocation || ''}|${next.sunSign}|${next.moonSign || ''}|${next.risingSign || ''}|${next.hideOnShareByDefault ? '1' : '0'}`
      : 'null';
    lastEmittedRef.current = sig;
    onChange(next);
  };

  const recomputeBirthChart = (overrides?: {
    date?: string;
    time?: string;
    loc?: string;
    tz?: string;
    lat?: number | null;
    lon?: number | null;
    offsetMins?: number | null;
    strength?: 'Off' | 'Subtle' | 'Expressive';
    hideDefault?: boolean;
  }) => {
    const nextDate = overrides?.date ?? birthDate;
    const nextTime = overrides?.time ?? birthTime;
    const nextLoc = overrides?.loc ?? birthLocation;
    const nextTz = overrides?.tz ?? timezone;
    const nextLat = overrides?.lat !== undefined ? overrides.lat : latitude;
    const nextLon = overrides?.lon !== undefined ? overrides.lon : longitude;
    const nextStrength = overrides?.strength ?? influenceStrength;
    const nextHide = overrides?.hideDefault ?? hideOnShareByDefault;

    let resolvedOffset =
      overrides?.offsetMins !== undefined ? overrides.offsetMins : utcOffsetMinutes;
    if (nextTz && nextDate.trim()) {
      const tzOffset = resolveUtcOffsetMinutesForDate(nextTz, nextDate, nextTime);
      if (tzOffset !== null) {
        resolvedOffset = tzOffset;
        setUtcOffsetMinutes(tzOffset);
      }
    }

    if (!nextDate.trim()) {
      emitProfile(null);
      return;
    }

    const computed = calculateCelestialProfile({
      birthDate: nextDate.trim(),
      birthTime: nextTime.trim() || null,
      utcOffsetMinutes: resolvedOffset,
      timezone: nextTz || null,
      birthLocation: nextLoc.trim() || null,
      latitude: nextLat,
      longitude: nextLon,
      influenceStrength: nextStrength,
      hideOnShareByDefault: nextHide,
      enabled: true,
      isUserAuthorized: true,
    });
    emitProfile(computed);
  };

  const recomputeManual = (overrides?: {
    sun?: string;
    moon?: string;
    rising?: string;
    strength?: 'Off' | 'Subtle' | 'Expressive';
    hideDefault?: boolean;
  }) => {
    const nextSun = overrides?.sun ?? manualSun;
    const nextMoon = overrides?.moon ?? manualMoon;
    const nextRising = overrides?.rising ?? manualRising;
    const nextStrength = overrides?.strength ?? influenceStrength;
    const nextHide = overrides?.hideDefault ?? hideOnShareByDefault;

    const computed = buildManualCelestialProfile({
      sunSign: nextSun || null,
      moonSign: nextMoon || null,
      risingSign: nextRising || null,
      influenceStrength: nextStrength,
      hideOnShareByDefault: nextHide,
      enabled: true,
    });
    emitProfile(computed);
  };

  const handleSelectSuggestion = (item: BirthLocationSuggestion) => {
    const resolvedOffset = resolveUtcOffsetMinutesForDate(item.timezone, birthDate, birthTime);
    setBirthLocation(item.label);
    setLocationQuery(item.label);
    setTimezone(item.timezone);
    setLatitude(item.latitude);
    setLongitude(item.longitude);
    setUtcOffsetMinutes(resolvedOffset);
    setShowSuggestions(false);

    recomputeBirthChart({
      loc: item.label,
      tz: item.timezone,
      lat: item.latitude,
      lon: item.longitude,
      offsetMins: resolvedOffset,
    });
  };

  const handleClearLocation = () => {
    setBirthLocation('');
    setLocationQuery('');
    setTimezone('');
    setLatitude(null);
    setLongitude(null);
    setUtcOffsetMinutes(null);
    recomputeBirthChart({
      loc: '',
      tz: '',
      lat: null,
      lon: null,
      offsetMins: null,
    });
  };

  const previewSun = mode === 'manual_big_three' ? manualSun : value?.sunSign || '';
  const previewMoon = mode === 'manual_big_three' ? manualMoon : value?.moonSign || '';
  const previewRising = mode === 'manual_big_three' ? manualRising : value?.risingSign || '';

  const previewCards = useMemo(
    () => [
      { label: 'Sun', role: 'Core Drive', sign: previewSun },
      { label: 'Moon', role: 'Inner Weather', sign: previewMoon },
      { label: 'Rising', role: 'Outer Frame', sign: previewRising },
    ],
    [previewSun, previewMoon, previewRising]
  );

  // Surface token helpers
  const inputClass = isObsidian
    ? 'w-full rounded-xl bg-black border border-neutral-800 px-3.5 py-2.5 text-xs font-sans text-white placeholder:text-neutral-500 focus:outline-none focus:border-emerald-500/60 transition-colors'
    : 'w-full rounded-xl bg-nous-base border border-nous-border px-3.5 py-2.5 text-xs font-sans text-nous-text placeholder:text-nous-subtle focus:outline-none focus:border-[#109E6C] transition-colors';

  const labelClass = isObsidian
    ? 'block font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-400 mb-1.5'
    : 'block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle mb-1.5';

  const segmentWrapClass = isObsidian
    ? 'inline-flex p-1 rounded-xl bg-black border border-neutral-800 gap-1'
    : 'inline-flex p-1 rounded-xl bg-nous-base border border-nous-border gap-1';

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* Mode Selector: Birth Chart vs Manual Big Three */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={segmentWrapClass} role="tablist" aria-label="Cosmic input method">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'birth_chart'}
            onClick={() => {
              setMode('birth_chart');
              if (birthDate.trim()) {
                recomputeBirthChart();
              }
            }}
            className={`px-3.5 py-1.5 rounded-lg font-sans text-xs font-medium transition-colors cursor-pointer ${
              mode === 'birth_chart'
                ? isObsidian
                  ? 'bg-neutral-900 text-emerald-400 border border-emerald-500/35'
                  : 'bg-nous-surface text-nous-text shadow-xs border border-nous-border'
                : isObsidian
                ? 'text-neutral-400 hover:text-neutral-200'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            Birth Chart
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'manual_big_three'}
            onClick={() => {
              setMode('manual_big_three');
              // Carry over any already-calculated placements into manual selectors for convenience
              const nextSun = manualSun || value?.sunSign || '';
              const nextMoon = manualMoon || value?.moonSign || '';
              const nextRising = manualRising || value?.risingSign || '';
              if (nextSun !== manualSun) setManualSun(nextSun);
              if (nextMoon !== manualMoon) setManualMoon(nextMoon);
              if (nextRising !== manualRising) setManualRising(nextRising);
              if (nextSun || nextMoon || nextRising) {
                recomputeManual({ sun: nextSun, moon: nextMoon, rising: nextRising });
              }
            }}
            className={`px-3.5 py-1.5 rounded-lg font-sans text-xs font-medium transition-colors cursor-pointer ${
              mode === 'manual_big_three'
                ? isObsidian
                  ? 'bg-neutral-900 text-emerald-400 border border-emerald-500/35'
                  : 'bg-nous-surface text-nous-text shadow-xs border border-nous-border'
                : isObsidian
                ? 'text-neutral-400 hover:text-neutral-200'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            Manual Sun · Moon · Rising
          </button>
        </div>

        {onClear && (value || birthDate || manualSun || manualMoon || manualRising) && (
          <button
            type="button"
            onClick={() => {
              setBirthDate('');
              setBirthTime('');
              setBirthLocation('');
              setLocationQuery('');
              setTimezone('');
              setLatitude(null);
              setLongitude(null);
              setUtcOffsetMinutes(null);
              setManualSun('');
              setManualMoon('');
              setManualRising('');
              emitProfile(null);
              onClear();
            }}
            className={`inline-flex items-center gap-1.5 text-xs font-sans transition-colors cursor-pointer ${
              isObsidian
                ? 'text-neutral-400 hover:text-red-400'
                : 'text-nous-subtle hover:text-red-600'
            }`}
          >
            <Trash2 size={13} />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Mode A: Birth Chart with Searchable Birth Location */}
      {mode === 'birth_chart' && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <label className={labelClass}>Birth Date</label>
              <input
                type="date"
                aria-label="Birth date"
                value={birthDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setBirthDate(val);
                  recomputeBirthChart({ date: val });
                }}
                className={`${inputClass} font-mono`}
              />
            </div>

            <div className="sm:col-span-3">
              <label className={labelClass}>Birth Time (Optional)</label>
              <input
                type="time"
                aria-label="Birth time"
                value={birthTime}
                onChange={(e) => {
                  const val = e.target.value;
                  setBirthTime(val);
                  recomputeBirthChart({ time: val });
                }}
                className={`${inputClass} font-mono`}
              />
            </div>

            {/* Searchable Birth Location Autocomplete */}
            <div className="sm:col-span-5 relative" ref={locationWrapperRef}>
              <label className={labelClass}>Birth Location (Search City)</label>
              <div className="relative">
                <Search
                  size={13}
                  className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${
                    isObsidian ? 'text-neutral-500' : 'text-nous-subtle'
                  }`}
                />
                <input
                  type="text"
                  aria-label="Search birth location"
                  value={locationQuery}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLocationQuery(val);
                    setShowSuggestions(true);
                    if (!val.trim()) {
                      handleClearLocation();
                    }
                  }}
                  placeholder="Search city (e.g. New York, Paris, Tokyo)"
                  className={`${inputClass} pl-8 pr-8`}
                />
                {isSearchingLocation ? (
                  <Loader2
                    size={13}
                    className={`animate-spin absolute right-3 top-1/2 -translate-y-1/2 ${
                      isObsidian ? 'text-emerald-400' : 'text-[#0D7A53]'
                    }`}
                  />
                ) : locationQuery ? (
                  <button
                    type="button"
                    onClick={handleClearLocation}
                    aria-label="Clear birth location"
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded transition-colors cursor-pointer ${
                      isObsidian
                        ? 'text-neutral-400 hover:text-white'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <X size={13} />
                  </button>
                ) : null}
              </div>

              {showSuggestions && suggestions.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Birth location suggestions"
                  className={`absolute z-30 left-0 right-0 mt-1.5 rounded-2xl border shadow-xl overflow-hidden max-h-60 overflow-y-auto ${
                    isObsidian
                      ? 'bg-neutral-950 border-neutral-800 text-white'
                      : 'bg-nous-surface border-nous-border text-nous-text'
                  }`}
                >
                  {suggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={birthLocation === item.label}
                      onClick={() => handleSelectSuggestion(item)}
                      className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                        isObsidian
                          ? 'hover:bg-neutral-900 border-b border-neutral-900 last:border-b-0'
                          : 'hover:bg-nous-base border-b border-nous-border/40 last:border-b-0'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <MapPin
                          size={12}
                          className={
                            isObsidian ? 'text-emerald-400 shrink-0' : 'text-[#0D7A53] shrink-0'
                          }
                        />
                        <span className="truncate font-sans font-medium">{item.label}</span>
                      </span>
                      <span
                        className={`font-mono text-[10px] shrink-0 ${
                          isObsidian ? 'text-neutral-500' : 'text-nous-subtle'
                        }`}
                      >
                        {item.timezone.split('/').pop()?.replace(/_/g, ' ')}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quiet Resolved Location & Coordinate Line */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {latitude !== null && longitude !== null ? (
              <div
                className={`flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10.5px] ${
                  isObsidian ? 'text-emerald-400/90' : 'text-[#0D7A53] dark:text-[#109E6C]'
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  <Check size={12} />
                  {birthLocation || 'Coordinates resolved'}
                </span>
                {utcOffsetMinutes !== null && <span>· {formatUtcOffsetMinutes(utcOffsetMinutes)}</span>}
                <span>· {formatCoordinatesBrief(latitude, longitude)}</span>
              </div>
            ) : (
              <p
                className={`font-sans text-xs ${
                  isObsidian ? 'text-neutral-400' : 'text-nous-subtle'
                }`}
              >
                {!birthDate
                  ? 'Enter a birth date to compute your Sun & Moon, or switch to Manual Big Three if you don’t have your birth time.'
                  : !birthTime
                  ? 'No birth time entered? Switch to Manual Sun · Moon · Rising to enter your placements directly.'
                  : 'Select a birth city from the search dropdown to automatically resolve coordinates & Rising sign.'}
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowAdvancedCoords((prev) => !prev)}
              className={`font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                isObsidian
                  ? 'text-neutral-500 hover:text-neutral-300'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              {showAdvancedCoords ? 'Hide Coordinates' : 'Manual Lat / Lon'}
            </button>
          </div>

          {showAdvancedCoords && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className={labelClass}>Latitude</label>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label="Manual latitude"
                  value={latitude === null ? '' : String(latitude)}
                  placeholder="e.g. 40.7128"
                  onChange={(e) => {
                    const num = e.target.value.trim() === '' ? null : Number(e.target.value);
                    const valid = num !== null && Number.isFinite(num) ? num : null;
                    setLatitude(valid);
                    recomputeBirthChart({ lat: valid });
                  }}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>Longitude</label>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label="Manual longitude"
                  value={longitude === null ? '' : String(longitude)}
                  placeholder="e.g. -74.0060"
                  onChange={(e) => {
                    const num = e.target.value.trim() === '' ? null : Number(e.target.value);
                    const valid = num !== null && Number.isFinite(num) ? num : null;
                    setLongitude(valid);
                    recomputeBirthChart({ lon: valid });
                  }}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>UTC Offset (Minutes)</label>
                <input
                  type="number"
                  aria-label="UTC offset minutes"
                  value={utcOffsetMinutes === null ? '' : String(utcOffsetMinutes)}
                  placeholder="e.g. -240"
                  onChange={(e) => {
                    const num = e.target.value.trim() === '' ? null : Number(e.target.value);
                    const valid = num !== null && Number.isFinite(num) ? num : null;
                    setUtcOffsetMinutes(valid);
                    setTimezone('');
                    recomputeBirthChart({ tz: '', offsetMins: valid });
                  }}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mode B: Manual Sun / Moon / Rising Selectors */}
      {mode === 'manual_big_three' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Sun Sign (Core Drive)</label>
              <select
                aria-label="Manual Sun sign"
                value={manualSun}
                onChange={(e) => {
                  const val = e.target.value;
                  setManualSun(val);
                  recomputeManual({ sun: val });
                }}
                className={inputClass}
              >
                <option value="">Not set</option>
                {ZODIAC_SIGN_LIST.map((item) => (
                  <option key={item.sign} value={item.sign}>
                    {item.glyph} {item.sign} ({item.element})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Moon Sign (Inner Weather)</label>
              <select
                aria-label="Manual Moon sign"
                value={manualMoon}
                onChange={(e) => {
                  const val = e.target.value;
                  setManualMoon(val);
                  recomputeManual({ moon: val });
                }}
                className={inputClass}
              >
                <option value="">Not set</option>
                {ZODIAC_SIGN_LIST.map((item) => (
                  <option key={item.sign} value={item.sign}>
                    {item.glyph} {item.sign} ({item.element})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Rising Sign (Outer Frame)</label>
              <select
                aria-label="Manual Rising sign"
                value={manualRising}
                onChange={(e) => {
                  const val = e.target.value;
                  setManualRising(val);
                  recomputeManual({ rising: val });
                }}
                className={inputClass}
              >
                <option value="">Not set</option>
                {ZODIAC_SIGN_LIST.map((item) => (
                  <option key={item.sign} value={item.sign}>
                    {item.glyph} {item.sign} ({item.element})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p
            className={`font-sans text-xs ${
              isObsidian ? 'text-neutral-400' : 'text-nous-subtle'
            }`}
          >
            Ideal if you don’t know your exact birth time or place. Pick any combination of Sun,
            Moon, and Rising.
          </p>
        </div>
      )}

      {/* Optional Preferences Row: Influence Strength & Hide on Share by Default */}
      {(showInfluenceStrength || showHideOnShareDefault) && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 pt-3 border-t ${
            isObsidian ? 'border-neutral-800/80' : 'border-nous-border/50'
          }`}
        >
          {showInfluenceStrength && (
            <div className="flex items-center gap-2.5">
              <span
                className={`font-mono text-[10px] uppercase tracking-[0.14em] ${
                  isObsidian ? 'text-neutral-400' : 'text-nous-subtle'
                }`}
              >
                Editorial Weight
              </span>
              <div className={segmentWrapClass}>
                {(['Off', 'Subtle', 'Expressive'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setInfluenceStrength(lvl);
                      if (mode === 'manual_big_three') {
                        recomputeManual({ strength: lvl });
                      } else {
                        recomputeBirthChart({ strength: lvl });
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[10px] uppercase transition-colors cursor-pointer ${
                      influenceStrength === lvl
                        ? 'bg-[#109E6C] text-white font-semibold'
                        : isObsidian
                        ? 'text-neutral-400 hover:text-white'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          )}

          {showHideOnShareDefault && (
            <button
              type="button"
              onClick={() => {
                const nextHide = !hideOnShareByDefault;
                setHideOnShareByDefault(nextHide);
                if (mode === 'manual_big_three') {
                  recomputeManual({ hideDefault: nextHide });
                } else {
                  recomputeBirthChart({ hideDefault: nextHide });
                }
              }}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-sans transition-colors cursor-pointer ${
                hideOnShareByDefault
                  ? isObsidian
                    ? 'border-neutral-700 bg-neutral-900 text-neutral-200'
                    : 'border-nous-text/30 bg-nous-base text-nous-text'
                  : isObsidian
                  ? 'border-neutral-800 bg-black text-neutral-400 hover:text-neutral-200'
                  : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
              }`}
            >
              {hideOnShareByDefault ? <EyeOff size={13} /> : <Eye size={13} />}
              <span>
                {hideOnShareByDefault
                  ? 'Hidden on shared zines by default'
                  : 'Visible on shared zines by default'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Compact Live Big Three Preview */}
      {(previewSun || previewMoon || previewRising) && (
        <div
          className={`grid grid-cols-3 gap-2.5 pt-3 border-t ${
            isObsidian ? 'border-neutral-800/80' : 'border-nous-border/50'
          }`}
        >
          {previewCards.map((slot) => {
            const meta = getZodiacMeta(slot.sign);
            return (
              <div
                key={slot.label}
                className={`rounded-2xl border p-3 transition-colors ${
                  isObsidian
                    ? 'bg-black/70 border-neutral-800'
                    : 'bg-nous-base/65 border-nous-border/70'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`font-mono text-[9.5px] uppercase tracking-[0.16em] ${
                      isObsidian ? 'text-neutral-400' : 'text-nous-subtle'
                    }`}
                  >
                    {slot.label}
                  </span>
                  {meta && (
                    <span
                      className={`text-sm leading-none ${
                        isObsidian ? 'text-emerald-400' : 'text-[#0D7A53] dark:text-[#109E6C]'
                      }`}
                    >
                      {meta.glyph}
                    </span>
                  )}
                </div>
                <p
                  className={`font-serif italic text-lg leading-tight mt-1 ${
                    meta
                      ? isObsidian
                        ? 'text-white'
                        : 'text-nous-text'
                      : isObsidian
                      ? 'text-neutral-600'
                      : 'text-nous-subtle/60'
                  }`}
                >
                  {meta ? meta.sign : 'Not set'}
                </p>
                <span
                  className={`block font-mono text-[9px] mt-0.5 ${
                    isObsidian ? 'text-neutral-500' : 'text-nous-subtle'
                  }`}
                >
                  {meta ? `${meta.element} · ${meta.modality}` : slot.role}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CosmicCoordinatesEditor;

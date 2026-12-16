import { AstronomicalEphemerisData, CelestialProfile } from '../types';

export const ZODIAC_SIGNS = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
] as const;

export type ZodiacSign = (typeof ZODIAC_SIGNS)[number];

export const SIGN_SYMBOLIC_ASSOCIATIONS: Record<
  ZodiacSign,
  {
    element: 'Fire' | 'Earth' | 'Air' | 'Water';
    modality: 'Cardinal' | 'Fixed' | 'Mutable';
    temperament: string;
    paletteBias: string[];
    textures: string[];
    motifs: string[];
  }
> = {
  Aries: {
    element: 'Fire',
    modality: 'Cardinal',
    temperament: 'Direct, incised, high-contrast kinetic tension',
    paletteBias: ['#141413', '#B91C1C', '#F7F4EE'],
    textures: ['Brushed steel', 'Charred paper edge', 'Raw canvas'],
    motifs: ['Threshold', 'Incision', 'First light'],
  },
  Taurus: {
    element: 'Earth',
    modality: 'Fixed',
    temperament: 'Tactile, grounded, monolithic material permanence',
    paletteBias: ['#FBF9F5', '#0D7A53', '#57534E'],
    textures: ['Honed travertine', 'Heavy cotton rag', 'Unpolished bronze'],
    motifs: ['Colonnade', 'Still life', 'Botanical relief'],
  },
  Gemini: {
    element: 'Air',
    modality: 'Mutable',
    temperament: 'Dialectic, split-frame, epistolary correspondence',
    paletteBias: ['#FFFFFF', '#18181B', '#D4D4D8'],
    textures: ['Translucent vellum', 'Silver halide diptych', 'Marginalia'],
    motifs: ['Diptych', 'Mirror twin', 'Footnote'],
  },
  Cancer: {
    element: 'Water',
    modality: 'Cardinal',
    temperament: 'Interior, archival, protective memory chamber',
    paletteBias: ['#F7EFEA', '#E2E8F0', '#334155'],
    textures: ['Mother-of-pearl', 'Faded gelatin print', 'Linen binding'],
    motifs: ['Vessel', 'Tidal recursion', 'Keepsake'],
  },
  Leo: {
    element: 'Fire',
    modality: 'Fixed',
    temperament: 'Theatrical proscenium, warm gold leaf and dramatic chiaroscuro',
    paletteBias: ['#FBF9F5', '#92400E', '#1C1917'],
    textures: ['Gilded edge', 'Warm tungsten grain', 'Silk velvet'],
    motifs: ['Proscenium', 'Solar aperture', 'Crown emblem'],
  },
  Virgo: {
    element: 'Earth',
    modality: 'Mutable',
    temperament: 'Taxonomic precision, indexical grid, quiet editorial rigor',
    paletteBias: ['#FBF9F5', '#27272A', '#A1A1AA'],
    textures: ['Archival index stock', 'Drypoint etching', 'Linen thread'],
    motifs: ['Herbarium specimen', 'Grid calibration', 'Accession label'],
  },
  Libra: {
    element: 'Air',
    modality: 'Cardinal',
    temperament: 'Classical proportion, counterpoised negative space, porcelain poise',
    paletteBias: ['#FBF9F5', '#F3E8E2', '#18181B'],
    textures: ['Porcelain glaze', 'Fluted glass', 'Satin ribbon'],
    motifs: ['Equilibrium', 'Symmetric colonnade', 'Counterweight'],
  },
  Scorpio: {
    element: 'Water',
    modality: 'Fixed',
    temperament: 'Obsidian depth, nocturnal revelation, magnetic restraint',
    paletteBias: ['#141413', '#420D14', '#FBF9F5'],
    textures: ['Obsidian glass', 'Ferrofluid sheen', 'Deep burgundy velvet'],
    motifs: ['Subterranean mirror', 'Chrysalis', 'Nocturne'],
  },
  Sagittarius: {
    element: 'Fire',
    modality: 'Mutable',
    temperament: 'Expansive horizon, cartographic inquiry, philosophical treatise',
    paletteBias: ['#FBF9F5', '#1E3A8A', '#78350F'],
    textures: ['Deckle-edge map paper', 'Cobalt ink', 'Saddle leather'],
    motifs: ['Astrolabe', 'Distant meridian', 'Trajectory'],
  },
  Capricorn: {
    element: 'Earth',
    modality: 'Cardinal',
    temperament: 'Architectural austerity, monumentality, enduring structural form',
    paletteBias: ['#F7F4EE', '#1C1917', '#57534E'],
    textures: ['Board-formed concrete', 'Granite slab', 'Lead type'],
    motifs: ['Monolith', 'Cornice shadow', 'Chronometer'],
  },
  Aquarius: {
    element: 'Air',
    modality: 'Fixed',
    temperament: 'Conceptual avant-garde, cool atmospheric refraction, systemic clarity',
    paletteBias: ['#F8FAFC', '#0F172A', '#109E6C'],
    textures: ['Frosted acrylic', 'Chrome wire', 'Cyanotype print'],
    motifs: ['Refraction prism', 'Signal diagram', 'Observatory'],
  },
  Pisces: {
    element: 'Water',
    modality: 'Mutable',
    temperament: 'Oneiric dissolve, soft optical bloom, poetic synesthesia',
    paletteBias: ['#F7EFEA', '#CBD5E1', '#1E293B'],
    textures: ['Frosted glass bloom', 'Watercolor wash', 'Silk organza'],
    motifs: ['Submerged lens', 'Spectral echo', 'Dissolve'],
  },
};

export interface VerifiedCalendarDate {
  year: number;
  month: number;
  day: number;
}

export function parseVerifiedCalendarDate(dateStr?: string | null): VerifiedCalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || '').trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1583 || year > 3000 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const utcCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

export function parseVerifiedBirthTime(timeStr?: string | null): {
  provided: boolean;
  valid: boolean;
  hour: number | null;
  minute: number | null;
  second: number;
} {
  if (timeStr === undefined || timeStr === null || timeStr.trim() === '') {
    return { provided: false, valid: true, hour: null, minute: null, second: 0 };
  }
  const match = /^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(timeStr.trim());
  if (!match) {
    return { provided: true, valid: false, hour: null, minute: null, second: 0 };
  }
  return {
    provided: true,
    valid: true,
    hour: Number(match[1]),
    minute: Number(match[2]),
    second: match[3] ? Number(match[3]) : 0,
  };
}

export function parseUtcOffsetMinutes(utcOffset?: string | number | null): {
  provided: boolean;
  valid: boolean;
  minutes: number | null;
} {
  if (utcOffset === undefined || utcOffset === null) {
    return { provided: false, valid: true, minutes: null };
  }
  if (typeof utcOffset === 'number') {
    if (!Number.isFinite(utcOffset) || utcOffset < -840 || utcOffset > 840) {
      return { provided: true, valid: false, minutes: null };
    }
    return { provided: true, valid: true, minutes: utcOffset };
  }
  const trimmed = utcOffset.trim();
  if (!trimmed) {
    return { provided: false, valid: true, minutes: null };
  }
  if (/^(Z|UTC|GMT|[+-]00:?00)$/i.test(trimmed)) {
    return { provided: true, valid: true, minutes: 0 };
  }
  const isoMatch = /^([+-])(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const sign = isoMatch[1] === '-' ? -1 : 1;
    const hh = Number(isoMatch[2]);
    const mm = Number(isoMatch[3]);
    const total = sign * (hh * 60 + mm);
    if (hh > 14 || mm >= 60 || total < -840 || total > 840) {
      return { provided: true, valid: false, minutes: null };
    }
    return { provided: true, valid: true, minutes: total };
  }
  const compactMatch = /^([+-])(\d{2})(\d{2})$/.exec(trimmed);
  if (compactMatch) {
    const sign = compactMatch[1] === '-' ? -1 : 1;
    const hh = Number(compactMatch[2]);
    const mm = Number(compactMatch[3]);
    const total = sign * (hh * 60 + mm);
    if (hh > 14 || mm >= 60 || total < -840 || total > 840) {
      return { provided: true, valid: false, minutes: null };
    }
    return { provided: true, valid: true, minutes: total };
  }
  if (/^[+-]?\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num) && num >= -840 && num <= 840) {
      return { provided: true, valid: true, minutes: num };
    }
  }
  return { provided: true, valid: false, minutes: null };
}

export function normalizeDegrees(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function longitudeToSign(longitude: number): ZodiacSign {
  const idx = Math.floor(normalizeDegrees(longitude) / 30) % 12;
  return ZODIAC_SIGNS[idx];
}

/**
 * Computes Julian Day from a verified Gregorian calendar date (YYYY-MM-DD),
 * optional HH:MM[:SS], and optional UTC offset in minutes (e.g. +60 for UTC+1, -300 for UTC-5).
 * When timeStr is omitted, returns the 12:00 UTC reference Julian Day for that date.
 * Rejects invalid calendar dates (e.g. 2026-02-31) and malformed times/offsets.
 */
export function computeJulianDay(
  dateStr: string,
  timeStr?: string | null,
  utcOffset?: string | number | null
): number | null {
  const cal = parseVerifiedCalendarDate(dateStr);
  if (!cal) return null;

  const parsedTime = parseVerifiedBirthTime(timeStr);
  if (!parsedTime.valid) return null;

  const parsedOffset = parseUtcOffsetMinutes(utcOffset);
  if (!parsedOffset.valid) return null;

  const hour = parsedTime.provided && parsedTime.hour !== null ? parsedTime.hour : 12;
  const minute = parsedTime.provided && parsedTime.minute !== null ? parsedTime.minute : 0;
  const second = parsedTime.provided ? parsedTime.second : 0;

  const offsetMinutes =
    parsedTime.provided && parsedOffset.provided && parsedOffset.minutes !== null
      ? parsedOffset.minutes
      : 0;

  const utcMs =
    Date.UTC(cal.year, cal.month - 1, cal.day, hour, minute, second) - offsetMinutes * 60_000;
  return utcMs / 86_400_000 + 2440587.5;
}

export function computeApparentSolarLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525.0;
  const L0 = normalizeDegrees(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const M = normalizeDegrees(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T);
  const Mrad = (M * Math.PI) / 180;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mrad) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * Mrad) +
    0.000289 * Math.sin(3 * Mrad);
  const sunTrueLon = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const sunApparentLon =
    sunTrueLon - 0.00569 - 0.00478 * Math.sin((omega * Math.PI) / 180);
  return normalizeDegrees(sunApparentLon);
}

function computeLunarEclipticLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525.0;
  const Lp = normalizeDegrees(
    218.3164477 +
      481267.88123421 * T -
      0.0015786 * T * T +
      (T * T * T) / 538841 -
      (T * T * T * T) / 65194000
  );
  const D = normalizeDegrees(
    297.8501921 +
      445267.1114034 * T -
      0.0018819 * T * T +
      (T * T * T) / 545868 -
      (T * T * T * T) / 113065000
  );
  const M = normalizeDegrees(
    357.5291092 + 35999.0502909 * T - 0.0001536 * T * T + (T * T * T) / 24490000
  );
  const Mp = normalizeDegrees(
    134.9633964 +
      477198.8675055 * T +
      0.0087414 * T * T +
      (T * T * T) / 69699 -
      (T * T * T * T) / 14712000
  );
  const F = normalizeDegrees(
    93.272095 +
      483202.0175233 * T -
      0.0036539 * T * T -
      (T * T * T) / 3526000 +
      (T * T * T * T) / 863310000
  );

  const deg2rad = Math.PI / 180;
  const Drad = D * deg2rad;
  const Mrad = M * deg2rad;
  const Mprad = Mp * deg2rad;
  const Frad = F * deg2rad;

  const lon =
    Lp +
    6.288774 * Math.sin(Mprad) +
    1.274027 * Math.sin(2 * Drad - Mprad) +
    0.658314 * Math.sin(2 * Drad) +
    0.213618 * Math.sin(2 * Mprad) -
    0.185116 * Math.sin(Mrad) -
    0.114332 * Math.sin(2 * Frad) +
    0.058793 * Math.sin(2 * Drad - 2 * Mprad) +
    0.057066 * Math.sin(2 * Drad - Mrad - Mprad) +
    0.053322 * Math.sin(2 * Drad + Mprad) +
    0.045758 * Math.sin(2 * Drad - Mrad) -
    0.040923 * Math.sin(Mrad - Mprad) -
    0.03472 * Math.sin(Drad) -
    0.030383 * Math.sin(Mrad + Mprad);

  return normalizeDegrees(lon);
}

function classifyLunarPhase(elongationDeg: number, illuminationFraction: number): string {
  const pct = Math.round(illuminationFraction * 100);
  const e = normalizeDegrees(elongationDeg);
  let phaseName: string;
  if (e < 11.25 || e >= 348.75) phaseName = 'New Moon';
  else if (e < 78.75) phaseName = 'Waxing Crescent';
  else if (e < 101.25) phaseName = 'First Quarter';
  else if (e < 168.75) phaseName = 'Waxing Gibbous';
  else if (e < 191.25) phaseName = 'Full Moon';
  else if (e < 258.75) phaseName = 'Waning Gibbous';
  else if (e < 281.25) phaseName = 'Last Quarter';
  else phaseName = 'Waning Crescent';
  return `${phaseName} (${pct}% Illumination)`;
}

function computeAscendantAndLst(
  jd: number,
  latitudeDeg: number,
  longitudeDeg: number
): { localSiderealTimeDeg: number; ascendantLongitudeDeg: number; risingSign: ZodiacSign } {
  const T = (jd - 2451545.0) / 36525.0;
  const omegaRad = ((125.04 - 1934.136 * T) * Math.PI) / 180;
  const eps0 = 23.4392911 - 0.0130042 * T;
  const epsDeg = eps0 + 0.00256 * Math.cos(omegaRad);

  const gmst = normalizeDegrees(
    280.46061837 +
      360.98564736629 * (jd - 2451545.0) +
      0.000387933 * T * T -
      (T * T * T) / 38710000
  );
  const lst = normalizeDegrees(gmst + longitudeDeg);
  const lstRad = (lst * Math.PI) / 180;
  const epsRad = (epsDeg * Math.PI) / 180;
  const latRad = (latitudeDeg * Math.PI) / 180;

  // Exact eastern horizon intersection of the ecliptic for non-polar latitudes (|lat| < 66.5°):
  // Guarantees sin(hourAngle) < 0 (rising in the east) and altitude = 0°.
  const ascLon = normalizeDegrees(
    (Math.atan2(
      Math.cos(lstRad),
      -(Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad))
    ) *
      180) /
      Math.PI
  );

  return {
    localSiderealTimeDeg: Number(lst.toFixed(4)),
    ascendantLongitudeDeg: Number(ascLon.toFixed(4)),
    risingSign: longitudeToSign(ascLon),
  };
}

/**
 * Pure astronomical ephemeris calculation (Meeus low-precision analytical series).
 * Strictly separates physical astronomical measurements from symbolic astrological interpretation.
 *
 * Input verification guarantees:
 * - Never substitutes deterministic hashes or default dates/times/coordinates.
 * - Rejects malformed dates, times, UTC offsets, or out-of-range coordinates.
 * - When birthTime or UTC offset is omitted, tests the full uncertainty window:
 *   - If Sun or Moon crosses a 30° sign cusp during that window, returns `null` for that sign
 *     with `sunCuspCandidates` / `moonCuspCandidates` instead of guessing.
 * - Computes Ascendant (`risingSign`) ONLY when birthDate, birthTime, UTC offset, and
 *   non-polar numeric latitude/longitude (`|latitude| < 66.5°`) are all provided.
 */
export function calculateAstronomicalEphemeris(params: {
  birthDate?: string | null;
  birthTime?: string | null;
  utcOffset?: string | number | null;
  utcOffsetMinutes?: number | null;
  latitude?: number | null;
  longitude?: number | null;
}): AstronomicalEphemerisData | null {
  const cal = parseVerifiedCalendarDate(params.birthDate);
  if (!cal) return null;

  const parsedTime = parseVerifiedBirthTime(params.birthTime);
  if (!parsedTime.valid) return null;

  const rawOffset =
    params.utcOffsetMinutes !== undefined && params.utcOffsetMinutes !== null
      ? params.utcOffsetMinutes
      : params.utcOffset;
  const parsedOffset = parseUtcOffsetMinutes(rawOffset);
  if (!parsedOffset.valid) return null;

  const latProvided = params.latitude !== undefined && params.latitude !== null;
  const lonProvided = params.longitude !== undefined && params.longitude !== null;
  if (latProvided) {
    if (
      typeof params.latitude !== 'number' ||
      !Number.isFinite(params.latitude) ||
      params.latitude < -90 ||
      params.latitude > 90
    ) {
      return null;
    }
  }
  if (lonProvided) {
    if (
      typeof params.longitude !== 'number' ||
      !Number.isFinite(params.longitude) ||
      params.longitude < -180 ||
      params.longitude > 180
    ) {
      return null;
    }
  }

  const exactInstantVerified = Boolean(parsedTime.provided && parsedOffset.provided);
  const omittedMeasurements: string[] = [];

  let refJd: number;
  let windowStartJd: number;
  let windowEndJd: number;

  if (exactInstantVerified) {
    const utcMs =
      Date.UTC(
        cal.year,
        cal.month - 1,
        cal.day,
        parsedTime.hour!,
        parsedTime.minute!,
        parsedTime.second
      ) -
      parsedOffset.minutes! * 60_000;
    refJd = utcMs / 86_400_000 + 2440587.5;
    windowStartJd = refJd;
    windowEndJd = refJd;
  } else if (parsedTime.provided && !parsedOffset.provided) {
    const wallAsUtcMs = Date.UTC(
      cal.year,
      cal.month - 1,
      cal.day,
      parsedTime.hour!,
      parsedTime.minute!,
      parsedTime.second
    );
    refJd = wallAsUtcMs / 86_400_000 + 2440587.5;
    // Unknown timezone spans UTC+14 (-14h UTC) through UTC-12 (+12h UTC)
    windowStartJd = (wallAsUtcMs - 14 * 3_600_000) / 86_400_000 + 2440587.5;
    windowEndJd = (wallAsUtcMs + 12 * 3_600_000) / 86_400_000 + 2440587.5;
    omittedMeasurements.push(
      'Exact UTC instant omitted: birth time was provided without a verified UTC offset.'
    );
  } else if (!parsedTime.provided && parsedOffset.provided) {
    const startUtcMs =
      Date.UTC(cal.year, cal.month - 1, cal.day, 0, 0, 0) - parsedOffset.minutes! * 60_000;
    const endUtcMs =
      Date.UTC(cal.year, cal.month - 1, cal.day, 23, 59, 59) - parsedOffset.minutes! * 60_000;
    refJd = (startUtcMs + 12 * 3_600_000) / 86_400_000 + 2440587.5;
    windowStartJd = startUtcMs / 86_400_000 + 2440587.5;
    windowEndJd = endUtcMs / 86_400_000 + 2440587.5;
    omittedMeasurements.push('Exact lunar degree omitted: birth time was not provided.');
  } else {
    const dayStartUtcMs = Date.UTC(cal.year, cal.month - 1, cal.day, 0, 0, 0);
    const dayEndUtcMs = Date.UTC(cal.year, cal.month - 1, cal.day, 23, 59, 59);
    refJd = (dayStartUtcMs + 12 * 3_600_000) / 86_400_000 + 2440587.5;
    // Global calendar date envelope across inhabited timezones (UTC+14 to UTC-12)
    windowStartJd = (dayStartUtcMs - 14 * 3_600_000) / 86_400_000 + 2440587.5;
    windowEndJd = (dayEndUtcMs + 12 * 3_600_000) / 86_400_000 + 2440587.5;
    omittedMeasurements.push(
      'Exact lunar degree omitted: birth time and UTC offset were not provided.'
    );
  }

  const refSunLon = computeApparentSolarLongitude(refJd);
  let sunSign: ZodiacSign | null = longitudeToSign(refSunLon);
  let sunCuspCandidates: [ZodiacSign, ZodiacSign] | undefined;
  let solarLongitudeRangeDeg: [number, number] | undefined;

  if (!exactInstantVerified) {
    const sunStartLon = computeApparentSolarLongitude(windowStartJd);
    const sunEndLon = computeApparentSolarLongitude(windowEndJd);
    solarLongitudeRangeDeg = [Number(sunStartLon.toFixed(2)), Number(sunEndLon.toFixed(2))];
    const s1 = longitudeToSign(sunStartLon);
    const s2 = longitudeToSign(sunEndLon);
    if (s1 !== s2) {
      sunSign = null;
      sunCuspCandidates = [s1, s2];
      omittedMeasurements.push(
        `Solar sign crosses the ${s1}/${s2} cusp during the unverified time window; exact birth time and UTC offset are required.`
      );
    }
  }

  let lunarLongitudeDeg: number | null = null;
  let lunarLongitudeSpanDeg: [number, number] | undefined;
  let moonSign: ZodiacSign | null = null;
  let moonCuspCandidates: [ZodiacSign, ZodiacSign] | undefined;
  let lunarElongationDeg: number | null = null;
  let lunarIlluminationFraction: number | null = null;
  let lunarPhaseLabel: string | null = null;

  if (exactInstantVerified) {
    const moonLon = computeLunarEclipticLongitude(refJd);
    lunarLongitudeDeg = Number(moonLon.toFixed(2));
    moonSign = longitudeToSign(moonLon);
    const elong = normalizeDegrees(moonLon - refSunLon);
    lunarElongationDeg = Number(elong.toFixed(2));
    lunarIlluminationFraction = Number(((1 - Math.cos((elong * Math.PI) / 180)) / 2).toFixed(4));
    lunarPhaseLabel = classifyLunarPhase(elong, lunarIlluminationFraction);
  } else {
    const samples = 26;
    const moonSigns = new Set<ZodiacSign>();
    const startMoonLon = computeLunarEclipticLongitude(windowStartJd);
    const endMoonLon = computeLunarEclipticLongitude(windowEndJd);
    lunarLongitudeSpanDeg = [Number(startMoonLon.toFixed(2)), Number(endMoonLon.toFixed(2))];
    for (let i = 0; i <= samples; i++) {
      const sampleJd = windowStartJd + ((windowEndJd - windowStartJd) * i) / samples;
      moonSigns.add(longitudeToSign(computeLunarEclipticLongitude(sampleJd)));
    }
    const distinctSigns = Array.from(moonSigns);
    if (distinctSigns.length === 1) {
      moonSign = distinctSigns[0];
    } else {
      moonSign = null;
      moonCuspCandidates = [distinctSigns[0], distinctSigns[distinctSigns.length - 1]];
      omittedMeasurements.push(
        `Lunar sign crosses ${distinctSigns.join('/')} during the unverified time window; exact birth time and UTC offset are required.`
      );
    }
  }

  const hasBothCoordinates = latProvided && lonProvided;
  const isNonPolar =
    hasBothCoordinates && Math.abs(params.latitude as number) < 66.5;

  let localSiderealTimeDeg: number | null = null;
  let ascendantLongitudeDeg: number | null = null;
  let risingSign: ZodiacSign | null = null;

  if (exactInstantVerified && hasBothCoordinates && isNonPolar) {
    const asc = computeAscendantAndLst(
      refJd,
      params.latitude as number,
      params.longitude as number
    );
    localSiderealTimeDeg = asc.localSiderealTimeDeg;
    ascendantLongitudeDeg = asc.ascendantLongitudeDeg;
    risingSign = asc.risingSign;
  } else if (hasBothCoordinates && !isNonPolar) {
    omittedMeasurements.push(
      'Ascendant / Rising sign omitted: ecliptic horizon intersection is circumpolar or undefined at polar latitudes (|latitude| >= 66.5°).'
    );
  } else {
    const missingForAsc: string[] = [];
    if (!parsedTime.provided) missingForAsc.push('birth time');
    if (!parsedOffset.provided) missingForAsc.push('UTC offset');
    if (!hasBothCoordinates) missingForAsc.push('numeric latitude/longitude');
    omittedMeasurements.push(
      `Ascendant / Rising sign omitted: requires verified ${missingForAsc.join(', ')}.`
    );
  }

  const solarPart = sunSign
    ? exactInstantVerified
      ? `Apparent Solar Longitude ${refSunLon.toFixed(2)}° (${sunSign})`
      : `Reference Solar Longitude ${refSunLon.toFixed(2)}° (${sunSign}; span ${solarLongitudeRangeDeg![0].toFixed(1)}°–${solarLongitudeRangeDeg![1].toFixed(1)}°)`
    : `Solar Longitude ${solarLongitudeRangeDeg![0].toFixed(2)}°–${solarLongitudeRangeDeg![1].toFixed(2)}° (${sunCuspCandidates!.join('/')} cusp — unverified without birth time & UTC offset)`;

  const lunarPart =
    lunarLongitudeDeg !== null && moonSign
      ? `Lunar Longitude ${lunarLongitudeDeg.toFixed(2)}° (${moonSign}, ${lunarPhaseLabel})`
      : moonSign
      ? `Lunar Sign ${moonSign} (bounded across date window ${lunarLongitudeSpanDeg![0].toFixed(1)}°–${lunarLongitudeSpanDeg![1].toFixed(1)}°; exact degree omitted)`
      : `Lunar Sign omitted (${moonCuspCandidates?.join('/') || 'cusp'} boundary requires verified birth time & UTC offset)`;

  const ascPart =
    ascendantLongitudeDeg !== null && risingSign
      ? `Ascendant ${ascendantLongitudeDeg.toFixed(2)}° (${risingSign}, LST ${localSiderealTimeDeg!.toFixed(2)}°)`
      : 'Ascendant omitted (unverified inputs)';

  return {
    julianDayUtc: Number(refJd.toFixed(5)),
    exactInstantVerified,
    solarLongitudeDeg: Number(refSunLon.toFixed(4)),
    solarLongitudeRangeDeg,
    sunSign,
    sunCuspCandidates,
    lunarLongitudeDeg,
    lunarLongitudeSpanDeg,
    moonSign,
    moonCuspCandidates,
    lunarElongationDeg,
    lunarIlluminationFraction,
    lunarPhaseLabel,
    localSiderealTimeDeg,
    ascendantLongitudeDeg,
    risingSign,
    verifiedInputs: {
      birthDate: true,
      birthTime: parsedTime.provided,
      utcOffset: parsedOffset.provided,
      coordinates: Boolean(hasBothCoordinates && isNonPolar),
    },
    omittedMeasurements,
    astronomicalSummary: `JD ${refJd.toFixed(4)} UTC · ${solarPart} · ${lunarPart} · ${ascPart}.`,
  };
}

/**
 * Verified Celestial Profile builder for Tailor calibration.
 * Separates verified astronomical ephemeris data from symbolic palette/material translation,
 * omits unverified planetary guesses (Mercury/Venus/Mars), and never fabricates missing inputs.
 */
export function calculateCelestialProfile(params: {
  birthDate: string;
  birthTime?: string | null;
  utcOffset?: string | number | null;
  utcOffsetMinutes?: number | null;
  timezone?: string | null;
  birthLocation?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  influenceStrength?: 'Off' | 'Subtle' | 'Expressive';
  hideOnShareByDefault?: boolean;
  enabled?: boolean;
  isUserAuthorized?: boolean;
}): CelestialProfile | null {
  const ephemeris = calculateAstronomicalEphemeris({
    birthDate: params.birthDate,
    birthTime: params.birthTime,
    utcOffset: params.utcOffset,
    utcOffsetMinutes: params.utcOffsetMinutes,
    latitude: params.latitude,
    longitude: params.longitude,
  });
  if (!ephemeris || !ephemeris.sunSign) {
    return null;
  }

  const sunSign = ephemeris.sunSign as ZodiacSign;
  const moonSign = (ephemeris.moonSign as ZodiacSign | null) || null;
  const risingSign = (ephemeris.risingSign as ZodiacSign | null) || null;

  const sunMeta = SIGN_SYMBOLIC_ASSOCIATIONS[sunSign];
  const moonMeta = moonSign ? SIGN_SYMBOLIC_ASSOCIATIONS[moonSign] : null;
  const risingMeta = risingSign ? SIGN_SYMBOLIC_ASSOCIATIONS[risingSign] : null;

  const parsedOffset = parseUtcOffsetMinutes(
    params.utcOffsetMinutes !== undefined && params.utcOffsetMinutes !== null
      ? params.utcOffsetMinutes
      : params.utcOffset
  );

  const secondaryTemperament = risingMeta
    ? `, framed by ${risingSign} horizon composure`
    : moonMeta
    ? `, paired with ${moonSign} lunar interiority`
    : '';

  return {
    enabled: params.enabled ?? true,
    isUserAuthorized: params.isUserAuthorized ?? true,
    inputMode: 'birth_chart',
    birthDate: params.birthDate.trim(),
    birthTime: ephemeris.verifiedInputs.birthTime ? params.birthTime!.trim() : null,
    utcOffsetMinutes: parsedOffset.provided ? parsedOffset.minutes : null,
    timezone: params.timezone?.trim() || null,
    birthLocation: params.birthLocation?.trim() || null,
    latitude: typeof params.latitude === 'number' ? params.latitude : null,
    longitude: typeof params.longitude === 'number' ? params.longitude : null,
    hideOnShareByDefault: Boolean(params.hideOnShareByDefault),
    influenceStrength: params.influenceStrength || 'Subtle',
    sunSign,
    moonSign,
    risingSign,
    astronomical: ephemeris,
    elementalBalance: {
      dominantElement: sunMeta.element,
      dominantModality: sunMeta.modality,
      temperamentSummary: `Symbolic correspondence: ${sunSign} solar register (${sunMeta.temperament.toLowerCase()})${secondaryTemperament}.`,
    },
    symbolicTranslation: {
      paletteBias: Array.from(
        new Set([
          ...sunMeta.paletteBias,
          ...(moonMeta ? moonMeta.paletteBias : []),
          ...(risingMeta ? risingMeta.paletteBias : []),
        ])
      ).slice(0, 5),
      materialityAndTexture: Array.from(
        new Set([
          ...sunMeta.textures,
          ...(moonMeta ? moonMeta.textures : []),
          ...(risingMeta ? risingMeta.textures : []),
        ])
      ).slice(0, 4),
      recurringMotifs: Array.from(
        new Set([
          ...sunMeta.motifs,
          ...(moonMeta ? moonMeta.motifs : []),
          ...(risingMeta ? risingMeta.motifs : []),
        ])
      ).slice(0, 4),
    },
    computedAt: Date.now(),
  };
}

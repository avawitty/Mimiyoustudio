export interface BirthLocationSuggestion {
  id: string;
  label: string;
  city: string;
  region?: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  source?: 'gazetteer' | 'open-meteo';
}

interface RawCityTuple {
  c: string;
  r?: string;
  co: string;
  lat: number;
  lon: number;
  tz: string;
}

const RAW_WORLD_CITIES: RawCityTuple[] = [
  // North America
  { c: 'New York', r: 'New York', co: 'United States', lat: 40.7128, lon: -74.006, tz: 'America/New_York' },
  { c: 'Los Angeles', r: 'California', co: 'United States', lat: 34.0522, lon: -118.2437, tz: 'America/Los_Angeles' },
  { c: 'Chicago', r: 'Illinois', co: 'United States', lat: 41.8781, lon: -87.6298, tz: 'America/Chicago' },
  { c: 'San Francisco', r: 'California', co: 'United States', lat: 37.7749, lon: -122.4194, tz: 'America/Los_Angeles' },
  { c: 'Miami', r: 'Florida', co: 'United States', lat: 25.7617, lon: -80.1918, tz: 'America/New_York' },
  { c: 'Atlanta', r: 'Georgia', co: 'United States', lat: 33.749, lon: -84.388, tz: 'America/New_York' },
  { c: 'Houston', r: 'Texas', co: 'United States', lat: 29.7604, lon: -95.3698, tz: 'America/Chicago' },
  { c: 'Dallas', r: 'Texas', co: 'United States', lat: 32.7767, lon: -96.797, tz: 'America/Chicago' },
  { c: 'Austin', r: 'Texas', co: 'United States', lat: 30.2672, lon: -97.7431, tz: 'America/Chicago' },
  { c: 'Seattle', r: 'Washington', co: 'United States', lat: 47.6062, lon: -122.3321, tz: 'America/Los_Angeles' },
  { c: 'Portland', r: 'Oregon', co: 'United States', lat: 45.5152, lon: -122.6784, tz: 'America/Los_Angeles' },
  { c: 'Boston', r: 'Massachusetts', co: 'United States', lat: 42.3601, lon: -71.0589, tz: 'America/New_York' },
  { c: 'Philadelphia', r: 'Pennsylvania', co: 'United States', lat: 39.9526, lon: -75.1652, tz: 'America/New_York' },
  { c: 'Washington', r: 'D.C.', co: 'United States', lat: 38.9072, lon: -77.0369, tz: 'America/New_York' },
  { c: 'New Orleans', r: 'Louisiana', co: 'United States', lat: 29.9511, lon: -90.0715, tz: 'America/Chicago' },
  { c: 'Detroit', r: 'Michigan', co: 'United States', lat: 42.3314, lon: -83.0458, tz: 'America/Detroit' },
  { c: 'Denver', r: 'Colorado', co: 'United States', lat: 39.7392, lon: -104.9903, tz: 'America/Denver' },
  { c: 'Phoenix', r: 'Arizona', co: 'United States', lat: 33.4484, lon: -112.074, tz: 'America/Phoenix' },
  { c: 'Las Vegas', r: 'Nevada', co: 'United States', lat: 36.1699, lon: -115.1398, tz: 'America/Los_Angeles' },
  { c: 'San Diego', r: 'California', co: 'United States', lat: 32.7157, lon: -117.1611, tz: 'America/Los_Angeles' },
  { c: 'Minneapolis', r: 'Minnesota', co: 'United States', lat: 44.9778, lon: -93.265, tz: 'America/Chicago' },
  { c: 'Nashville', r: 'Tennessee', co: 'United States', lat: 36.1627, lon: -86.7816, tz: 'America/Chicago' },
  { c: 'Honolulu', r: 'Hawaii', co: 'United States', lat: 21.3069, lon: -157.8583, tz: 'Pacific/Honolulu' },
  { c: 'Anchorage', r: 'Alaska', co: 'United States', lat: 61.2181, lon: -149.9003, tz: 'America/Anchorage' },
  { c: 'Toronto', r: 'Ontario', co: 'Canada', lat: 43.6532, lon: -79.3832, tz: 'America/Toronto' },
  { c: 'Montreal', r: 'Quebec', co: 'Canada', lat: 45.5017, lon: -73.5673, tz: 'America/Toronto' },
  { c: 'Vancouver', r: 'British Columbia', co: 'Canada', lat: 49.2827, lon: -123.1207, tz: 'America/Vancouver' },
  { c: 'Calgary', r: 'Alberta', co: 'Canada', lat: 51.0447, lon: -114.0719, tz: 'America/Edmonton' },
  { c: 'Mexico City', r: 'CDMX', co: 'Mexico', lat: 19.4326, lon: -99.1332, tz: 'America/Mexico_City' },
  { c: 'Guadalajara', r: 'Jalisco', co: 'Mexico', lat: 20.6597, lon: -103.3496, tz: 'America/Mexico_City' },
  { c: 'Monterrey', r: 'Nuevo Leon', co: 'Mexico', lat: 25.6866, lon: -100.3161, tz: 'America/Monterrey' },
  { c: 'Havana', co: 'Cuba', lat: 23.1136, lon: -82.3666, tz: 'America/Havana' },
  { c: 'Kingston', co: 'Jamaica', lat: 17.9712, lon: -76.7928, tz: 'America/Jamaica' },
  { c: 'San Juan', co: 'Puerto Rico', lat: 18.4655, lon: -66.1057, tz: 'America/Puerto_Rico' },
  // Europe
  { c: 'London', r: 'England', co: 'United Kingdom', lat: 51.5074, lon: -0.1278, tz: 'Europe/London' },
  { c: 'Manchester', r: 'England', co: 'United Kingdom', lat: 53.4808, lon: -2.2426, tz: 'Europe/London' },
  { c: 'Edinburgh', r: 'Scotland', co: 'United Kingdom', lat: 55.9533, lon: -3.1883, tz: 'Europe/London' },
  { c: 'Dublin', co: 'Ireland', lat: 53.3498, lon: -6.2603, tz: 'Europe/Dublin' },
  { c: 'Paris', r: 'Ile-de-France', co: 'France', lat: 48.8566, lon: 2.3522, tz: 'Europe/Paris' },
  { c: 'Lyon', co: 'France', lat: 45.764, lon: 4.8357, tz: 'Europe/Paris' },
  { c: 'Marseille', co: 'France', lat: 43.2965, lon: 5.3698, tz: 'Europe/Paris' },
  { c: 'Milan', r: 'Lombardy', co: 'Italy', lat: 45.4642, lon: 9.19, tz: 'Europe/Rome' },
  { c: 'Rome', r: 'Lazio', co: 'Italy', lat: 41.9028, lon: 12.4964, tz: 'Europe/Rome' },
  { c: 'Florence', r: 'Tuscany', co: 'Italy', lat: 43.7696, lon: 11.2558, tz: 'Europe/Rome' },
  { c: 'Venice', r: 'Veneto', co: 'Italy', lat: 45.4408, lon: 12.3155, tz: 'Europe/Rome' },
  { c: 'Naples', r: 'Campania', co: 'Italy', lat: 40.8518, lon: 14.2681, tz: 'Europe/Rome' },
  { c: 'Berlin', co: 'Germany', lat: 52.52, lon: 13.405, tz: 'Europe/Berlin' },
  { c: 'Munich', r: 'Bavaria', co: 'Germany', lat: 48.1351, lon: 11.582, tz: 'Europe/Berlin' },
  { c: 'Hamburg', co: 'Germany', lat: 53.5511, lon: 9.9937, tz: 'Europe/Berlin' },
  { c: 'Amsterdam', co: 'Netherlands', lat: 52.3676, lon: 4.9041, tz: 'Europe/Amsterdam' },
  { c: 'Antwerp', co: 'Belgium', lat: 51.2194, lon: 4.4025, tz: 'Europe/Brussels' },
  { c: 'Brussels', co: 'Belgium', lat: 50.8503, lon: 4.3517, tz: 'Europe/Brussels' },
  { c: 'Zurich', co: 'Switzerland', lat: 47.3769, lon: 8.5417, tz: 'Europe/Zurich' },
  { c: 'Geneva', co: 'Switzerland', lat: 46.2044, lon: 6.1432, tz: 'Europe/Zurich' },
  { c: 'Vienna', co: 'Austria', lat: 48.2082, lon: 16.3738, tz: 'Europe/Vienna' },
  { c: 'Madrid', co: 'Spain', lat: 40.4168, lon: -3.7038, tz: 'Europe/Madrid' },
  { c: 'Barcelona', r: 'Catalonia', co: 'Spain', lat: 41.3874, lon: 2.1686, tz: 'Europe/Madrid' },
  { c: 'Lisbon', co: 'Portugal', lat: 38.7223, lon: -9.1393, tz: 'Europe/Lisbon' },
  { c: 'Porto', co: 'Portugal', lat: 41.1579, lon: -8.6291, tz: 'Europe/Lisbon' },
  { c: 'Copenhagen', co: 'Denmark', lat: 55.6761, lon: 12.5683, tz: 'Europe/Copenhagen' },
  { c: 'Stockholm', co: 'Sweden', lat: 59.3293, lon: 18.0686, tz: 'Europe/Stockholm' },
  { c: 'Oslo', co: 'Norway', lat: 59.9139, lon: 10.7522, tz: 'Europe/Oslo' },
  { c: 'Helsinki', co: 'Finland', lat: 60.1699, lon: 24.9384, tz: 'Europe/Helsinki' },
  { c: 'Prague', co: 'Czechia', lat: 50.0755, lon: 14.4378, tz: 'Europe/Prague' },
  { c: 'Warsaw', co: 'Poland', lat: 52.2297, lon: 21.0122, tz: 'Europe/Warsaw' },
  { c: 'Budapest', co: 'Hungary', lat: 47.4979, lon: 19.0402, tz: 'Europe/Budapest' },
  { c: 'Athens', co: 'Greece', lat: 37.9838, lon: 23.7275, tz: 'Europe/Athens' },
  { c: 'Istanbul', co: 'Turkey', lat: 41.0082, lon: 28.9784, tz: 'Europe/Istanbul' },
  { c: 'Kyiv', co: 'Ukraine', lat: 50.4501, lon: 30.5234, tz: 'Europe/Kyiv' },
  { c: 'Moscow', co: 'Russia', lat: 55.7558, lon: 37.6173, tz: 'Europe/Moscow' },
  // Asia & Middle East
  { c: 'Tokyo', co: 'Japan', lat: 35.6762, lon: 139.6503, tz: 'Asia/Tokyo' },
  { c: 'Kyoto', co: 'Japan', lat: 35.0116, lon: 135.7681, tz: 'Asia/Tokyo' },
  { c: 'Osaka', co: 'Japan', lat: 34.6937, lon: 135.5023, tz: 'Asia/Tokyo' },
  { c: 'Seoul', co: 'South Korea', lat: 37.5665, lon: 126.978, tz: 'Asia/Seoul' },
  { c: 'Busan', co: 'South Korea', lat: 35.1796, lon: 129.0756, tz: 'Asia/Seoul' },
  { c: 'Shanghai', co: 'China', lat: 31.2304, lon: 121.4737, tz: 'Asia/Shanghai' },
  { c: 'Beijing', co: 'China', lat: 39.9042, lon: 116.4074, tz: 'Asia/Shanghai' },
  { c: 'Hong Kong', co: 'Hong Kong', lat: 22.3193, lon: 114.1694, tz: 'Asia/Hong_Kong' },
  { c: 'Taipei', co: 'Taiwan', lat: 25.033, lon: 121.5654, tz: 'Asia/Taipei' },
  { c: 'Singapore', co: 'Singapore', lat: 1.3521, lon: 103.8198, tz: 'Asia/Singapore' },
  { c: 'Bangkok', co: 'Thailand', lat: 13.7563, lon: 100.5018, tz: 'Asia/Bangkok' },
  { c: 'Ho Chi Minh City', co: 'Vietnam', lat: 10.8231, lon: 106.6297, tz: 'Asia/Ho_Chi_Minh' },
  { c: 'Manila', co: 'Philippines', lat: 14.5995, lon: 120.9842, tz: 'Asia/Manila' },
  { c: 'Jakarta', co: 'Indonesia', lat: -6.2088, lon: 106.8456, tz: 'Asia/Jakarta' },
  { c: 'Kuala Lumpur', co: 'Malaysia', lat: 3.139, lon: 101.6869, tz: 'Asia/Kuala_Lumpur' },
  { c: 'Mumbai', r: 'Maharashtra', co: 'India', lat: 19.076, lon: 72.8777, tz: 'Asia/Kolkata' },
  { c: 'New Delhi', co: 'India', lat: 28.6139, lon: 77.209, tz: 'Asia/Kolkata' },
  { c: 'Bengaluru', r: 'Karnataka', co: 'India', lat: 12.9716, lon: 77.5946, tz: 'Asia/Kolkata' },
  { c: 'Dubai', co: 'United Arab Emirates', lat: 25.2048, lon: 55.2708, tz: 'Asia/Dubai' },
  { c: 'Beirut', co: 'Lebanon', lat: 33.8938, lon: 35.5018, tz: 'Asia/Beirut' },
  { c: 'Tel Aviv', co: 'Israel', lat: 32.0853, lon: 34.7818, tz: 'Asia/Jerusalem' },
  { c: 'Riyadh', co: 'Saudi Arabia', lat: 24.7136, lon: 46.6753, tz: 'Asia/Riyadh' },
  // South America
  { c: 'Sao Paulo', co: 'Brazil', lat: -23.5505, lon: -46.6333, tz: 'America/Sao_Paulo' },
  { c: 'Rio de Janeiro', co: 'Brazil', lat: -22.9068, lon: -43.1729, tz: 'America/Sao_Paulo' },
  { c: 'Buenos Aires', co: 'Argentina', lat: -34.6037, lon: -58.3816, tz: 'America/Argentina/Buenos_Aires' },
  { c: 'Bogota', co: 'Colombia', lat: 4.711, lon: -74.0721, tz: 'America/Bogota' },
  { c: 'Medellin', co: 'Colombia', lat: 6.2476, lon: -75.5658, tz: 'America/Bogota' },
  { c: 'Santiago', co: 'Chile', lat: -33.4489, lon: -70.6693, tz: 'America/Santiago' },
  { c: 'Lima', co: 'Peru', lat: -12.0464, lon: -77.0428, tz: 'America/Lima' },
  // Africa
  { c: 'Lagos', co: 'Nigeria', lat: 6.5244, lon: 3.3792, tz: 'Africa/Lagos' },
  { c: 'Accra', co: 'Ghana', lat: 5.6037, lon: -0.187, tz: 'Africa/Accra' },
  { c: 'Nairobi', co: 'Kenya', lat: -1.2921, lon: 36.8219, tz: 'Africa/Nairobi' },
  { c: 'Cape Town', co: 'South Africa', lat: -33.9249, lon: 18.4241, tz: 'Africa/Johannesburg' },
  { c: 'Johannesburg', co: 'South Africa', lat: -26.2041, lon: 28.0473, tz: 'Africa/Johannesburg' },
  { c: 'Cairo', co: 'Egypt', lat: 30.0444, lon: 31.2357, tz: 'Africa/Cairo' },
  { c: 'Casablanca', co: 'Morocco', lat: 33.5731, lon: -7.5898, tz: 'Africa/Casablanca' },
  { c: 'Marrakech', co: 'Morocco', lat: 31.6295, lon: -7.9811, tz: 'Africa/Casablanca' },
  { c: 'Dakar', co: 'Senegal', lat: 14.7167, lon: -17.4677, tz: 'Africa/Dakar' },
  // Oceania
  { c: 'Sydney', r: 'New South Wales', co: 'Australia', lat: -33.8688, lon: 151.2093, tz: 'Australia/Sydney' },
  { c: 'Melbourne', r: 'Victoria', co: 'Australia', lat: -37.8136, lon: 144.9631, tz: 'Australia/Melbourne' },
  { c: 'Brisbane', r: 'Queensland', co: 'Australia', lat: -27.4705, lon: 153.026, tz: 'Australia/Brisbane' },
  { c: 'Auckland', co: 'New Zealand', lat: -36.8509, lon: 174.7645, tz: 'Pacific/Auckland' },
  { c: 'Wellington', co: 'New Zealand', lat: -41.2865, lon: 174.7762, tz: 'Pacific/Auckland' },
];

export const CURATED_WORLD_CITIES: BirthLocationSuggestion[] = RAW_WORLD_CITIES.map((entry) => {
  const parts = [entry.c, entry.r, entry.co].filter(Boolean);
  return {
    id: `gaz:${entry.c.toLowerCase().replace(/\s+/g, '_')}:${entry.co.toLowerCase().replace(/\s+/g, '_')}`,
    label: parts.join(', '),
    city: entry.c,
    region: entry.r,
    country: entry.co,
    latitude: entry.lat,
    longitude: entry.lon,
    timezone: entry.tz,
    source: 'gazetteer',
  };
});

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function searchLocalBirthLocations(query: string, limit = 8): BirthLocationSuggestion[] {
  const needle = normalizeSearchText(query);
  if (!needle) {
    return CURATED_WORLD_CITIES.slice(0, limit);
  }
  const scored = CURATED_WORLD_CITIES.map((item) => {
    const cityNorm = normalizeSearchText(item.city);
    const labelNorm = normalizeSearchText(item.label);
    let score = 0;
    if (cityNorm === needle) score = 100;
    else if (cityNorm.startsWith(needle)) score = 80;
    else if (labelNorm.startsWith(needle)) score = 60;
    else if (cityNorm.includes(needle)) score = 45;
    else if (labelNorm.includes(needle)) score = 25;
    return { item, score };
  })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.item.label.localeCompare(b.item.label));

  return scored.slice(0, limit).map((row) => row.item);
}

/**
 * Searches global birth locations using the free Open-Meteo Geocoding API
 * combined with the built-in world cities gazetteer for instant results and
 * reliable offline fallback.
 */
export async function searchBirthLocations(
  query: string,
  options?: { limit?: number; signal?: AbortSignal }
): Promise<BirthLocationSuggestion[]> {
  const limit = options?.limit ?? 8;
  const trimmed = query.trim();
  const localMatches = searchLocalBirthLocations(trimmed, limit);

  if (trimmed.length < 2 || typeof fetch !== 'function') {
    return localMatches;
  }

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      trimmed
    )}&count=${limit}&language=en&format=json`;
    const res = await fetch(url, {
      method: 'GET',
      signal: options?.signal,
    });
    if (!res.ok) return localMatches;
    const payload = (await res.json()) as {
      results?: Array<{
        id?: number;
        name?: string;
        admin1?: string;
        country?: string;
        latitude?: number;
        longitude?: number;
        timezone?: string;
      }>;
    };

    const remote: BirthLocationSuggestion[] = (payload.results || [])
      .filter(
        (r) =>
          typeof r.name === 'string' &&
          typeof r.latitude === 'number' &&
          typeof r.longitude === 'number' &&
          typeof r.timezone === 'string'
      )
      .map((r) => {
        const city = String(r.name).trim();
        const region = r.admin1 && r.admin1 !== city ? String(r.admin1).trim() : undefined;
        const country = String(r.country || '').trim();
        const label = [city, region, country].filter(Boolean).join(', ');
        return {
          id: `om:${r.id ?? `${r.latitude}:${r.longitude}`}`,
          label,
          city,
          region,
          country,
          latitude: Number(Number(r.latitude).toFixed(4)),
          longitude: Number(Number(r.longitude).toFixed(4)),
          timezone: String(r.timezone),
          source: 'open-meteo',
        };
      });

    if (remote.length === 0) return localMatches;

    // Merge remote & local, deduplicating by proximity + normalized city name
    const merged: BirthLocationSuggestion[] = [];
    const seen = new Set<string>();
    const addUnique = (item: BirthLocationSuggestion) => {
      const key = `${normalizeSearchText(item.city)}|${Math.round(item.latitude)}|${Math.round(
        item.longitude
      )}`;
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(item);
    };

    // Prioritize exact local city matches first, then remote results
    const exactLocal = localMatches.filter(
      (m) => normalizeSearchText(m.city) === normalizeSearchText(trimmed)
    );
    exactLocal.forEach(addUnique);
    remote.forEach(addUnique);
    localMatches.forEach(addUnique);

    return merged.slice(0, limit);
  } catch {
    return localMatches;
  }
}

function parseGmtOffsetLabelToMinutes(offsetText: string): number | null {
  const cleaned = offsetText.trim().toUpperCase();
  if (cleaned === 'GMT' || cleaned === 'UTC' || cleaned === 'Z') {
    return 0;
  }
  const match = /^(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(cleaned);
  if (!match) return null;
  const sign = match[1] === '-' ? -1 : 1;
  const hours = Number(match[2]);
  const minutes = match[3] ? Number(match[3]) : 0;
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  return sign * (hours * 60 + minutes);
}

function getZoneOffsetMinutesAtInstant(ianaTimezone: string, instantMs: number): number | null {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: ianaTimezone,
      timeZoneName: 'longOffset',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date(instantMs));
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value;
    if (!tzPart) return null;
    return parseGmtOffsetLabelToMinutes(tzPart);
  } catch {
    return null;
  }
}

/**
 * Resolves the date- and DST-aware UTC offset in minutes for a given IANA
 * timezone and local calendar date/time (e.g., America/New_York returns -240 in
 * July and -300 in January).
 */
export function resolveUtcOffsetMinutesForDate(
  ianaTimezone: string | null | undefined,
  dateStr?: string | null,
  timeStr?: string | null
): number | null {
  if (!ianaTimezone || !ianaTimezone.trim()) return null;

  let year: number;
  let month: number;
  let day: number;
  let hour = 12;
  let minute = 0;

  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || '').trim());
  if (dateMatch) {
    year = Number(dateMatch[1]);
    month = Number(dateMatch[2]);
    day = Number(dateMatch[3]);
  } else {
    const now = new Date();
    year = now.getUTCFullYear();
    month = now.getUTCMonth() + 1;
    day = now.getUTCDate();
  }

  const timeMatch = /^(\d{1,2}):(\d{2})/.exec((timeStr || '').trim());
  if (timeMatch) {
    hour = Number(timeMatch[1]);
    minute = Number(timeMatch[2]);
  }

  // Approximate UTC instant, then refine once using the zone's offset
  const wallAsUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  const firstPass = getZoneOffsetMinutesAtInstant(ianaTimezone, wallAsUtcMs);
  if (firstPass === null) return null;

  const refinedUtcMs = wallAsUtcMs - firstPass * 60_000;
  const secondPass = getZoneOffsetMinutesAtInstant(ianaTimezone, refinedUtcMs);
  return secondPass ?? firstPass;
}

export function formatUtcOffsetMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) {
    return '';
  }
  const rounded = Math.round(minutes);
  const sign = rounded < 0 ? '-' : '+';
  const abs = Math.abs(rounded);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hh}:${mm}`;
}

export function formatOffsetClockString(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) {
    return '';
  }
  const rounded = Math.round(minutes);
  const sign = rounded < 0 ? '-' : '+';
  const abs = Math.abs(rounded);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

export function formatCoordinatesBrief(lat?: number | null, lon?: number | null): string {
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return '';
  }
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lon).toFixed(2)}°${lonDir}`;
}

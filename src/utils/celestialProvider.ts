import {
  AstronomicalEphemerisData,
  CelestialInput,
  CelestialCalibrationPlate,
  ChromaticSwatch,
  SymbolicCelestialInterpretation,
  UserProfile,
} from '../types';
import {
  calculateAstronomicalEphemeris,
  parseUtcOffsetMinutes,
} from './celestialLogic';
import { synthesizeInformedCosmicReading } from './celestialReadingEngine';

export interface CalculatedChartData {
  sunSign: string | null;
  moonSign: string | null;
  risingSign: string | null;
  dominantElement: 'Fire' | 'Earth' | 'Air' | 'Water' | null;
  dominantModality: 'Cardinal' | 'Fixed' | 'Mutable' | null;
  solarLongitudeDeg: number;
  lunarLongitudeDeg: number | null;
  ascendantLongitudeDeg: number | null;
  lunarPhaseLabel: string | null;
  calculatedDataSummary: string;
  ephemeris: AstronomicalEphemerisData;
}

export interface CanonicalAstrologicalInterpretation {
  rulingPlanet: string | null;
  archetypalHouse: string | null;
  classicalTemperament: string;
  canonicalSymbolism: string;
  materialAffinities: string[];
}

export interface CelestialProvider {
  calculateChart(input: CelestialInput): CalculatedChartData | null;
  interpretChart(chart: CalculatedChartData): CanonicalAstrologicalInterpretation;
  interpretSymbolicPlacements(
    ephemeris: AstronomicalEphemerisData,
    context?: { zineTitle?: string; zineTheme?: string; activeScryTags?: string[] }
  ): SymbolicCelestialInterpretation;
  synthesizeCelestialPlate(
    input: CelestialInput,
    profile?: UserProfile | null
  ): CelestialCalibrationPlate;
}

const SYMBOLIC_ZODIAC_TABLE: Array<{
  sign: string;
  element: 'Fire' | 'Earth' | 'Air' | 'Water';
  modality: 'Cardinal' | 'Fixed' | 'Mutable';
  ruler: string;
  house: string;
  materials: string[];
  swatches: ChromaticSwatch[];
}> = [
  {
    sign: 'Capricorn',
    element: 'Earth',
    modality: 'Cardinal',
    ruler: 'Saturn',
    house: 'Tenth House of Architectural Structure & Public Monument',
    materials: ['Honed Roman Travertine', 'Cast Bronze Reveal', 'Unbleached Linen Rag'],
    swatches: [
      { hex: '#1C1917', name: 'Saturnine Basalt', astrologicalRationale: 'Symbolic Saturn correspondence: architectural authority and shadow discipline' },
      { hex: '#D8D3CA', name: 'Honed Travertine', astrologicalRationale: 'Symbolic Cardinal Earth correspondence: mineral permanence and load-bearing clarity' },
      { hex: '#0D7A53', name: 'Verdigris Patina', astrologicalRationale: 'Aged bronze oxidation marking long-duration temporal endurance' },
      { hex: '#57534E', name: 'Quarry Slate', astrologicalRationale: 'Monastic mountain stone absorbing ambient glare' },
    ],
  },
  {
    sign: 'Aquarius',
    element: 'Air',
    modality: 'Fixed',
    ruler: 'Saturn & Uranus',
    house: 'Eleventh House of Collective Signal & Systemic Futurity',
    materials: ['Frosted Fluted Glass', 'Anodized Aluminum', 'Silver Halide Film'],
    swatches: [
      { hex: '#0F172A', name: 'Ionospheric Ink', astrologicalRationale: 'Symbolic Fixed Air correspondence: high-altitude clarity and systemic detachment' },
      { hex: '#E2E8F0', name: 'Frosted Aperture', astrologicalRationale: 'Symbolic Uranian optical refraction through leaded gallery glass' },
      { hex: '#109E6C', name: 'Signal Emerald', astrologicalRationale: 'Sovereign frequency transmission across the editorial network' },
      { hex: '#64748B', name: 'Static Zinc', astrologicalRationale: 'Magnetic oxide grain preserving archival broadcasts' },
    ],
  },
  {
    sign: 'Pisces',
    element: 'Water',
    modality: 'Mutable',
    ruler: 'Jupiter & Neptune',
    house: 'Twelfth House of Subconscious Dissolve & Dream Refraction',
    materials: ['Washed Mulberry Silk', 'Smoked Venetian Glass', 'Mother of Pearl'],
    swatches: [
      { hex: '#1E1B4B', name: 'Abyssal Nocturne', astrologicalRationale: 'Symbolic twelfth-house subterranean intuition and nocturnal stillness' },
      { hex: '#F5F3FF', name: 'Nacreous Mist', astrologicalRationale: 'Symbolic veiled translucency and soft optical bloom' },
      { hex: '#0D9488', name: 'Lagoon Verdigris', astrologicalRationale: 'Symbolic Mutable Water cadence and emotional permeability' },
      { hex: '#7E22CE', name: 'Oracular Violet', astrologicalRationale: 'Liminal threshold between waking archive and dream refraction' },
    ],
  },
  {
    sign: 'Aries',
    element: 'Fire',
    modality: 'Cardinal',
    ruler: 'Mars',
    house: 'First House of Sovereign Incision & Primary Presence',
    materials: ['Brushed Crucible Steel', 'Raw Terracotta', 'Carved Obsidian'],
    swatches: [
      { hex: '#450A0A', name: 'Crucible Oxblood', astrologicalRationale: 'Symbolic Martian cardinal ignition tempered into museum restraint' },
      { hex: '#FAF8F5', name: 'Calcined Chalk', astrologicalRationale: 'High-heat kiln ground contrasting sharp typographic incisions' },
      { hex: '#B45309', name: 'Burnished Ochre', astrologicalRationale: 'Symbolic first-house presence and direct structural gesture' },
      { hex: '#1C1917', name: 'Forged Iron', astrologicalRationale: 'Uncompromising graphic edge and singular focal point' },
    ],
  },
  {
    sign: 'Taurus',
    element: 'Earth',
    modality: 'Fixed',
    ruler: 'Venus',
    house: 'Second House of Tactile Possession & Material Value',
    materials: ['300gsm Cotton Rag', 'Unlined Calfskin', 'Polished Rosso Levanto Marble'],
    swatches: [
      { hex: '#14532D', name: 'Cypress Conservatoire', astrologicalRationale: 'Symbolic Venusian Earth devotion to botanical and material permanence' },
      { hex: '#FBF9F5', name: 'Warm Alabaster', astrologicalRationale: 'Tactile skin-warm stone and heavy archival paper weight' },
      { hex: '#78350F', name: 'Umber Saddle', astrologicalRationale: 'Hand-burnished leather and heirloom provenance' },
      { hex: '#D6CEBE', name: 'Raw Linen Warp', astrologicalRationale: 'Sensory grounding in unhurried physical craft' },
    ],
  },
  {
    sign: 'Gemini',
    element: 'Air',
    modality: 'Mutable',
    ruler: 'Mercury',
    house: 'Third House of Epistolary Exchange & Dual Dialectics',
    materials: ['Translucent Vellum', 'Letterpress Lead Type', 'Split-Prism Optics'],
    swatches: [
      { hex: '#18181B', name: 'Letterpress Carbon', astrologicalRationale: 'Symbolic Mercurial indexical precision and dialectic annotation' },
      { hex: '#FEFCE8', name: 'Vellum Folio', astrologicalRationale: 'Layered manuscript pages allowing dual readings' },
      { hex: '#0D7A53', name: 'Lexicon Jade', astrologicalRationale: 'Semantic cross-referencing across archive and inquiry' },
      { hex: '#71717A', name: 'Graphite Marginalia', astrologicalRationale: 'Footnote cadence and conversational pivot' },
    ],
  },
  {
    sign: 'Cancer',
    element: 'Water',
    modality: 'Cardinal',
    ruler: 'The Moon',
    house: 'Fourth House of Interior Sanctuary & Archival Memory',
    materials: ['Silver Gelatin Emulsion', 'Antique Pewter', 'Heirloom Damask'],
    swatches: [
      { hex: '#0F172A', name: 'Lunar Silver Bath', astrologicalRationale: 'Darkroom fixer tray preserving private domestic memory' },
      { hex: '#F8FAFC', name: 'Selenite Pearl', astrologicalRationale: 'Symbolic Cardinal Water protective shell and luminous interiority' },
      { hex: '#0D7A53', name: 'Reliquary Moss', astrologicalRationale: 'Quiet preservation within the private vault' },
      { hex: '#475569', name: 'Daguerreotype Slate', astrologicalRationale: 'Reflective metallic mirror holding archival traces' },
    ],
  },
  {
    sign: 'Leo',
    element: 'Fire',
    modality: 'Fixed',
    ruler: 'The Sun',
    house: 'Fifth House of Proscenium Staging & Sovereign Authorship',
    materials: ['Brushed Brass Inlay', 'Crimson Silk Velvet', 'Gold Leaf Gilding'],
    swatches: [
      { hex: '#420D14', name: 'Proscenium Velvet', astrologicalRationale: 'Symbolic fifth-house theatrical framing and deliberate dramatic weight' },
      { hex: '#FFFBEB', name: 'Helios Parchment', astrologicalRationale: 'Warm directional gallery spotlight on the central artifact' },
      { hex: '#B45309', name: 'Gilded Brass', astrologicalRationale: 'Symbolic Fixed Fire radiance held within classical proportion' },
      { hex: '#1C1917', name: 'Stage Noir', astrologicalRationale: 'Deep proscenium shadow throwing the subject into relief' },
    ],
  },
  {
    sign: 'Virgo',
    element: 'Earth',
    modality: 'Mutable',
    ruler: 'Mercury',
    house: 'Sixth House of Taxonomic Precision & Curatorial Craft',
    materials: ['Japanese Washi Paper', 'Surgical Steel Calipers', 'Honed Limestone'],
    swatches: [
      { hex: '#1C1917', name: 'Indexical Ink', astrologicalRationale: 'Symbolic Mercurial Earth devotion to taxonomic accuracy and clean margins' },
      { hex: '#F9F7F2', name: 'Archival Tissue', astrologicalRationale: 'Acid-free conservation substrate protecting delicate specimens' },
      { hex: '#109E6C', name: 'Herbarium Viridian', astrologicalRationale: 'Pressed botanical specimen catalogued with clinical care' },
      { hex: '#A8A29E', name: 'Measured Grid', astrologicalRationale: 'Swiss typographic rigor and zero ornamental excess' },
    ],
  },
  {
    sign: 'Libra',
    element: 'Air',
    modality: 'Cardinal',
    ruler: 'Venus',
    house: 'Seventh House of Aesthetic Equilibrium & Counterpoint',
    materials: ['Calacatta Viola Marble', 'Silk Grosgrain Ribbon', 'Smoked Mirror'],
    swatches: [
      { hex: '#1C1917', name: 'Counterpoint Obsidian', astrologicalRationale: 'Asymmetric balance anchoring the editorial spread' },
      { hex: '#FAF8F5', name: 'Salon Ivory', astrologicalRationale: 'Symbolic Venusian Air harmony and generous breathing room' },
      { hex: '#0D7A53', name: 'Equilibrium Emerald', astrologicalRationale: 'Exact fulcrum between austerity and warmth' },
      { hex: '#D8D3CA', name: 'Palladian Stone', astrologicalRationale: 'Classical architectural symmetry and refined proportion' },
    ],
  },
  {
    sign: 'Scorpio',
    element: 'Water',
    modality: 'Fixed',
    ruler: 'Mars & Pluto',
    house: 'Eighth House of Subterranean Truth & Alchemical Tension',
    materials: ['Obsidian Glass', 'Corrupted Magnetic Tape', '35mm Silver Halide'],
    swatches: [
      { hex: '#1C1917', name: 'Obsidian Mirror', astrologicalRationale: 'Symbolic Fixed Water depth and psychological excavation' },
      { hex: '#420D14', name: 'Venetian Oxblood', astrologicalRationale: 'Subterranean intensity concealed beneath composed restraint' },
      { hex: '#109E6C', name: 'Alchemical Verdigris', astrologicalRationale: 'Transmutation of raw observation into archival permanence' },
      { hex: '#FBF9F5', name: 'Bone Reliquary', astrologicalRationale: 'Stark high-contrast chiaroscuro exposing what is withheld' },
    ],
  },
  {
    sign: 'Sagittarius',
    element: 'Fire',
    modality: 'Mutable',
    ruler: 'Jupiter',
    house: 'Ninth House of Philosophical Horizon & Distant Cartography',
    materials: ['Indigo Dyed Selvage', 'Cartographic Linen', 'Weathered Teak'],
    swatches: [
      { hex: '#1E293B', name: 'Celestial Cartography', astrologicalRationale: 'Symbolic ninth-house inquiry into distant cultural lineages' },
      { hex: '#FAF8F5', name: 'Atlas Parchment', astrologicalRationale: 'Wide-margin monograph pages built for philosophical treatise' },
      { hex: '#B45309', name: 'Saffron Compass', astrologicalRationale: 'Symbolic Mutable Fire trajectory connecting disparate eras' },
      { hex: '#0D7A53', name: 'Horizon Meridian', astrologicalRationale: 'Long-distance research discovery vector' },
    ],
  },
];

const SYMBOLIC_DISCLAIMER =
  'Symbolic & editorial correspondence only; strictly distinct from physical astronomical ephemeris measurements.';

export function createUnauthorizedCelestialPlate(
  _zineTitle?: string,
  activeScryTags?: string[]
): CelestialCalibrationPlate {
  return {
    id: 'celestial_opt_in_unconfigured',
    title: 'Planetary Resonance & Chromatic Calibration',
    status: 'unauthorized',
    enabled: false,
    isUserAuthorized: false,
    includedInPublication: false,
    sunSign: '',
    moonSign: null,
    risingSign: null,
    dominantElement: undefined,
    elementalPaletteBias: [],
    materialAffinity: [],
    activeScryTags: activeScryTags ? [...activeScryTags] : [],
    chromaticCalibration: [],
    astronomical: null,
    symbolic: null,
    inputSnapshot: null,
  };
}

/**
 * Returns true ONLY when a CelestialCalibrationPlate was explicitly authorized
 * (preserving legacy authorized saved zines that have `isUserAuthorized: true` + `sunSign`,
 * as well as newly authorized plates with verified `astronomical` ephemeris).
 */
export function isAuthorizedCelestialPlate(
  plate?: CelestialCalibrationPlate | null
): boolean {
  if (!plate) return false;
  if (plate.isUserAuthorized !== true || plate.enabled === false) return false;
  return Boolean(
    (plate.sunSign && plate.sunSign.trim().length > 0) ||
      (plate.moonSign && plate.moonSign.trim().length > 0) ||
      (plate.risingSign && plate.risingSign.trim().length > 0) ||
      plate.astronomical
  );
}

/**
 * Returns true ONLY when Celestial is both explicitly authorized AND opted into publication,
 * with at least one verified/selected sign suitable for public/exported monograph plates.
 */
export function isPublishableCelestialPlate(
  plate?: CelestialCalibrationPlate | null
): boolean {
  if (!isAuthorizedCelestialPlate(plate)) return false;
  return Boolean(
    plate?.includedInPublication === true &&
      (plate?.sunSign?.trim() || plate?.moonSign?.trim() || plate?.risingSign?.trim())
  );
}

/**
 * Redacts personal birth details (`inputSnapshot`) before public persistence/sharing,
 * and strips unauthorized or non-published Celestial plates down to an empty disabled stub.
 */
export function sanitizeCelestialPlateForPublication(
  plate?: CelestialCalibrationPlate | null
): CelestialCalibrationPlate {
  if (!isPublishableCelestialPlate(plate) || !plate) {
    return createUnauthorizedCelestialPlate();
  }
  const safeSourceLabel =
    plate.sourceKind === 'issue_creation_chart'
      ? plate.sourceLabel || 'Issue Creation Chart'
      : plate.sourceKind === 'personal_manual'
      ? 'Personal Big Three'
      : 'Personal Natal Chart';
  const sanitizedSynthesis = plate.bigThreeSynthesis
    ? {
        ...plate.bigThreeSynthesis,
        ...(plate.bigThreeSynthesis.solarSeason
          ? {
              solarSeason: (() => {
                const { transitingSunLongitude: _omitLon, ...restSeason } =
                  plate.bigThreeSynthesis!.solarSeason!;
                return restSeason;
              })(),
            }
          : {}),
        ...(plate.bigThreeSynthesis.personalSolarTransit
          ? {
              personalSolarTransit: (() => {
                const {
                  transitingSunLongitude: _omitSunLon,
                  natalTargetLongitude: _omitNatalLon,
                  ...restTransit
                } = plate.bigThreeSynthesis!.personalSolarTransit!;
                return restTransit;
              })(),
            }
          : {}),
      }
    : plate.bigThreeSynthesis;

  return {
    ...plate,
    sourceLabel: safeSourceLabel,
    bigThreeSynthesis: sanitizedSynthesis,
    inputSnapshot: null,
  };
}

function findSymbolicEntry(sign?: string | null) {
  if (!sign) return null;
  return SYMBOLIC_ZODIAC_TABLE.find((z) => z.sign === sign) || null;
}

export const defaultCelestialProvider: CelestialProvider = {
  calculateChart(input: CelestialInput): CalculatedChartData | null {
    const ephemeris = calculateAstronomicalEphemeris({
      birthDate: input.birthDate,
      birthTime: input.birthTime,
      utcOffset: input.utcOffset,
      utcOffsetMinutes: input.utcOffsetMinutes,
      latitude: input.latitude,
      longitude: input.longitude,
    });
    if (!ephemeris) return null;

    const sunEntry = findSymbolicEntry(ephemeris.sunSign);
    return {
      sunSign: ephemeris.sunSign,
      moonSign: ephemeris.moonSign,
      risingSign: ephemeris.risingSign,
      dominantElement: sunEntry ? sunEntry.element : null,
      dominantModality: sunEntry ? sunEntry.modality : null,
      solarLongitudeDeg: ephemeris.solarLongitudeDeg,
      lunarLongitudeDeg: ephemeris.lunarLongitudeDeg,
      ascendantLongitudeDeg: ephemeris.ascendantLongitudeDeg,
      lunarPhaseLabel: ephemeris.lunarPhaseLabel,
      calculatedDataSummary: ephemeris.astronomicalSummary,
      ephemeris,
    };
  },

  interpretChart(chart: CalculatedChartData): CanonicalAstrologicalInterpretation {
    const symbolic = this.interpretSymbolicPlacements(chart.ephemeris);
    return {
      rulingPlanet: symbolic.rulingPlanet ?? null,
      archetypalHouse: symbolic.archetypalHouse ?? null,
      classicalTemperament: symbolic.temperamentSummary || 'Unresolved solar cusp — symbolic temperament withheld',
      canonicalSymbolism: symbolic.canonicalSymbolism || '',
      materialAffinities: symbolic.materialAffinity,
    };
  },

  interpretSymbolicPlacements(
    ephemeris: AstronomicalEphemerisData,
    context?: { zineTitle?: string; zineTheme?: string; activeScryTags?: string[] }
  ): SymbolicCelestialInterpretation {
    const sunEntry = findSymbolicEntry(ephemeris.sunSign);
    if (!sunEntry || !ephemeris.sunSign) {
      return {
        rulingPlanet: null,
        archetypalHouse: null,
        dominantElement: null,
        dominantModality: null,
        temperamentSummary:
          'Symbolic interpretation withheld until exact birth time and UTC offset resolve the solar sign cusp.',
        canonicalSymbolism:
          'Because the apparent Sun crosses a zodiac sign boundary during the unverified time window, symbolic rulership and palette correspondences are not inferred.',
        scryThemeCrossover: undefined,
        materialAffinity: [],
        chromaticCalibration: [],
        symbolicBasis: [],
        symbolicDisclaimer: SYMBOLIC_DISCLAIMER,
      };
    }

    const moonEntry = findSymbolicEntry(ephemeris.moonSign);
    const risingEntry = findSymbolicEntry(ephemeris.risingSign);

    const symbolicBasis: string[] = [`${ephemeris.sunSign} Sun`];
    if (moonEntry && ephemeris.moonSign) symbolicBasis.push(`${ephemeris.moonSign} Moon`);
    if (risingEntry && ephemeris.risingSign) symbolicBasis.push(`${ephemeris.risingSign} Rising`);

    const pairingClauses: string[] = [];
    if (moonEntry && ephemeris.moonSign) {
      pairingClauses.push(`${ephemeris.moonSign} lunar interiority`);
    }
    if (risingEntry && ephemeris.risingSign) {
      pairingClauses.push(`${ephemeris.risingSign} horizon proportion`);
    }

    const pairingText =
      pairingClauses.length > 0
        ? ` paired with ${pairingClauses.join(' and ')}`
        : ' (lunar/ascendant symbolism omitted where astronomical inputs were not verified)';

    const canonicalSymbolism = `Symbolic reading anchored in the ${sunEntry.house}: ${ephemeris.sunSign} solar authority${pairingText} favors material honesty, measured shadow intervals, and structural permanence.`;

    const temperamentSummary = `${sunEntry.modality} ${sunEntry.element} symbolic register (${ephemeris.sunSign} Sun${
      ephemeris.moonSign ? ` · ${ephemeris.moonSign} Moon` : ''
    }${ephemeris.risingSign ? ` · ${ephemeris.risingSign} Rising` : ''}).`;

    const cleanTags = (context?.activeScryTags || [])
      .map((t) => t.trim())
      .filter(Boolean);
    const formattedTags = cleanTags.map((t) => (t.startsWith('#') ? t : `#${t}`)).join(', ');
    const titleLabel = context?.zineTitle?.trim() || 'this issue';

    const scryThemeCrossover = formattedTags
      ? `Editorial crossover for "${titleLabel}": aligning symbolic ${symbolicBasis.join(' / ')} correspondences with active tags (${formattedTags}).`
      : `Editorial crossover for "${titleLabel}": translating symbolic ${symbolicBasis.join(' / ')} correspondences into material and chromatic restraint.`;

    // Build 4 swatches strictly from verified placements (never from hashed/invented signs)
    const candidateSwatches: ChromaticSwatch[] = [...sunEntry.swatches];
    if (moonEntry) {
      candidateSwatches.splice(1, 0, moonEntry.swatches[0]);
    }
    if (risingEntry) {
      candidateSwatches.splice(2, 0, risingEntry.swatches[0]);
    }

    const seenHex = new Set<string>();
    const chromaticCalibration: ChromaticSwatch[] = [];
    for (const sw of candidateSwatches) {
      if (!seenHex.has(sw.hex)) {
        seenHex.add(sw.hex);
        chromaticCalibration.push({ ...sw });
      }
      if (chromaticCalibration.length === 4) break;
    }
    for (const sw of sunEntry.swatches) {
      if (chromaticCalibration.length === 4) break;
      if (!seenHex.has(sw.hex)) {
        seenHex.add(sw.hex);
        chromaticCalibration.push({ ...sw });
      }
    }

    const materialAffinity = Array.from(
      new Set([
        ...sunEntry.materials.slice(0, 2),
        ...(moonEntry ? [moonEntry.materials[0]] : []),
        ...(risingEntry ? [risingEntry.materials[0]] : []),
        ...sunEntry.materials,
      ])
    ).slice(0, 3);

    return {
      rulingPlanet: sunEntry.ruler,
      archetypalHouse: sunEntry.house,
      dominantElement: sunEntry.element,
      dominantModality: sunEntry.modality,
      temperamentSummary,
      canonicalSymbolism,
      scryThemeCrossover,
      materialAffinity,
      chromaticCalibration,
      symbolicBasis,
      symbolicDisclaimer: SYMBOLIC_DISCLAIMER,
    };
  },

  synthesizeCelestialPlate(
    input: CelestialInput,
    _profile?: UserProfile | null
  ): CelestialCalibrationPlate {
    // Strictly opt-in: never infer missing birth details or auto-import profile data
    if (input.isUserAuthorized === false) {
      return createUnauthorizedCelestialPlate(input.zineTitle, input.activeScryTags);
    }
    const rawBirthDate = input.birthDate?.trim() || '';
    if (!rawBirthDate) {
      if (input.isUserAuthorized === true) {
        const err = new Error(
          'A valid birthDate (YYYY-MM-DD) is required when authorizing Celestial calibration.'
        );
        (err as any).code = 'INVALID_CELESTIAL_INPUT';
        throw err;
      }
      return createUnauthorizedCelestialPlate(input.zineTitle, input.activeScryTags);
    }

    const ephemeris = calculateAstronomicalEphemeris({
      birthDate: rawBirthDate,
      birthTime: input.birthTime,
      utcOffset: input.utcOffset,
      utcOffsetMinutes: input.utcOffsetMinutes,
      latitude: input.latitude,
      longitude: input.longitude,
    });

    if (!ephemeris) {
      const err = new Error(
        'Celestial inputs could not be astronomically verified. Provide a valid Gregorian date (YYYY-MM-DD) and valid optional time (HH:MM), UTC offset (±HH:MM), and coordinates.'
      );
      (err as any).code = 'INVALID_CELESTIAL_INPUT';
      throw err;
    }

    const symbolic = this.interpretSymbolicPlacements(ephemeris, {
      zineTitle: input.zineTitle,
      zineTheme: input.zineTheme,
      activeScryTags: input.activeScryTags,
    });

    const parsedOffset = parseUtcOffsetMinutes(
      input.utcOffsetMinutes !== undefined && input.utcOffsetMinutes !== null
        ? input.utcOffsetMinutes
        : input.utcOffset
    );

    const bigThreeSynthesis = synthesizeInformedCosmicReading({
      sunSign: ephemeris.sunSign,
      moonSign: ephemeris.moonSign,
      risingSign: ephemeris.risingSign,
      lunarPhaseLabel: ephemeris.lunarPhaseLabel,
      zineTitle: input.zineTitle,
      activeScryTags: input.activeScryTags,
      sourceKind: 'personal_natal',
      ephemeris,
      situationContext: 'editorial',
    });

    return {
      id: `celestial_${Date.now()}`,
      title: 'Planetary Resonance & Chromatic Calibration',
      status: 'authorized',
      sourceKind: 'personal_natal',
      sourceLabel: 'Personal Natal Chart',
      enabled: true,
      isUserAuthorized: true,
      // Never silently publish personal celestial data unless explicitly opted in
      includedInPublication: Boolean(input.includedInPublication === true),
      sunSign: ephemeris.sunSign || '',
      moonSign: ephemeris.moonSign,
      risingSign: ephemeris.risingSign,
      dominantElement: symbolic.dominantElement || undefined,
      temperamentSummary: symbolic.temperamentSummary,
      astrologicalInsight: bigThreeSynthesis.creativeDirective,
      elementalPaletteBias: symbolic.chromaticCalibration.map((c) => c.hex),
      materialAffinity: symbolic.materialAffinity,
      narrativeMotif:
        symbolic.symbolicBasis.length > 0
          ? `Verified ${symbolic.symbolicBasis.join(' · ')} correspondence`
          : undefined,
      calculatedDataSummary: ephemeris.astronomicalSummary,
      canonicalSymbolism: symbolic.canonicalSymbolism,
      scryThemeCrossover: symbolic.scryThemeCrossover,
      activeScryTags: input.activeScryTags ? [...input.activeScryTags] : [],
      chromaticCalibration: symbolic.chromaticCalibration,
      astronomical: ephemeris,
      symbolic,
      bigThreeSynthesis,
      inputSnapshot: {
        birthDate: rawBirthDate,
        birthTime: ephemeris.verifiedInputs.birthTime ? input.birthTime!.trim() : null,
        utcOffsetMinutes: parsedOffset.provided ? parsedOffset.minutes : null,
        birthLocation: input.birthLocation?.trim() || null,
        latitude: typeof input.latitude === 'number' ? input.latitude : null,
        longitude: typeof input.longitude === 'number' ? input.longitude : null,
      },
    };
  },
};

export function synthesizeCelestialPlate(
  input: CelestialInput,
  profile?: UserProfile | null
): CelestialCalibrationPlate {
  return defaultCelestialProvider.synthesizeCelestialPlate(input, profile);
}

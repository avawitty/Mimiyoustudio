import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAstronomicalEphemeris,
  calculateCelestialProfile,
  computeJulianDay,
  normalizeDegrees,
} from './celestialLogic';
import {
  createUnauthorizedCelestialPlate,
  defaultCelestialProvider,
  isAuthorizedCelestialPlate,
  isPublishableCelestialPlate,
  sanitizeCelestialPlateForPublication,
  synthesizeCelestialPlate,
} from './celestialProvider';

test('Astronomical Reference 1: J2000.0 epoch (2000-01-01 12:00 UTC) matches USNO/JPL ephemeris', () => {
  const jd = computeJulianDay('2000-01-01', '12:00', 0);
  assert.equal(jd, 2451545.0);

  const eph = calculateAstronomicalEphemeris({
    birthDate: '2000-01-01',
    birthTime: '12:00',
    utcOffsetMinutes: 0,
    latitude: 51.4769, // Royal Observatory Greenwich
    longitude: 0.0,
  });

  assert.ok(eph);
  assert.equal(eph.exactInstantVerified, true);
  assert.equal(eph.julianDayUtc, 2451545.0);

  // JPL DE405 apparent solar longitude at J2000.0 is ~280.369° (10°22' Capricorn)
  assert.ok(
    Math.abs(eph.solarLongitudeDeg - 280.369) < 0.05,
    `Expected solarLongitudeDeg ~280.369°, got ${eph.solarLongitudeDeg}`
  );
  assert.equal(eph.sunSign, 'Capricorn');

  // JPL DE405 lunar ecliptic longitude at J2000.0 is ~223.32° (13°19' Scorpio)
  assert.ok(eph.lunarLongitudeDeg !== null);
  assert.ok(
    Math.abs(eph.lunarLongitudeDeg - 223.32) < 0.25,
    `Expected lunarLongitudeDeg ~223.32°, got ${eph.lunarLongitudeDeg}`
  );
  assert.equal(eph.moonSign, 'Scorpio');
  assert.ok(eph.lunarPhaseLabel?.includes('Waning Crescent'));

  // Greenwich Mean Sidereal Time at J2000.0 is 280.4606° (18h 41m 50.5s)
  assert.ok(eph.localSiderealTimeDeg !== null);
  assert.ok(Math.abs(eph.localSiderealTimeDeg - 280.4606) < 0.01);

  // Verify Ascendant (~24.28° Aries) lies strictly on the eastern horizon (altitude = 0°, sin(H) < 0)
  assert.ok(eph.ascendantLongitudeDeg !== null);
  assert.equal(eph.risingSign, 'Aries');
  const lam = (eph.ascendantLongitudeDeg * Math.PI) / 180;
  const eps = (23.4392911 * Math.PI) / 180;
  const lat = (51.4769 * Math.PI) / 180;
  const lst = (eph.localSiderealTimeDeg * Math.PI) / 180;
  const sinDec = Math.sin(eps) * Math.sin(lam);
  const dec = Math.asin(sinDec);
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const H = lst - ra;
  const sinAlt = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  assert.ok(Math.abs(sinAlt) < 1e-3, `Expected horizon altitude 0, got sin(alt)=${sinAlt}`);
  assert.ok(Math.sin(H) < 0, `Expected eastern rising horizon (sin(H) < 0), got ${Math.sin(H)}`);
});

test('Astronomical Reference 2: 2024 Equinoxes and Solstices match 0°, 90°, 180°, 270° within 0.05°', () => {
  // 2024 Vernal Equinox: 2024-03-20 03:06 UTC -> 0° Aries
  const vernal = calculateAstronomicalEphemeris({
    birthDate: '2024-03-20',
    birthTime: '03:06',
    utcOffset: 'UTC',
  });
  assert.ok(vernal);
  const vernalDist = Math.min(vernal.solarLongitudeDeg, 360 - vernal.solarLongitudeDeg);
  assert.ok(vernalDist < 0.05, `Expected ~0° at vernal equinox, got ${vernal.solarLongitudeDeg}`);

  // 2024 Summer Solstice: 2024-06-20 20:51 UTC -> 90° Cancer
  const summer = calculateAstronomicalEphemeris({
    birthDate: '2024-06-20',
    birthTime: '20:51',
    utcOffset: '+00:00',
  });
  assert.ok(summer);
  assert.ok(
    Math.abs(summer.solarLongitudeDeg - 90.0) < 0.05,
    `Expected ~90° at summer solstice, got ${summer.solarLongitudeDeg}`
  );
  assert.equal(summer.sunSign, 'Cancer');

  // 2024 Autumnal Equinox: 2024-09-22 12:44 UTC -> 180° Libra
  const autumn = calculateAstronomicalEphemeris({
    birthDate: '2024-09-22',
    birthTime: '12:44',
    utcOffsetMinutes: 0,
  });
  assert.ok(autumn);
  assert.ok(
    Math.abs(autumn.solarLongitudeDeg - 180.0) < 0.05,
    `Expected ~180° at autumnal equinox, got ${autumn.solarLongitudeDeg}`
  );
  assert.equal(autumn.sunSign, 'Libra');

  // 2024 Winter Solstice: 2024-12-21 09:20 UTC -> 270° Capricorn
  const winter = calculateAstronomicalEphemeris({
    birthDate: '2024-12-21',
    birthTime: '09:20',
    utcOffsetMinutes: 0,
  });
  assert.ok(winter);
  assert.ok(
    Math.abs(winter.solarLongitudeDeg - 270.0) < 0.05,
    `Expected ~270° at winter solstice, got ${winter.solarLongitudeDeg}`
  );
  assert.equal(winter.sunSign, 'Capricorn');
});

test('Astronomical Reference 3: Local timezone rollover and Southern/Western hemisphere Ascendant', () => {
  // 2024-03-19 23:30 in New York (EDT, UTC-04:00) is 2024-03-20 03:30 UTC (after Vernal Equinox -> Aries!)
  const nyEquinox = calculateAstronomicalEphemeris({
    birthDate: '2024-03-19',
    birthTime: '23:30',
    utcOffset: '-04:00',
    latitude: 40.7128,
    longitude: -74.006,
  });
  assert.ok(nyEquinox);
  assert.equal(nyEquinox.sunSign, 'Aries');
  assert.ok(nyEquinox.ascendantLongitudeDeg !== null);
  assert.ok(nyEquinox.risingSign !== null);

  // Verify horizon geometry for New York
  const lam = (nyEquinox.ascendantLongitudeDeg! * Math.PI) / 180;
  const eps = (23.436 * Math.PI) / 180;
  const lat = (40.7128 * Math.PI) / 180;
  const lst = (normalizeDegrees(nyEquinox.localSiderealTimeDeg!) * Math.PI) / 180;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const H = lst - ra;
  const sinAlt = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  assert.ok(Math.abs(sinAlt) < 1e-3);
  assert.ok(Math.sin(H) < 0);
});

test('Input verification: rejects invalid dates, malformed times/offsets, and omits unverified measurements', () => {
  assert.equal(computeJulianDay('2026-02-31'), null);
  assert.equal(computeJulianDay('2025-02-29'), null); // 2025 is not a leap year
  assert.ok(computeJulianDay('2024-02-29') !== null); // 2024 is a leap year
  assert.equal(computeJulianDay('2000-01-01', '25:00', 0), null);
  assert.equal(computeJulianDay('2000-01-01', '12:00', '+19:00'), null);
  assert.equal(
    calculateAstronomicalEphemeris({ birthDate: '2000-01-01', latitude: 95, longitude: 0 }),
    null
  );

  // Partial data 1: Date only on non-cusp solar day where Moon stays in Scorpio across global date envelope
  const dateOnlyBoundedMoon = calculateAstronomicalEphemeris({
    birthDate: '2000-01-01',
  });
  assert.ok(dateOnlyBoundedMoon);
  assert.equal(dateOnlyBoundedMoon.exactInstantVerified, false);
  assert.equal(dateOnlyBoundedMoon.sunSign, 'Capricorn');
  assert.equal(dateOnlyBoundedMoon.lunarLongitudeDeg, null); // exact degree omitted
  assert.equal(dateOnlyBoundedMoon.moonSign, 'Scorpio'); // bounded across window
  assert.equal(dateOnlyBoundedMoon.risingSign, null);
  assert.equal(dateOnlyBoundedMoon.ascendantLongitudeDeg, null);

  // Partial data 2: Date only when Moon crosses a sign boundary (1999-11-05 crosses Virgo/Libra)
  const dateOnlyMoonCusp = calculateAstronomicalEphemeris({
    birthDate: '1999-11-05',
  });
  assert.ok(dateOnlyMoonCusp);
  assert.equal(dateOnlyMoonCusp.sunSign, 'Scorpio');
  assert.equal(dateOnlyMoonCusp.moonSign, null);
  assert.ok(dateOnlyMoonCusp.moonCuspCandidates && dateOnlyMoonCusp.moonCuspCandidates.length === 2);
  assert.equal(dateOnlyMoonCusp.risingSign, null);

  // Partial data 3: Date only on Solar Equinox cusp (2024-03-20 crosses Pisces/Aries)
  const dateOnlySolarCusp = calculateAstronomicalEphemeris({
    birthDate: '2024-03-20',
  });
  assert.ok(dateOnlySolarCusp);
  assert.equal(dateOnlySolarCusp.sunSign, null);
  assert.deepEqual(dateOnlySolarCusp.sunCuspCandidates, ['Pisces', 'Aries']);

  // Partial data 4: Birth time + city string WITHOUT UTC offset or numeric coordinates -> Rising MUST be null
  const cityStringOnly = calculateCelestialProfile({
    birthDate: '1999-11-05',
    birthTime: '14:30',
    birthLocation: 'Paris, France',
  });
  assert.ok(cityStringOnly);
  assert.equal(cityStringOnly.risingSign, null);
  assert.equal(cityStringOnly.mercurySign, undefined);
  assert.equal(cityStringOnly.venusSign, undefined);
  assert.equal(cityStringOnly.marsSign, undefined);

  // Partial data 5: Polar latitude (>= 66.5°) -> Solar & Lunar verified, Ascendant omitted
  const polar = calculateAstronomicalEphemeris({
    birthDate: '2000-01-01',
    birthTime: '12:00',
    utcOffsetMinutes: 0,
    latitude: 78.2232, // Svalbard
    longitude: 15.6267,
  });
  assert.ok(polar);
  assert.equal(polar.sunSign, 'Capricorn');
  assert.equal(polar.moonSign, 'Scorpio');
  assert.equal(polar.risingSign, null);
});

test('Separation of astronomical calculations vs symbolic interpretation & zero hash variation', () => {
  // Changing zineTitle or activeScryTags NEVER alters astronomical measurements
  const plateA = synthesizeCelestialPlate({
    isUserAuthorized: true,
    birthDate: '2000-01-01',
    birthTime: '12:00',
    utcOffsetMinutes: 0,
    latitude: 51.4769,
    longitude: 0,
    zineTitle: 'First Issue Title',
    activeScryTags: ['Alpha'],
  });
  const plateB = synthesizeCelestialPlate({
    isUserAuthorized: true,
    birthDate: '2000-01-01',
    birthTime: '12:00',
    utcOffsetMinutes: 0,
    latitude: 51.4769,
    longitude: 0,
    zineTitle: 'Completely Different Issue Title',
    activeScryTags: ['Omega', 'Brutalism'],
  });

  assert.equal(plateA.includedInPublication, false); // never published by default
  assert.equal(plateA.sunSign, 'Capricorn');
  assert.equal(plateA.moonSign, 'Scorpio');
  assert.equal(plateA.risingSign, 'Aries');
  assert.deepEqual(plateA.astronomical, plateB.astronomical);
  assert.ok(plateA.symbolic?.symbolicDisclaimer.includes('distinct from physical astronomical'));

  // Unauthorized default plate contains zero fabricated signs or dates
  const unauth = createUnauthorizedCelestialPlate('Any Title');
  assert.equal(isAuthorizedCelestialPlate(unauth), false);
  assert.equal(isPublishableCelestialPlate(unauth), false);
  assert.equal(unauth.sunSign, '');
  assert.equal(unauth.moonSign, null);
  assert.equal(unauth.risingSign, null);
  assert.equal(unauth.includedInPublication, false);

  // Publication sanitizer strips un-published plates and redacts inputSnapshot on published plates
  assert.equal(isAuthorizedCelestialPlate(sanitizeCelestialPlateForPublication(plateA)), false);
  const pubPlate = synthesizeCelestialPlate({
    isUserAuthorized: true,
    includedInPublication: true,
    birthDate: '2000-01-01',
    birthTime: '12:00',
    utcOffsetMinutes: 0,
    birthLocation: 'Private Hospital Room',
    latitude: 51.4769,
    longitude: 0,
  });
  const sanitized = sanitizeCelestialPlateForPublication(pubPlate);
  assert.equal(isPublishableCelestialPlate(sanitized), true);
  assert.equal(sanitized.inputSnapshot, null);
  assert.equal(JSON.stringify(sanitized).includes('Private Hospital Room'), false);
  assert.equal(JSON.stringify(sanitized).includes('2000-01-01'), false);

  // Missing birthDate without authorization returns unauthorized stub instead of Scorpio
  const noInput = defaultCelestialProvider.synthesizeCelestialPlate({});
  assert.equal(isAuthorizedCelestialPlate(noInput), false);
  assert.equal(noInput.sunSign, '');
});

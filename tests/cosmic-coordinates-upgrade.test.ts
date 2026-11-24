import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatUtcOffsetMinutes,
  resolveUtcOffsetMinutesForDate,
  searchLocalBirthLocations,
} from '../src/utils/birthLocationSearch';
import {
  buildIssueCreationCelestialPlate,
  buildLiveSkyTransitReading,
  buildManualCelestialProfile,
  buildZinePlateFromPersonalProfile,
  hasConfiguredCelestialProfile,
  synthesizeInformedCosmicReading,
} from '../src/utils/celestialReadingEngine';
import { calculateCelestialProfile } from '../src/utils/celestialLogic';
import {
  isAuthorizedCelestialPlate,
  isPublishableCelestialPlate,
  sanitizeCelestialPlateForPublication,
} from '../src/utils/celestialProvider';

test('Birth location search resolves major cities and date-aware DST UTC offsets', () => {
  const nyMatches = searchLocalBirthLocations('New York');
  assert.ok(nyMatches.length >= 1);
  const nyc = nyMatches[0];
  assert.equal(nyc.city, 'New York');
  assert.equal(nyc.timezone, 'America/New_York');

  // Summer EDT (-240) vs Winter EST (-300)
  const summerOffset = resolveUtcOffsetMinutesForDate('America/New_York', '1994-07-15', '14:30');
  const winterOffset = resolveUtcOffsetMinutesForDate('America/New_York', '1994-01-15', '14:30');
  assert.equal(summerOffset, -240);
  assert.equal(winterOffset, -300);
  assert.equal(formatUtcOffsetMinutes(summerOffset), 'UTC-04:00');
  assert.equal(formatUtcOffsetMinutes(winterOffset), 'UTC-05:00');

  // Using resolved city coordinates + DST offset unlocks full Sun, Moon & Rising
  const fullProfile = calculateCelestialProfile({
    birthDate: '1994-07-15',
    birthTime: '14:30',
    utcOffsetMinutes: summerOffset,
    timezone: nyc.timezone,
    birthLocation: nyc.label,
    latitude: nyc.latitude,
    longitude: nyc.longitude,
  });
  assert.ok(fullProfile);
  assert.equal(fullProfile.sunSign, 'Cancer');
  assert.ok(fullProfile.moonSign, 'Moon sign should resolve with birth time & timezone');
  assert.ok(fullProfile.risingSign, 'Rising sign should resolve with city lat/lon & timezone');
});

test('Manual Sun, Moon, Rising profile works cleanly without birth time or location', () => {
  const manual = buildManualCelestialProfile({
    sunSign: 'Scorpio',
    moonSign: 'Pisces',
    risingSign: 'Libra',
    hideOnShareByDefault: true,
  });
  assert.ok(manual);
  assert.equal(manual.inputMode, 'manual_big_three');
  assert.equal(manual.birthDate, '');
  assert.equal(manual.sunSign, 'Scorpio');
  assert.equal(manual.moonSign, 'Pisces');
  assert.equal(manual.risingSign, 'Libra');
  assert.equal(hasConfiguredCelestialProfile(manual), true);

  const zinePlate = buildZinePlateFromPersonalProfile(manual, {
    zineTitle: 'Velvet Geometry',
    activeScryTags: ['Brutalism'],
  });
  assert.equal(isAuthorizedCelestialPlate(zinePlate), true);
  // Respects user's hideOnShareByDefault preference
  assert.equal(zinePlate.includedInPublication, false);
  assert.equal(isPublishableCelestialPlate(zinePlate), false);
  assert.ok(zinePlate.bigThreeSynthesis?.creativeDirective.includes('Velvet Geometry'));
});

test('Automatic Issue Creation Chart computes from zine creation timestamp and respects hide-on-share toggle', () => {
  const createdMs = Date.UTC(2025, 9, 24, 18, 0, 0); // Oct 24, 2025 18:00 UTC -> Scorpio Sun
  const plate = buildIssueCreationCelestialPlate({
    createdAtMs: createdMs,
    zineTitle: 'Salt & Basalt',
    zineArchetype: 'Archival Minimalist',
    includedInPublication: true,
  });

  assert.equal(plate.sourceKind, 'issue_creation_chart');
  assert.equal(plate.sunSign, 'Scorpio');
  assert.ok(plate.moonSign, 'Creation timestamp should resolve an accurate Moon sign');
  assert.ok(plate.sourceLabel?.includes('Issue Creation Chart'));
  assert.ok(plate.bigThreeSynthesis?.creativeDirective.includes('Salt & Basalt'));
  assert.equal(isPublishableCelestialPlate(plate), true);

  // Toggling hide-on-share strips the plate from public/shared sanitization
  const hiddenPlate = { ...plate, includedInPublication: false };
  const sanitizedHidden = sanitizeCelestialPlateForPublication(hiddenPlate);
  assert.equal(isPublishableCelestialPlate(sanitizedHidden), false);
  assert.equal(sanitizedHidden.sunSign, '');
});

test('Informed Big Three reading differentiates elemental harmony vs three-element triad and live sky transit works', () => {
  const triad = synthesizeInformedCosmicReading({
    sunSign: 'Capricorn',
    moonSign: 'Pisces',
    risingSign: 'Aquarius',
    lunarPhaseLabel: 'Waxing Crescent',
    zineTitle: 'Nocturne Index',
  });
  assert.equal(triad.headline, 'Capricorn Sun · Pisces Moon · Aquarius Rising');
  assert.ok(triad.interplay.includes('Earth'));
  assert.ok(triad.interplay.includes('Water'));
  assert.ok(triad.interplay.includes('Air'));
  assert.ok(triad.lunarPhaseNote?.includes('Waxing Crescent'));

  const liveSky = buildLiveSkyTransitReading(Date.UTC(2026, 2, 22, 12, 0, 0));
  assert.equal(liveSky.sunSign, 'Aries');
  assert.ok(liveSky.moonSign);
  assert.ok(liveSky.synthesis.interplay.length > 40);
});

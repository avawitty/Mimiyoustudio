import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ASTROLOGY_REFERENCE_ID,
  ASTROLOGY_REFERENCE_JSONLD,
  ASTROLOGY_REFERENCE_URL,
  buildAstrologyPromptReferenceBlock,
  composeBigThreeSituationReading,
  computePersonalSolarTransitContact,
  computeShortestAngularSeparation,
  computeSolarSeasonNote,
  getAspectReferences,
  getHouseReference,
  getPlacementReference,
  getPointReference,
  getRuleReference,
  getSignReference,
  resolveSuppliedBigThreePlacements,
  validateAstrologyReferenceGraph,
} from '../src/data/astrologyReadingReference';
import {
  buildManualCelestialProfile,
  buildZinePlateFromPersonalProfile,
  synthesizeInformedCosmicReading,
} from '../src/utils/celestialReadingEngine';
import { sanitizeCelestialPlateForPublication } from '../src/utils/celestialProvider';
import { calculateAstronomicalEphemeris } from '../src/utils/celestialLogic';

test('JSON-LD dataset matches public/mimi-astrology-reading-reference.jsonld and resolves every internal @id', () => {
  const publicPath = path.resolve(process.cwd(), 'public/mimi-astrology-reading-reference.jsonld');
  const rawPublic = JSON.parse(fs.readFileSync(publicPath, 'utf8'));
  assert.deepEqual(rawPublic, ASTROLOGY_REFERENCE_JSONLD);

  const report = validateAstrologyReferenceGraph();
  assert.equal(report.valid, true, `Broken refs: ${report.brokenReferences.join(', ')}`);
  assert.equal(report.brokenReferences.length, 0);
  assert.equal(report.missingBigThreePlacements.length, 0);
  assert.equal(report.pointsCount, 14);
  assert.equal(report.elementsCount, 4);
  assert.equal(report.modalitiesCount, 3);
  assert.equal(report.signsCount, 12);
  assert.equal(report.placementsCount, 36);
  assert.equal(report.housesCount, 12);
  assert.equal(report.aspectsCount, 5);
  assert.equal(report.rulesCount, 10);

  // Spot-check points, signs, houses, aspects, and rules
  assert.equal(
    getPointReference('Rising')?.roleQuestion,
    'What is your first move in an unfamiliar setting?'
  );
  assert.equal(
    getPointReference('Sun')?.roleQuestion,
    'What feels worth choosing or putting your name on?'
  );
  assert.equal(
    getPointReference('Moon')?.roleQuestion,
    'What helps you feel settled enough to respond honestly?'
  );
  assert.equal(getSignReference('Libra')?.traditionalRuler, 'Venus');
  assert.equal(getHouseReference(7)?.description, 'Partnerships and one-to-one agreements');
  assert.equal(getAspectReferences().length, 5);
  assert.ok(getRuleReference('m:rule-deduplicate')?.description.includes('Canonicalize Rising'));
});

test('Double-sign reading (Libra Rising, Libra Sun, Taurus Moon) separates roles, deduplicates same-point entries, and provides traceable Why-this-reading metadata', () => {
  const resolved = resolveSuppliedBigThreePlacements({
    placements: [
      { point: 'Rising', sign: 'Libra', source: 'user_entry' },
      { point: 'Ascendant', sign: 'Libra', source: 'user_entry' }, // duplicate point+sign should deduplicate
      { point: 'Sun', sign: 'Libra', source: 'user_entry' },
      { point: 'Moon', sign: 'Taurus', source: 'user_entry' },
    ],
  });

  assert.equal(resolved.deduplicatedCount, 1);
  assert.equal(resolved.placements.length, 3);
  assert.equal(resolved.rising?.placement.placementId, 'm:asc-libra');
  assert.equal(resolved.sun?.placement.placementId, 'm:sun-libra');
  assert.equal(resolved.moon?.placement.placementId, 'm:moon-taurus');
  assert.equal(resolved.sharedSigns.length, 1);
  assert.equal(resolved.sharedSigns[0].signName, 'Libra');
  assert.deepEqual(resolved.sharedSigns[0].pointSlugs, ['asc', 'sun']);

  const composed = composeBigThreeSituationReading({
    risingSign: 'Libra',
    sunSign: 'Libra',
    moonSign: 'Taurus',
    source: 'user_entry',
  });

  // 2–4 sentences in one everyday situation
  const sentenceCount = composed.situationalReading
    .split(/(?<=[.!?])\s+/)
    .filter((s) => s.trim().length > 0).length;
  assert.ok(sentenceCount >= 2 && sentenceCount <= 4, `Expected 2-4 sentences, got ${sentenceCount}`);

  // Tentative language and distinct role jobs (worked editorial meeting example)
  assert.match(composed.situationalReading, /\b(might|may|could)\b/i);
  assert.ok(composed.reflectionQuestion.endsWith('?'));
  assert.equal(composed.whyThisReading.referenceId, ASTROLOGY_REFERENCE_ID);
  assert.equal(composed.whyThisReading.referenceUrl, ASTROLOGY_REFERENCE_URL);
  assert.equal(composed.whyThisReading.entries.length, 3);
  assert.deepEqual(
    composed.whyThisReading.entries.map((e) => e.placementId),
    ['m:asc-libra', 'm:sun-libra', 'm:moon-taurus']
  );
  assert.equal(composed.whyThisReading.sharedSignNotes.length, 1);
});

test('Partial Big Three inputs (1 or 2 placements) compose cleanly without inventing missing signs', () => {
  const onePlacement = composeBigThreeSituationReading({
    sunSign: 'Scorpio',
    source: 'user_entry',
  });
  assert.equal(onePlacement.whyThisReading.entries.length, 1);
  assert.equal(onePlacement.whyThisReading.entries[0].placementId, 'm:sun-scorpio');
  assert.ok(onePlacement.situationalReading.length > 30);

  const twoPlacements = composeBigThreeSituationReading({
    risingSign: 'Virgo',
    moonSign: 'Pisces',
    source: 'user_entry',
  });
  assert.equal(twoPlacements.whyThisReading.entries.length, 2);
  assert.deepEqual(
    twoPlacements.whyThisReading.entries.map((e) => e.placementId),
    ['m:asc-virgo', 'm:moon-pisces']
  );
});

test('Solar season (m:rule-season) and personal solar transit (m:rule-transit) enforce separate data requirements and exact orb arithmetic', () => {
  // Tier 1: Solar season requires dated Sun position and saves all required fields
  const season = computeSolarSeasonNote({
    date: new Date('2026-08-08T12:00:00.000Z'),
  });
  assert.equal(season.zodiac, 'tropical');
  assert.equal(season.transitingSunSign, 'Leo');
  assert.ok(season.transitInstantUtc.startsWith('2026-08-08'));
  assert.ok(season.ephemerisSource.length > 0);
  assert.ok(season.seasonalNote.includes('Leo'));

  // Exact orb math matching m:solar-example arithmetic (135.5° vs 45° -> 90.5° separation -> 0.5° square orb)
  assert.equal(computeShortestAngularSeparation(135.5, 45), 90.5);
  const contact = computePersonalSolarTransitContact({
    transitInstantUtc: '2026-08-08T12:00:00.000Z',
    transitingSunLongitude: 135.5,
    natalLongitudes: { moon: 45 },
    orbLimitDegrees: 1,
  });
  assert.ok(contact);
  assert.equal(contact.natalTarget, 'moon');
  assert.equal(contact.natalTargetId, 'm:moon');
  assert.equal(contact.aspect, 'Square');
  assert.equal(contact.aspectId, 'm:square');
  assert.equal(contact.orbDegrees, 0.5);
  assert.equal(contact.orbLimitDegrees, 1);
  assert.equal(contact.zodiac, 'tropical');
  assert.equal(contact.referenceFrame, 'geocentric');
  assert.ok(contact.summary.includes('within half a degree of a square to your natal Moon'));

  // Refuses contacts outside orb limit (> 1°)
  const outOfOrb = computePersonalSolarTransitContact({
    transitInstantUtc: '2026-08-08T12:00:00.000Z',
    transitingSunLongitude: 137.2,
    natalLongitudes: { moon: 45 },
    orbLimitDegrees: 1,
  });
  assert.equal(outOfOrb, null);

  // Refuses sign-only inputs (no natal longitudes)
  const signOnly = computePersonalSolarTransitContact({
    transitInstantUtc: '2026-08-08T12:00:00.000Z',
    transitingSunLongitude: 135.5,
    natalLongitudes: {},
    orbLimitDegrees: 1,
  });
  assert.equal(signOnly, null);
});

test('Sign-only synthesis obeys m:rule-natal-aspect (no fabricated degree aspects) and preserves publication PII redaction', () => {
  const manualProfile = buildManualCelestialProfile({
    sunSign: 'Libra',
    moonSign: 'Taurus',
    risingSign: 'Libra',
    hideOnShareByDefault: false,
  });
  assert.ok(manualProfile);

  const plate = buildZinePlateFromPersonalProfile(manualProfile, {
    zineTitle: 'Paper & Light',
    includedInPublication: true,
  });

  assert.ok(plate.bigThreeSynthesis?.situationalReading);
  assert.ok(plate.bigThreeSynthesis?.whyThisReading?.entries.length === 3);
  assert.equal(plate.bigThreeSynthesis?.personalSolarTransit, null);
  // Must not fabricate "(0°)" or "(90°)" degree-based aspects on sign-only manual profile
  assert.doesNotMatch(plate.bigThreeSynthesis?.aspectualTension || '', /\(\d+°\)/);

  // Prompt reference block includes placement IDs and double-sign note
  const promptBlock = buildAstrologyPromptReferenceBlock({
    sunSign: 'Libra',
    moonSign: 'Taurus',
    risingSign: 'Libra',
    source: 'user_entry',
  });
  assert.ok(promptBlock.includes('m:asc-libra'));
  assert.ok(promptBlock.includes('m:sun-libra'));
  assert.ok(promptBlock.includes('m:moon-taurus'));
  assert.ok(promptBlock.includes('Double-sign deduplication rule'));

  // Publication sanitization strips birth PII while preserving traceable synthesis when opted in
  const ephemeris = calculateAstronomicalEphemeris({
    birthDate: '1990-05-05',
    birthTime: '14:30',
    utcOffsetMinutes: 0,
    latitude: 40.7128,
    longitude: -74.006,
  });
  assert.ok(ephemeris);
  const natalSynthesis = synthesizeInformedCosmicReading({
    sunSign: ephemeris.sunSign,
    moonSign: ephemeris.moonSign,
    risingSign: ephemeris.risingSign,
    sourceKind: 'personal_natal',
    ephemeris,
  });
  assert.ok(natalSynthesis.whyThisReading?.entries.length === 3);

  const sanitized = sanitizeCelestialPlateForPublication({
    ...plate,
    inputSnapshot: {
      birthDate: '1990-05-05',
      birthTime: '14:30',
      birthLocation: 'New York, NY',
      latitude: 40.7128,
      longitude: -74.006,
    },
  });
  assert.equal(sanitized?.inputSnapshot, null);
  assert.equal(sanitized?.bigThreeSynthesis?.solarSeason?.transitingSunLongitude, undefined);
  assert.ok(sanitized?.bigThreeSynthesis?.situationalReading);
  assert.ok(sanitized?.bigThreeSynthesis?.whyThisReading?.entries.length === 3);
});

test('Shared publication encoding strips transitingSunLongitude and natalTargetLongitude so Firestore containsNoCelestialPiiMarkers always passes', async () => {
  const {
    encodePublicationManifest,
    FIRESTORE_CELESTIAL_PII_RULE_REGEX,
  } = await import('../src/utils/publicationManifestCodec');
  const { projectPublicAperture } = await import('../src/utils/publicAperture');

  const contact = computePersonalSolarTransitContact({
    transitInstantUtc: '2026-08-08T12:00:00.000Z',
    transitingSunLongitude: 135.5,
    natalLongitudes: { moon: 45 },
    orbLimitDegrees: 1,
  });
  assert.ok(contact);

  const manualProfile = buildManualCelestialProfile({
    sunSign: 'Libra',
    moonSign: 'Taurus',
    risingSign: 'Libra',
    hideOnShareByDefault: false,
  });
  assert.ok(manualProfile);

  const plate = buildZinePlateFromPersonalProfile(manualProfile, {
    zineTitle: 'Pedigree in the Machine',
    includedInPublication: true,
  });
  if (plate.bigThreeSynthesis) {
    plate.bigThreeSynthesis.personalSolarTransit = contact;
  }

  const fakeZine: any = {
    id: 'zine_pedigree_test_01',
    userId: 'user_test_01',
    userHandle: 'curator',
    title: 'Pedigree in the Machine',
    subtitle: 'An Older Sister Study',
    tone: 'Academic',
    timestamp: Date.now(),
    likes: 0,
    visibility: 'unlisted',
    isPublic: false,
    content: {
      title: 'Pedigree in the Machine',
      oracular_mirror: 'A quiet frame.',
      expanded_reflection: 'Extended prose.',
      celestialCalibration: plate,
      pages: [],
    },
  };

  const projected = projectPublicAperture(fakeZine, { visibility: 'unlisted' }).zine;
  const encoded = await encodePublicationManifest(projected, 1);

  assert.equal(
    FIRESTORE_CELESTIAL_PII_RULE_REGEX.test(encoded.payloadJson),
    false,
    `Encoded payloadJson matched Firestore PII regex: ${encoded.payloadJson.match(FIRESTORE_CELESTIAL_PII_RULE_REGEX)?.[0]}`
  );
  // Seasonal prose and situational reading still survive intact
  assert.ok(encoded.payloadJson.includes('situationalReading'));
  assert.ok(encoded.payloadJson.includes('seasonalNote'));
});

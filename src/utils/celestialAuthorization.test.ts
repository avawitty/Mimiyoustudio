import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createPublicationFixtureServer as createMimiServer, publishFixture } from '../../tests/publication-fixtures';
import { buildDefaultCelestialPlate, buildFallbackZine } from './zineLogic';
import { calculateCelestialProfile } from './celestialLogic';
import {
  isAuthorizedCelestialPlate,
  isPublishableCelestialPlate,
} from './celestialProvider';
import { buildEditionManifestFromZine } from '../services/localArchive';
import { buildPublicIdentityManifest } from './identityManifests';
import type { UserProfile, ZineMetadata } from '../types';

test('Phase 0A-2: New generations are strictly opt-in even when UserProfile has a saved CelestialProfile', () => {
  const savedProfileCelestial = calculateCelestialProfile({
    birthDate: '1990-07-28',
    birthTime: '09:30',
    utcOffsetMinutes: 120,
    latitude: 45.4642,
    longitude: 9.19,
    enabled: true,
    isUserAuthorized: true,
  });
  assert.ok(savedProfileCelestial);
  assert.equal(savedProfileCelestial.sunSign, 'Leo');

  const profile: UserProfile = {
    uid: 'user_optin_01',
    handle: 'curator_optin',
    processingMode: 'movie',
    currentSeason: 'blooming',
    coreNeed: 'truth',
    createdAt: Date.now(),
    celestialProfile: savedProfileCelestial,
  };

  // New zine default MUST NOT auto-authorize from profile
  const newIssuePlate = buildDefaultCelestialPlate(profile, 'The Silent Loggia');
  assert.equal(newIssuePlate.enabled, false);
  assert.equal(newIssuePlate.isUserAuthorized, false);
  assert.equal(newIssuePlate.includedInPublication, false);
  assert.equal(newIssuePlate.sunSign, '');
  assert.equal(isAuthorizedCelestialPlate(newIssuePlate), false);

  const fallbackIssue = buildFallbackZine(
    'Travertine shadow study at noon',
    'Chic',
    profile.handle
  );
  assert.ok(fallbackIssue.celestialCalibration);
  assert.equal(fallbackIssue.celestialCalibration.isUserAuthorized, false);
  assert.equal(fallbackIssue.celestialCalibration.includedInPublication, false);
  assert.equal(fallbackIssue.celestialCalibration.sunSign, '');
});

test('Phase 0A-2: Legacy saved zines with explicitly authorized Celestial content are preserved without fabricating omitted signs or auto-authorizing new issues', () => {
  const legacyZine: ZineMetadata = {
    id: 'zine_legacy_authorized_01',
    userId: 'user_legacy_01',
    userHandle: 'legacy_editor',
    title: 'Winter Observatory',
    tone: 'Chic',
    timestamp: 1700000000000,
    likes: 4,
    isPublic: true,
    content: {
      ...buildFallbackZine('Observatory study', 'Chic', 'legacy_editor'),
      celestialCalibration: {
        id: 'cel_legacy_01',
        title: 'Planetary Resonance & Chromatic Calibration',
        enabled: true,
        isUserAuthorized: true,
        includedInPublication: true,
        sunSign: 'Aquarius',
        moonSign: 'Taurus',
        risingSign: null,
        dominantElement: 'Air',
        elementalPaletteBias: ['#0F172A', '#E2E8F0'],
        materialAffinity: ['Frosted Fluted Glass'],
        temperamentSummary: 'Fixed Air architectural clarity.',
      },
    },
  };

  assert.equal(isAuthorizedCelestialPlate(legacyZine.content.celestialCalibration), true);
  assert.equal(isPublishableCelestialPlate(legacyZine.content.celestialCalibration), true);

  const manifest = buildEditionManifestFromZine(legacyZine, 'public');
  const celPlate = manifest.plates.find((p) => p.plateCode.includes('CELESTIAL'));
  assert.ok(celPlate, 'Legacy authorized & published zine must retain its Celestial plate');
  assert.equal(celPlate.headline, 'Aquarius Sun · Taurus Moon');
  assert.equal(
    celPlate.headline.includes('Capricorn'),
    false,
    'Must not fabricate Capricorn Rising when legacy risingSign is null'
  );

  // Subsequent new zine remains unauthorized by default
  const subsequentNew = buildFallbackZine('Next independent issue', 'Chic', 'legacy_editor');
  assert.equal(isAuthorizedCelestialPlate(subsequentNew.celestialCalibration), false);
});

test('Phase 0A-2: PublicIdentityManifest omits sunSign when CelestialProfile is null, disabled, or Off', () => {
  const baseProfile: UserProfile = {
    uid: 'user_privacy_01',
    handle: 'privacy_subject',
    processingMode: 'movie',
    currentSeason: 'frozen',
    coreNeed: 'silence',
    createdAt: Date.now(),
    celestialProfile: null,
  };
  assert.equal(buildPublicIdentityManifest(baseProfile).sunSign, undefined);

  const disabledCelestial = calculateCelestialProfile({
    birthDate: '1995-05-10',
    enabled: false,
  });
  assert.equal(
    buildPublicIdentityManifest({ ...baseProfile, celestialProfile: disabledCelestial }).sunSign,
    undefined
  );

  const offStrengthCelestial = calculateCelestialProfile({
    birthDate: '1995-05-10',
    enabled: true,
    influenceStrength: 'Off',
  });
  assert.equal(
    buildPublicIdentityManifest({ ...baseProfile, celestialProfile: offStrengthCelestial }).sunSign,
    undefined
  );
});

test('Phase 0A-2: /api/celestial/calibrate validates inputs/authorization and /api/publications/publish enforces publication opt-in + PII redaction', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-celestial-auth-'));
  const storePath = path.join(tmpDir, 'publications.json');
  const httpServer = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: storePath,
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const port = (httpServer.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Missing authorization or missing birthDate -> 400
    const missingRes = await fetch(`${baseUrl}/api/celestial/calibrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: {} }),
    });
    assert.equal(missingRes.status, 400);

    // 2. Invalid calendar date -> 400
    const badDateRes = await fetch(`${baseUrl}/api/celestial/calibrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { isUserAuthorized: true, birthDate: '2026-02-31' },
      }),
    });
    assert.equal(badDateRes.status, 400);

    // 3. Valid authorized partial input -> 200, includedInPublication defaults to false
    const authRes = await fetch(`${baseUrl}/api/celestial/calibrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: {
          isUserAuthorized: true,
          birthDate: '2000-01-01',
          birthLocation: 'Secret Birthplace Note',
        },
      }),
    });
    assert.equal(authRes.status, 200);
    const calibratedPlate = await authRes.json();
    assert.equal(calibratedPlate.isUserAuthorized, true);
    assert.equal(calibratedPlate.includedInPublication, false);
    assert.equal(calibratedPlate.sunSign, 'Capricorn');
    assert.equal(calibratedPlate.risingSign, null);

    // 4. Revocation -> returns unauthorized cleared plate
    const revokeRes = await fetch(`${baseUrl}/api/celestial/calibrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { isUserAuthorized: false, zineTitle: 'Revoked Study' },
      }),
    });
    assert.equal(revokeRes.status, 200);
    const revokedPlate = await revokeRes.json();
    assert.equal(revokedPlate.isUserAuthorized, false);
    assert.equal(revokedPlate.includedInPublication, false);
    assert.equal(revokedPlate.sunSign, '');

    // 5. Publishing an issue when includedInPublication is false strips celestial data from public payload
    const baseContent = buildFallbackZine('Public privacy test', 'Chic', 'editor_01');
    const privateCelZine: ZineMetadata = {
      id: 'zine_pub_cel_hidden_01',
      slug: 'cel-hidden-issue',
      userId: 'u_01',
      userHandle: 'editor_01',
      title: 'Celestial Hidden Issue',
      tone: 'Chic',
      timestamp: Date.now(),
      likes: 0,
      content: {
        ...baseContent,
        celestialCalibration: calibratedPlate, // authorized, but includedInPublication === false!
      },
    };
    const pubHiddenRes = await publishFixture(`${baseUrl}/api/publications/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zine: privateCelZine, visibility: 'public' }),
    });
    assert.equal(pubHiddenRes.status, 200);

    const getHiddenRes = await fetch(`${baseUrl}/api/publications/cel-hidden-issue`);
    assert.equal(getHiddenRes.status, 200);
    const getHiddenPayload = await getHiddenRes.json();
    assert.equal(
      getHiddenPayload.zine.content.celestialCalibration.isUserAuthorized,
      false,
      'Un-included Celestial plate must not be published'
    );
    assert.equal(
      JSON.stringify(getHiddenPayload).includes('Capricorn'),
      false,
      'Personal solar sign must not leak when includedInPublication is false'
    );
    assert.equal(
      JSON.stringify(getHiddenPayload).includes('Secret Birthplace Note'),
      false
    );

    // 6. Publishing when includedInPublication === true preserves authorized reading while redacting raw birth PII
    const optInPubZine: ZineMetadata = {
      ...privateCelZine,
      id: 'zine_pub_cel_opted_in_02',
      slug: 'cel-opted-in-issue',
      content: {
        ...baseContent,
        celestialCalibration: {
          ...calibratedPlate,
          includedInPublication: true,
        },
      },
    };
    const pubOptInRes = await publishFixture(`${baseUrl}/api/publications/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zine: optInPubZine, visibility: 'public' }),
    });
    assert.equal(pubOptInRes.status, 200);

    const getOptInRes = await fetch(`${baseUrl}/api/publications/cel-opted-in-issue`);
    assert.equal(getOptInRes.status, 200);
    const getOptInPayload = await getOptInRes.json();
    assert.equal(getOptInPayload.zine.content.celestialCalibration.sunSign, 'Capricorn');
    assert.equal(getOptInPayload.zine.content.celestialCalibration.includedInPublication, true);
    assert.equal(getOptInPayload.zine.content.celestialCalibration.inputSnapshot, null);
    assert.equal(
      JSON.stringify(getOptInPayload).includes('Secret Birthplace Note'),
      false,
      'Raw birthplace note must be redacted from public payload'
    );
    assert.equal(
      JSON.stringify(getOptInPayload).includes('2000-01-01'),
      false,
      'Raw birthDate string must be redacted from public payload'
    );
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOpticalFinishToRgbaBuffer,
  buildBaseDollPrompt,
  buildCodeDollPrompt,
  buildEditorialMonogramDataUrl,
  CANONICAL_FOUNDER_BASE_DOLL_URL,
  CANONICAL_FOUNDER_CODE_DOLL_URL,
  extractEditorialMonogramLetters,
  isFounderCanonicalAsset,
  resolveLocalDollFallbackPlan,
  resolveOnboardingAvatarSelection,
} from '../src/utils/onboardingIdentityCompromise';
import { MimiCharacter } from '../src/types';

test('extractEditorialMonogramLetters extracts clean 1-2 letter archival initials', () => {
  assert.equal(extractEditorialMonogramLetters('margaux_v'), 'MV');
  assert.equal(extractEditorialMonogramLetters('subject_95b6'), 'S9');
  assert.equal(extractEditorialMonogramLetters('@atelier-noir'), 'AN');
  assert.equal(extractEditorialMonogramLetters('porcelain'), 'P');
  assert.equal(extractEditorialMonogramLetters('   '), 'M');
});

test('buildEditorialMonogramDataUrl produces compact palette-aware SVG data URI', () => {
  const url = buildEditorialMonogramDataUrl('margaux_v', {
    base: '#FAF8F5',
    text: '#141413',
    accent: '#109E6C',
  });
  assert.ok(url.startsWith('data:image/svg+xml;charset=utf-8,'));
  const decoded = decodeURIComponent(url.replace('data:image/svg+xml;charset=utf-8,', ''));
  assert.ok(decoded.includes('>MV</text>'));
  assert.ok(decoded.includes('#FAF8F5'));
  assert.ok(decoded.includes('#141413'));
  assert.ok(url.length < 1200, 'Monogram SVG should stay lightweight for profile sync');
});

test('buildBaseDollPrompt and buildCodeDollPrompt never inject founder traits onto custom portraits', () => {
  const customBasePrompt = buildBaseDollPrompt({
    finish: 'porcelain',
    clothingTone: 'ivory',
    isFounderPreset: false,
  });
  assert.equal(
    customBasePrompt.toLowerCase().includes('brunette bob'),
    false,
    'Custom portrait base prompt must not force founder brunette bob haircut'
  );
  assert.equal(
    customBasePrompt.toLowerCase().includes('beauty mark'),
    false,
    'Custom portrait base prompt must not force founder right-cheek beauty mark'
  );

  const customCodePrompt = buildCodeDollPrompt({
    intensity: 'balanced',
    bioFragment: 'Travertine silence',
    isFounderPreset: false,
  });
  assert.equal(customCodePrompt.toLowerCase().includes('brunette'), false);
  assert.equal(customCodePrompt.toLowerCase().includes('beauty mark'), false);

  // Explicit sample preset still retains sample traits
  const samplePrompt = buildBaseDollPrompt({
    finish: 'porcelain',
    clothingTone: 'ivory',
    isFounderPreset: true,
  });
  assert.equal(samplePrompt.includes('brunette bob'), true);
});

test('resolveLocalDollFallbackPlan never substitutes canonical founder images for custom user uploads', () => {
  const userSelfieDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
  assert.equal(isFounderCanonicalAsset(userSelfieDataUrl), false);
  assert.equal(isFounderCanonicalAsset(CANONICAL_FOUNDER_BASE_DOLL_URL), true);
  assert.equal(isFounderCanonicalAsset(CANONICAL_FOUNDER_CODE_DOLL_URL), true);

  const baseFallback = resolveLocalDollFallbackPlan({
    stage: 'base',
    sourceImageUrl: userSelfieDataUrl,
    isFounderPreset: false,
    httpStatus: 401,
  });
  assert.equal(baseFallback.allowCanonicalAsset, false);
  assert.equal(baseFallback.canonicalUrl, undefined);
  assert.equal(baseFallback.fallbackMode, 'local_optical_sculpt');
  assert.ok(baseFallback.notice.includes('Ghost Mode'));

  const codeFallback = resolveLocalDollFallbackPlan({
    stage: 'code',
    sourceImageUrl: userSelfieDataUrl,
    isFounderPreset: false,
    httpStatus: 502,
  });
  assert.equal(codeFallback.allowCanonicalAsset, false);
  assert.equal(codeFallback.canonicalUrl, undefined);
  assert.equal(codeFallback.fallbackMode, 'local_optical_sculpt');

  const sampleFallback = resolveLocalDollFallbackPlan({
    stage: 'base',
    sourceImageUrl: CANONICAL_FOUNDER_BASE_DOLL_URL,
    isFounderPreset: true,
    httpStatus: 401,
  });
  assert.equal(sampleFallback.allowCanonicalAsset, true);
  assert.equal(sampleFallback.canonicalUrl, CANONICAL_FOUNDER_BASE_DOLL_URL);
});

test('resolveOnboardingAvatarSelection preserves portrait, doll, and monogram choices when profile starts null', () => {
  const palette = { base: '#FAF8F5', text: '#141413', accent: '#109E6C' };

  const monogramRes = resolveOnboardingAvatarSelection({
    mode: 'monogram',
    handle: 'subject_95b6',
    palette,
    existingPhotoUrl: null,
  });
  assert.ok(monogramRes.photoURL.startsWith('data:image/svg+xml'));

  const customPortrait = 'data:image/jpeg;base64,CUSTOM_USER_SELFIE';
  const portraitRes = resolveOnboardingAvatarSelection({
    mode: 'portrait',
    handle: 'subject_95b6',
    palette,
    uploadedPortraitUrl: customPortrait,
    existingPhotoUrl: null,
  });
  assert.equal(portraitRes.photoURL, customPortrait);

  const mockDoll: MimiCharacter = {
    id: 'char_123',
    userId: 'ghost_1',
    displayName: 'Mimi · Margaux',
    handle: 'margaux',
    baseImageUrl: 'data:image/jpeg;base64,BASE_DOLL',
    codeImageUrl: 'data:image/jpeg;base64,CODE_DOLL',
    profileImageUrl: 'data:image/jpeg;base64,CODE_DOLL',
    style: {
      finish: 'porcelain',
      clothingTone: 'ivory',
      simulationIntensity: 'balanced',
    },
    bioFragment: 'Travertine silence',
    tier: 'ghost',
    characterVersion: 1,
    promptVersion: 'mimi_v1_local_optical_compromise',
    createdAt: new Date().toISOString(),
  };

  const dollRes = resolveOnboardingAvatarSelection({
    mode: 'doll',
    handle: 'margaux',
    palette,
    committedCharacter: mockDoll,
    existingPhotoUrl: null,
  });
  assert.equal(dollRes.photoURL, 'data:image/jpeg;base64,CODE_DOLL');
  assert.equal(dollRes.mimiCharacter?.id, 'char_123');
});

test('applyOpticalFinishToRgbaBuffer deterministically grades portrait pixels', () => {
  const src = new Uint8ClampedArray([180, 120, 90, 255]);
  const natural = applyOpticalFinishToRgbaBuffer(src, 'natural');
  assert.deepEqual(Array.from(natural), [180, 120, 90, 255]);

  const porcelain = applyOpticalFinishToRgbaBuffer(src, 'porcelain_bisque');
  assert.equal(porcelain[3], 255);
  assert.ok(porcelain[0] > natural[1], 'Porcelain retains warm bisque highlight lift');

  const silver = applyOpticalFinishToRgbaBuffer(src, 'silver_halide');
  assert.equal(silver[3], 255);
  assert.ok(
    Math.abs(silver[0] - silver[1]) <= 6 && Math.abs(silver[1] - silver[2]) <= 8,
    'Silver halide converges RGB channels into warm baryta monochrome'
  );
});

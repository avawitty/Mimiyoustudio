import test from 'node:test';
import assert from 'node:assert/strict';
import { getActiveStudioPalette, saveActiveStudioPalette, LOCAL_ACTIVE_STUDIO_PALETTE_KEY } from './localArchive';

// Polyfill window and custom event for node:test environment if needed
if (typeof (globalThis as any).window === 'undefined') {
  (globalThis as any).window = {
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
}
if (typeof (globalThis as any).CustomEvent === 'undefined') {
  (globalThis as any).CustomEvent = class CustomEvent {
    type: string;
    detail: any;
    constructor(type: string, params: any = {}) {
      this.type = type;
      this.detail = params.detail;
    }
  };
}
if (typeof (globalThis as any).Event === 'undefined') {
  (globalThis as any).Event = class Event {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  };
}

// Memory-backed localStorage mockup for node:test
const mockStore = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (key: string) => mockStore.get(key) || null,
  setItem: (key: string, val: string) => mockStore.set(key, val),
  removeItem: (key: string) => mockStore.delete(key),
  clear: () => mockStore.clear(),
};

test('getActiveStudioPalette returns baseline ["Chic", "Cryptic", "Academic"] when no custom palette set', () => {
  mockStore.clear();
  const palette = getActiveStudioPalette('test_user');
  assert.deepEqual(palette, ['Chic', 'Cryptic', 'Academic']);
});

test('saveActiveStudioPalette persists custom selected registers from Tailor to Studio', () => {
  mockStore.clear();
  const tailorSelectedRegisters = [
    'Chic',
    'Cryptic',
    'Academic',
    'Brutalist',
    'Melancholic',
    'Acid House',
  ];
  saveActiveStudioPalette(tailorSelectedRegisters, 'test_user');

  const retrieved = getActiveStudioPalette('test_user');
  assert.deepEqual(retrieved, tailorSelectedRegisters);
  assert.equal(retrieved.length, 6);
  assert.ok(retrieved.includes('Brutalist'));
  assert.ok(retrieved.includes('Melancholic'));
  assert.ok(retrieved.includes('Acid House'));
});

test('saveActiveStudioPalette caps max active studio palette at 9 slots', () => {
  mockStore.clear();
  const oversizedRegisters = [
    'Chic',
    'Cryptic',
    'Academic',
    'Brutalist',
    'Melancholic',
    'Calculated',
    'Obsessive',
    'Playful',
    'Nihilist',
    'Acid House', // 10th
    'Flâneur',    // 11th
  ];
  saveActiveStudioPalette(oversizedRegisters, 'test_user');

  const retrieved = getActiveStudioPalette('test_user');
  assert.equal(retrieved.length, 9, 'Should strictly cap active studio palette at 9 slots');
  assert.equal(retrieved[8], 'Nihilist');
});

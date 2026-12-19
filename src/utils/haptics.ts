/**
 * Mimi::you Haptics Utility
 * Provides device vibration haptics on user actions when supported and Purrs are enabled.
 */

import { arePurrsEnabled } from './transmissionPreferences';

export type HapticType = 'light' | 'medium' | 'heavy' | 'selection' | 'success';

export function triggerHaptic(type: HapticType = 'light'): void {
  try {
    if (!arePurrsEnabled()) return;
    if (
      typeof window !== 'undefined' &&
      'navigator' in window &&
      typeof navigator.vibrate === 'function'
    ) {
      switch (type) {
        case 'light':
          navigator.vibrate(15);
          break;
        case 'medium':
          navigator.vibrate(35);
          break;
        case 'heavy':
          navigator.vibrate(65);
          break;
        case 'selection':
          navigator.vibrate(10);
          break;
        case 'success':
          navigator.vibrate([20, 30, 20]);
          break;
        default:
          navigator.vibrate(15);
      }
    }
  } catch {
    // Ignore unsupported/blocked vibration
  }
}

/**
 * Account-level Doll Passport workflow preferences.
 * Managed inside Doll Passport settings (Doll Cabinet) rather than cluttering the Studio composer.
 * Note: Plate composition references uploaded in Studio are NEVER added to Doll Passport automatically.
 */

export interface PassportWorkflowPreferences {
  /** Save explicit portrait uploads in Passport / Casting modals to Doll Passport. */
  autoAddPortraitsToPassport: boolean;
  /** Automatically create draft Doll Passports when drafts mention a new @Name or *Name. */
  autoCreateDollsFromMentions: boolean;
}

const AUTO_PASSPORT_KEY = 'mimi_studio_auto_add_passport_v1';
const AUTO_MENTIONS_KEY = 'mimi_studio_auto_doll_mentions_v1';
export const PASSPORT_PREFERENCES_CHANGED_EVENT = 'mimi:passport-preferences-changed';

export function loadPassportWorkflowPreferences(): PassportWorkflowPreferences {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      autoAddPortraitsToPassport: false,
      autoCreateDollsFromMentions: false,
    };
  }
  try {
    const rawAutoPassport = window.localStorage.getItem(AUTO_PASSPORT_KEY);
    const rawAutoMentions = window.localStorage.getItem(AUTO_MENTIONS_KEY);
    return {
      autoAddPortraitsToPassport: rawAutoPassport === 'true',
      autoCreateDollsFromMentions: rawAutoMentions === 'true',
    };
  } catch {
    return {
      autoAddPortraitsToPassport: false,
      autoCreateDollsFromMentions: false,
    };
  }
}

export function savePassportWorkflowPreferences(
  patch: Partial<PassportWorkflowPreferences>
): PassportWorkflowPreferences {
  const current = loadPassportWorkflowPreferences();
  const next: PassportWorkflowPreferences = {
    ...current,
    ...patch,
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        AUTO_PASSPORT_KEY,
        next.autoAddPortraitsToPassport ? 'true' : 'false'
      );
      window.localStorage.setItem(
        AUTO_MENTIONS_KEY,
        next.autoCreateDollsFromMentions ? 'true' : 'false'
      );
      window.dispatchEvent(
        new CustomEvent<PassportWorkflowPreferences>(PASSPORT_PREFERENCES_CHANGED_EVENT, {
          detail: next,
        })
      );
    } catch {
      // Ignore storage access errors
    }
  }
  return next;
}

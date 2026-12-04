export const FIRST_VISIT_SEEN_KEY = 'mimi_first_visit_seen';
const LEGACY_FIRST_VISIT_SEEN_KEY = 'mimi_first_visit_seen_v1';

export interface FirstVisitEvaluationInput {
  pathname?: string;
  search?: string;
  hash?: string;
  viewMode?: string;
  uid?: string | null;
  alreadySeen?: boolean;
  hasAuthoredZines?: boolean;
  isOnboardingOpen?: boolean;
  isSentinelOpen?: boolean;
  hasRevealedZine?: boolean;
}

export function shouldShowFirstVisitInvitation(
  input: FirstVisitEvaluationInput
): boolean {
  if (input.alreadySeen) return false;
  if (input.isOnboardingOpen || input.isSentinelOpen || input.hasRevealedZine) {
    return false;
  }
  if (input.viewMode && input.viewMode !== 'studio') {
    return false;
  }

  const pathname = (input.pathname || '').toLowerCase();
  if (
    pathname.startsWith('/z/') ||
    pathname.startsWith('/s/') ||
    pathname.startsWith('/embed/') ||
    pathname.startsWith('/colophon') ||
    pathname.startsWith('/field-guide') ||
    pathname.startsWith('/proscenium')
  ) {
    return false;
  }

  const hash = (input.hash || '').toLowerCase();
  if (hash.startsWith('#zine/') || hash.startsWith('#colophon') || hash.startsWith('#chamber=')) {
    return false;
  }

  const params = new URLSearchParams(input.search || '');
  if (
    params.get('autostart') === '1' ||
    params.get('embed') === 'true' ||
    Boolean(params.get('zine')) ||
    params.get('stripe_success') === 'true' ||
    params.get('stripe_cancel') === 'true' ||
    params.get('billing_portal_return') === '1'
  ) {
    return false;
  }

  if (input.hasAuthoredZines) {
    return false;
  }

  if (input.uid && !input.uid.startsWith('ghost_')) {
    return false;
  }

  return true;
}

export function readFirstVisitSeenFlag(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return (
      localStorage.getItem(FIRST_VISIT_SEEN_KEY) === 'true' ||
      localStorage.getItem(LEGACY_FIRST_VISIT_SEEN_KEY) === 'true'
    );
  } catch {
    return false;
  }
}

export function markFirstVisitInvitationSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FIRST_VISIT_SEEN_KEY, 'true');
    localStorage.setItem(LEGACY_FIRST_VISIT_SEEN_KEY, 'true');
  } catch {
    // Best-effort persistence
  }
}

export function detectAuthoredZinesInStorage(uid?: string | null): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const key = uid ? `mimi_local_zines_${uid}` : 'mimi_local_zines';
    const raw = localStorage.getItem(key) || localStorage.getItem('mimi_local_zines');
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return false;
    return parsed.some(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        !item.id.startsWith('seed_') &&
        !item.id.startsWith('foundational_')
    );
  } catch {
    return false;
  }
}

export function requestFocusStudioPrompt(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('mimi:focus-studio-input'));
    window.setTimeout(() => {
      const el = document.getElementById('studio-thought-input') as HTMLTextAreaElement | null;
      if (el) {
        el.focus();
      }
    }, 40);
  } catch {
    // Non-fatal
  }
}

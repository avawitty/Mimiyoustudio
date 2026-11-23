import type { ResearchFinding } from '../types';

/**
 * Scry -> Tailor Cultural Lineage Bridge
 * Replaces static placeholder suggestions in Tailor section 06 with real
 * movements, eras, and references surfaced from Scry, plus one-click
 * promotion from Scry finding cards directly into Tailor Cultural Lineage.
 */

export interface ScryLineageSuggestion {
  id: string;
  label: string;
  era?: string;
  approvalState: ResearchFinding['approvalState'];
  mode?: ResearchFinding['mode'];
  sourceTitle?: string;
}

const PENDING_TAILOR_LINEAGE_PREFIX = 'mimi_pending_tailor_lineage_v1:';
export const SCRY_FINDINGS_UPDATED_EVENT = 'mimi:scry-findings-updated';

export function deriveScryLineageSuggestions(
  findings: ResearchFinding[],
  limit = 8
): ScryLineageSuggestion[] {
  if (!Array.isArray(findings) || findings.length === 0) return [];

  const eligible = findings
    .filter((f) => f && f.approvalState !== 'rejected' && Boolean(String(f.title || '').trim()))
    .slice()
    .sort((a, b) => {
      const aApproved = a.approvalState === 'approved' ? 1 : 0;
      const bApproved = b.approvalState === 'approved' ? 1 : 0;
      if (aApproved !== bApproved) return bApproved - aApproved;
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });

  const seen = new Set<string>();
  const suggestions: ScryLineageSuggestion[] = [];

  for (const finding of eligible) {
    const rawTitle = String(finding.title || '').trim();
    const key = rawTitle.toLowerCase();
    if (!rawTitle || seen.has(key)) continue;
    seen.add(key);

    const era = String(finding.creatorOrEra || '').trim() || undefined;
    suggestions.push({
      id: finding.id,
      label: rawTitle,
      era: era && era.toLowerCase() !== key ? era : undefined,
      approvalState: finding.approvalState,
      mode: finding.mode,
      sourceTitle: finding.sourceTitle,
    });

    if (suggestions.length >= limit) break;
  }

  return suggestions;
}

export function notifyScryFindingsUpdated(uid: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(SCRY_FINDINGS_UPDATED_EVENT, { detail: { uid } })
      );
    }
  } catch {
    // ignore event dispatch fallback
  }
}

export function queueScryLineageForTailor(uid: string, label: string): string[] {
  const clean = String(label || '').trim();
  if (!clean) return [];
  const key = `${PENDING_TAILOR_LINEAGE_PREFIX}${uid || 'ghost_user'}`;
  let existing: string[] = [];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        existing = parsed.filter((v): v is string => typeof v === 'string' && Boolean(v.trim()));
      }
      if (!existing.some((item) => item.toLowerCase() === clean.toLowerCase())) {
        existing = [...existing, clean];
        localStorage.setItem(key, JSON.stringify(existing));
      }
    }
  } catch {
    // ignore storage fallback
  }
  notifyScryFindingsUpdated(uid);
  return existing;
}

export function consumePendingTailorLineage(uid: string): string[] {
  const key = `${PENDING_TAILOR_LINEAGE_PREFIX}${uid || 'ghost_user'}`;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      localStorage.removeItem(key);
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((v): v is string => typeof v === 'string' && Boolean(v.trim()))
        : [];
    }
  } catch {
    // ignore storage fallback
  }
  return [];
}

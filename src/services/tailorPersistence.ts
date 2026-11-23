import { getLocalTasteVersions } from './localArchive';
import { DEFAULT_CALIBRATION } from '../utils/tailorDefaults';
import type { TailorDraft, SavedState } from './userStatePersistence';
import { readSavedState, writeSavedState } from './userStatePersistence';

/** Non-destructive guest migration: an existing account draft always keeps its own identity. */
export async function migrateTailorIdentity(fromUid: string, toUid: string) {
  if (fromUid === toUid) return;
  let guest = await readSavedState<TailorDraft>(fromUid, 'tailor');
  if (!guest) {
    const versions = getLocalTasteVersions(fromUid);
    const rawSheet = localStorage.getItem(`mimi_contact_sheet_saved_${fromUid}`);
    if (!versions.length && !rawSheet) return;
    const brandDefaults = {
      brandName: 'STUDIO NOUS', brandTagline: '', brandPrimaryHex: '#1C1917', brandAccentHex: '#109E6C',
      brandTypography: 'Editorial Serif & Indexical Mono', brandRules: '', logoType: 'monogram',
      logoUrl: '', monogramText: 'SN', monogramSubtext: 'EDITIONS',
    };
    const keys: Record<string, string> = {
      brandName: 'name', brandTagline: 'tagline', brandPrimaryHex: 'primary', brandAccentHex: 'accent',
      brandTypography: 'typography', brandRules: 'rules', logoType: 'logo_type', logoUrl: 'logo_url',
      monogramText: 'monogram_text', monogramSubtext: 'monogram_subtext',
    };
    const payload: TailorDraft = {
      calibration: { ...(versions[0]?.calibration || DEFAULT_CALIBRATION),
        ...(rawSheet ? { commencerSlots: JSON.parse(rawSheet) } : {}) },
      brand: Object.fromEntries(Object.entries(brandDefaults).map(([key, fallback]) => [key, localStorage.getItem(`mimi_brand_${keys[key]}`) ?? fallback])),
      customFonts: JSON.parse(localStorage.getItem('mimi_custom_fonts') || '[]'),
      manifestationUrl: versions[0]?.manifestationImageUrl || '', versions,
    };
    guest = await writeSavedState(fromUid, 'tailor', payload, 0, true);
  }
  await writeSavedState(toUid, `tailor_import_${fromUid}`, guest.payload, 0, true);
  const existing = await readSavedState<TailorDraft>(toUid, 'tailor');
  if (!existing) await writeSavedState(toUid, 'tailor', {
    ...guest.payload,
    versions: guest.payload.versions.map(v => ({ ...v, ownerId: toUid })),
  }, 0, true);
}

export function chooseTailorState(local: SavedState<TailorDraft> | null, cloud: { revision: number; payload: string } | null): SavedState<TailorDraft> | null {
  if (local?.pending || !cloud) return local;
  return {
    mutationId: local?.mutationId || '', uid: local?.uid || '', createdAt: Date.now(),
    revision: cloud.revision, pending: false, payload: JSON.parse(cloud.payload),
  };
}

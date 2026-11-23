import { readSavedState, type TailorDraft } from './userStatePersistence';

/** Restore fonts from the same account snapshot that owns the selected typography. */
export async function loadAccountTypography(uid: string): Promise<string> {
  const saved = await readSavedState<TailorDraft>(uid, 'tailor');
  if (!saved) return '';
  await restoreCustomFonts(saved.payload.customFonts || []).catch(() => {});
  return saved.payload.brand?.brandTypography || '';
}
export async function restoreCustomFonts(fonts: TailorDraft['customFonts']): Promise<void> {
  for (const font of fonts) {
    if (!font.url) continue;
    if (font.source === 'upload') {
      if (typeof FontFace === 'undefined') continue;
      const face = new FontFace(font.name, `url(${JSON.stringify(font.url)})`);
      await face.load();
      document.fonts.add(face);
    } else if (![...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].some(link => link.href === font.url)) {
      const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = font.url;
      document.head.appendChild(link);
    }
  }
}

/**
 * Server-side & testable Multimodal Provider Translation Adapter for Gemini Image Models.
 *
 * Strictly enforces:
 * - Native inlineData multimodal parts for `translation` mode
 * - Zero SSRF: only base64 data URIs or confined local `/assets/` paths are read
 * - Zero silent text-only substitution when `translation` mode lacks resolvable visual inputs
 *   (unless `allowFallbackToInterpretation === true`, in which case fallback is explicitly disclosed)
 * - Permission filtering: any reference marked `allowGeneration === false` is rejected before provider payload construction
 */

import type { TranslationMode, VisualReferenceRole } from '../types';
import type { ProviderTranslationStatus } from './assetTranslation';

export interface ProviderVisualReferenceRequest {
  objectId: string;
  assetId?: string;
  sourceCollection?: string;
  handle: string;
  title?: string;
  role: VisualReferenceRole;
  imageInput?: string;
  allowGeneration?: boolean;
  preserveDirectives?: string[];
  excludeDirectives?: string[];
}

export interface ResolvedInlineMedia {
  data: string;
  mimeType: string;
}

export interface GeminiContentPart {
  text?: string;
  inlineData?: ResolvedInlineMedia;
}

export interface PreparedProviderTranslationPayload {
  ok: boolean;
  httpStatus: number;
  errorCode?: string;
  errorMessage?: string;
  translationMode: TranslationMode;
  providerTranslationStatus: ProviderTranslationStatus;
  parts: GeminiContentPart[];
  transmittedVisualRefIds: string[];
  rejectedRefs: Array<{
    objectId: string;
    handle: string;
    reason: string;
  }>;
  fallbackDisclosed: boolean;
  fallbackNotice?: string;
}

export const MAX_NATIVE_VISUAL_REFERENCES = 4;

export function prepareProviderTranslationPayload(params: {
  prompt: string;
  aspectRatio?: string;
  translationMode?: TranslationMode;
  referenceImages?: ProviderVisualReferenceRequest[];
  allowFallbackToInterpretation?: boolean;
  resolveInlineImage: (imageInput: string) => ResolvedInlineMedia;
}): PreparedProviderTranslationPayload {
  const mode: TranslationMode = params.translationMode || 'interpretation';
  const rawRefs = Array.isArray(params.referenceImages) ? params.referenceImages : [];
  const aspectRatio = params.aspectRatio || '3:4';

  if (mode === 'reproduction') {
    return {
      ok: false,
      httpStatus: 400,
      errorCode: 'REPRODUCTION_NO_GENERATION',
      errorMessage:
        'Reproduction mode places the original canonical asset directly and must not invoke an AI generation provider.',
      translationMode: 'reproduction',
      providerTranslationStatus: 'direct_reproduction_no_ai',
      parts: [],
      transmittedVisualRefIds: [],
      rejectedRefs: [],
      fallbackDisclosed: false,
    };
  }

  const parts: GeminiContentPart[] = [];
  const transmittedVisualRefIds: string[] = [];
  const rejectedRefs: PreparedProviderTranslationPayload['rejectedRefs'] = [];
  const visualIndexNotes: string[] = [];

  if (mode === 'translation') {
    for (const ref of rawRefs) {
      if (ref.allowGeneration === false) {
        rejectedRefs.push({
          objectId: ref.objectId,
          handle: ref.handle,
          reason: 'Source permission denies generation transmission.',
        });
        continue;
      }

      if (transmittedVisualRefIds.length >= MAX_NATIVE_VISUAL_REFERENCES) {
        rejectedRefs.push({
          objectId: ref.objectId,
          handle: ref.handle,
          reason: `Exceeded maximum of ${MAX_NATIVE_VISUAL_REFERENCES} native visual reference images.`,
        });
        continue;
      }

      const rawInput = String(ref.imageInput || '').trim();
      if (!rawInput) {
        rejectedRefs.push({
          objectId: ref.objectId,
          handle: ref.handle,
          reason: 'Missing visual media payload.',
        });
        continue;
      }

      // Block remote HTTP(S) URLs to prevent SSRF and block synthetic SVG placeholders
      if (/^https?:\/\//i.test(rawInput)) {
        rejectedRefs.push({
          objectId: ref.objectId,
          handle: ref.handle,
          reason: 'Remote external URLs are not fetched server-side for native visual conditioning.',
        });
        continue;
      }
      if (/^data:image\/svg\+xml/i.test(rawInput) || /^blob:/i.test(rawInput)) {
        rejectedRefs.push({
          objectId: ref.objectId,
          handle: ref.handle,
          reason: 'Synthetic SVG placeholder or ephemeral blob URI cannot serve as a native visual reference.',
        });
        continue;
      }

      try {
        const inline = params.resolveInlineImage(rawInput);
        if (!inline.data || !inline.mimeType.startsWith('image/')) {
          throw new Error('Resolved payload is not a valid raster image.');
        }
        parts.push({ inlineData: inline });
        transmittedVisualRefIds.push(ref.objectId);
        const imageIdx = transmittedVisualRefIds.length;
        const preserveStr =
          Array.isArray(ref.preserveDirectives) && ref.preserveDirectives.length > 0
            ? ` Preserve: ${ref.preserveDirectives.join('; ')}.`
            : '';
        const excludeStr =
          Array.isArray(ref.excludeDirectives) && ref.excludeDirectives.length > 0
            ? ` Exclude: ${ref.excludeDirectives.join(', ')}.`
            : '';
        visualIndexNotes.push(
          `Reference Image ${imageIdx} (@${ref.handle}, canonicalId=${ref.objectId}, role=${ref.role}): condition the output according to this visual input's ${ref.role} role.${preserveStr}${excludeStr}`
        );
      } catch (err: any) {
        rejectedRefs.push({
          objectId: ref.objectId,
          handle: ref.handle,
          reason: err?.message || 'Unable to resolve visual input bytes.',
        });
      }
    }

    if (transmittedVisualRefIds.length === 0) {
      if (!params.allowFallbackToInterpretation) {
        const hasUnauthorized = rejectedRefs.some((r) =>
          /permission denies/i.test(r.reason)
        );
        return {
          ok: false,
          httpStatus: hasUnauthorized ? 403 : 422,
          errorCode: hasUnauthorized
            ? 'VISUAL_REFERENCE_UNAUTHORIZED'
            : 'VISUAL_REFERENCE_REQUIRED',
          errorMessage: hasUnauthorized
            ? 'Selected visual reference is not authorized for generation.'
            : 'Translation mode requires at least one resolvable authorized visual reference image. No silent text-only substitution was performed.',
          translationMode: 'translation',
          providerTranslationStatus: hasUnauthorized
            ? 'blocked_unauthorized'
            : 'unsupported_by_provider',
          parts: [],
          transmittedVisualRefIds: [],
          rejectedRefs,
          fallbackDisclosed: false,
        };
      }

      // Explicit user-approved fallback to text-only conditioning
      parts.push({
        text: `${params.prompt}\nRequested frame ratio ${aspectRatio}.`,
      });
      return {
        ok: true,
        httpStatus: 200,
        translationMode: 'translation',
        providerTranslationStatus: 'fallback_text_only_disclosed',
        parts,
        transmittedVisualRefIds: [],
        rejectedRefs,
        fallbackDisclosed: true,
        fallbackNotice:
          'User-approved text-only fallback executed: no native visual reference image bytes were transmitted to the provider.',
      };
    }

    const conditioningHeader = [
      'VISUAL REFERENCE CONDITIONING INSTRUCTIONS:',
      ...visualIndexNotes,
      '',
      params.prompt,
      `Requested frame ratio ${aspectRatio}. Preserve authentic photographic/editorial discipline.`,
    ].join('\n');

    parts.push({ text: conditioningHeader });

    return {
      ok: true,
      httpStatus: 200,
      translationMode: 'translation',
      providerTranslationStatus: 'native_visual_input',
      parts,
      transmittedVisualRefIds,
      rejectedRefs,
      fallbackDisclosed: false,
    };
  }

  // Interpretation mode (explicit conceptual / semantic conditioning without visual pixel inputs)
  parts.push({
    text: `${params.prompt}\nMuseum-grade editorial photography, medium format film grain, architectural lighting, composed negative space, requested frame ratio ${aspectRatio}.`,
  });

  return {
    ok: true,
    httpStatus: 200,
    translationMode: 'interpretation',
    providerTranslationStatus: 'text_only_interpretation',
    parts,
    transmittedVisualRefIds: [],
    rejectedRefs,
    fallbackDisclosed: false,
  };
}

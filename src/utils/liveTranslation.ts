/**
 * Live Translation & Real-Time Speech-to-Speech Translation Utilities
 *
 * Pure, deterministic helpers shared across:
 *  - Server-side `/live-translate` WebSocket bridge (`gemini-3.5-live-translate-preview`)
 *  - Server-side `/api/translate/batch` app-wide UI & zine translation endpoint
 *  - Client-side `LiveTranslationContext` DOM translation engine
 *  - Client-side `LiveTranslationModal` 16kHz PCM mic capture & 24kHz gapless playback
 */

export interface TranslationLanguage {
  code: string;
  name: string;
  nativeName: string;
  speechLocale: string;
  rtl?: boolean;
  regionLabel: string;
}

export const SUPPORTED_TRANSLATION_LANGUAGES: readonly TranslationLanguage[] = [
  { code: 'en', name: 'English', nativeName: 'English', speechLocale: 'en-US', regionLabel: 'Global' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', speechLocale: 'es-ES', regionLabel: 'Europe & Americas' },
  { code: 'fr', name: 'French', nativeName: 'Français', speechLocale: 'fr-FR', regionLabel: 'Europe & Global' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', speechLocale: 'de-DE', regionLabel: 'Europe' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', speechLocale: 'it-IT', regionLabel: 'Europe' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', speechLocale: 'pt-BR', regionLabel: 'Americas & Europe' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', speechLocale: 'ja-JP', regionLabel: 'East Asia' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', speechLocale: 'ko-KR', regionLabel: 'East Asia' },
  { code: 'zh', name: 'Chinese (Simplified)', nativeName: '简体中文', speechLocale: 'zh-CN', regionLabel: 'East Asia' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', speechLocale: 'ar-SA', rtl: true, regionLabel: 'Middle East & N. Africa' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', speechLocale: 'hi-IN', regionLabel: 'South Asia' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', speechLocale: 'ru-RU', regionLabel: 'Eurasia' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', speechLocale: 'nl-NL', regionLabel: 'Europe' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', speechLocale: 'sv-SE', regionLabel: 'Nordics' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', speechLocale: 'tr-TR', regionLabel: 'Eurasia' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', speechLocale: 'pl-PL', regionLabel: 'Europe' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', speechLocale: 'vi-VN', regionLabel: 'Southeast Asia' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', speechLocale: 'th-TH', regionLabel: 'Southeast Asia' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', speechLocale: 'id-ID', regionLabel: 'Southeast Asia' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', speechLocale: 'uk-UA', regionLabel: 'Europe' },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά', speechLocale: 'el-GR', regionLabel: 'Europe' },
  { code: 'he', name: 'Hebrew', nativeName: 'עברית', speechLocale: 'he-IL', rtl: true, regionLabel: 'Middle East' },
] as const;

const LANGUAGE_MAP = new Map<string, TranslationLanguage>(
  SUPPORTED_TRANSLATION_LANGUAGES.map((l) => [l.code, l])
);

const ALIAS_MAP: Record<string, string> = {
  jp: 'ja',
  kr: 'ko',
  cn: 'zh',
  'zh-cn': 'zh',
  'zh-hans': 'zh',
  'pt-br': 'pt',
  'pt-pt': 'pt',
  'en-us': 'en',
  'en-gb': 'en',
  'es-es': 'es',
  'es-mx': 'es',
  'fr-fr': 'fr',
};

/**
 * Normalizes a language code against the supported catalog.
 * Returns null if the code is not in the allowlist.
 */
export function normalizeLanguageCode(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase().replace(/_/g, '-');
  if (!cleaned) return null;
  if (LANGUAGE_MAP.has(cleaned)) return cleaned;
  if (ALIAS_MAP[cleaned]) return ALIAS_MAP[cleaned];
  const base = cleaned.split('-')[0];
  if (LANGUAGE_MAP.has(base)) return base;
  if (ALIAS_MAP[base]) return ALIAS_MAP[base];
  return null;
}

export function getTranslationLanguage(code?: string | null): TranslationLanguage {
  const normalized = normalizeLanguageCode(code) || 'en';
  return LANGUAGE_MAP.get(normalized) || SUPPORTED_TRANSLATION_LANGUAGES[0];
}

export function isSupportedLanguageCode(code?: string | null): boolean {
  return normalizeLanguageCode(code) !== null;
}

/**
 * Determines whether a DOM text node string should be sent for UI translation.
 * Skips pure punctuation, numbers, URLs, social handles, and micro single-char badges.
 */
export function shouldTranslateUiText(raw: string): boolean {
  const trimmed = (raw || '').trim();
  if (trimmed.length < 2) return false;
  if (trimmed.length > 2400) return false;
  // Must contain at least two letters (Unicode-aware)
  const letters = trimmed.match(/\p{L}/gu);
  if (!letters || letters.length < 2) return false;
  // Skip URLs, emails, paths, handles, pure codes like "01", "A4", "9:16", "PDF", "PNG"
  if (/^(https?:\/\/\S+|\/[a-z0-9/_-]+|@[a-z0-9_.-]+)$/i.test(trimmed)) return false;
  if (/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(trimmed)) return false;
  if (/^(PDF|PNG|SVG|MP3|WAV|JSON|URL|API|BYOK|9:16|16:9|4:3|3:4|1:1|A4|EN|ES|FR|DE|IT|PT|JA|KO|ZH|AR|HI|RU|NL|SV|TR|PL|VI|TH|ID|UK|EL|HE|⌘K)$/i.test(trimmed)) {
    return false;
  }
  if (/^Mimi(::you)?$/i.test(trimmed)) return false;
  return true;
}

/**
 * Splits a list of unique strings into bounded batches for `/api/translate/batch`.
 */
export function chunkStringsForTranslation(
  texts: string[],
  maxItemsPerBatch = 30,
  maxCharsPerBatch = 8500
): string[][] {
  const batches: string[][] = [];
  let current: string[] = [];
  let currentChars = 0;

  for (const text of texts) {
    const len = text.length;
    if (
      current.length > 0 &&
      (current.length >= maxItemsPerBatch || currentChars + len > maxCharsPerBatch)
    ) {
      batches.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(text);
    currentChars += len;
  }

  if (current.length > 0) {
    batches.push(current);
  }
  return batches;
}

/**
 * Encodes Float32 audio samples (-1.0..1.0) into 16-bit little-endian signed PCM
 * and returns a base64 string (16kHz mono PCM for Gemini Live API input).
 */
export function float32ToPcm16Base64(samples: Float32Array): string {
  const pcm16 = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    pcm16[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
  }
  const bytes = new Uint8Array(pcm16.buffer);
  return bytesToBase64(bytes);
}

/**
 * Decodes a base64 string of 16-bit little-endian signed PCM (24kHz mono PCM
 * from Gemini Live API output) into Float32 samples (-1.0..1.0).
 * Never uses AudioContext.decodeAudioData on raw PCM.
 */
export function pcm16Base64ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const bytes = base64ToBytes(base64);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const float32 = new Float32Array(new ArrayBuffer(sampleCount * 4));
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  for (let i = 0; i < sampleCount; i++) {
    const sample = view.getInt16(i * 2, true);
    float32[i] = sample / 32768;
  }
  return float32;
}

/**
 * Computes normalized RMS audio level (0..1) from Float32 samples for live mic metering.
 */
export function computeRmsLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSq += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sumSq / samples.length);
  return Math.min(1, Math.max(0, rms * 3.5));
}

/**
 * Computes gapless scheduled start time and next cursor for Web Audio playback.
 */
export function computeGaplessSchedule(
  currentTime: number,
  previousNextStartTime: number,
  bufferDuration: number,
  leadInSeconds = 0.015
): { startAt: number; nextStartTime: number } {
  const startAt = Math.max(currentTime + leadInSeconds, previousNextStartTime);
  return {
    startAt,
    nextStartTime: startAt + Math.max(0, bufferDuration),
  };
}

/**
 * Resamples Float32 audio linearly from sourceSampleRate to targetSampleRate
 * (fallback when browser AudioContext ignores requested 16kHz sampleRate).
 */
export function resampleFloat32Linear(
  input: Float32Array,
  sourceSampleRate: number,
  targetSampleRate: number
): Float32Array {
  if (
    !input.length ||
    sourceSampleRate <= 0 ||
    targetSampleRate <= 0 ||
    Math.abs(sourceSampleRate - targetSampleRate) < 1
  ) {
    return input;
  }
  const ratio = sourceSampleRate / targetSampleRate;
  const outLength = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const frac = srcPos - idx;
    const s0 = input[Math.min(idx, input.length - 1)];
    const s1 = input[Math.min(idx + 1, input.length - 1)];
    output[i] = s0 + (s1 - s0) * frac;
  }
  return output;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(base64, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

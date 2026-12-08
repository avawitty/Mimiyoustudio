import { createHash } from 'node:crypto';
import { gatewayFailure, GatewayManagedError } from './gatewayManagedProvider';

export const ZINE_SPEECH_MODEL = 'google/gemini-3.8-flash-lite-tts';
export const ZINE_SPEECH_INSTRUCTIONS = 'Read the supplied text faithfully in a calm, clear editorial voice. Do not add commentary. Use natural pauses and measured pacing.';

export function narrationCacheKey(text: string, voice: string, language: string, model = ZINE_SPEECH_MODEL) {
  return createHash('sha256').update(JSON.stringify([text, voice, language, model, ZINE_SPEECH_INSTRUCTIONS])).digest('hex');
}

// Private, owner-scoped process cache: bounded by bytes and TTL, not a permanent archive.
// Cold starts and different instances may regenerate audio; never claim global deduplication.
export function createZineSpeechService(fetchFn: typeof fetch = fetch) {
  const cache = new Map<string, { audio: string; expires: number; bytes: number }>();
  const pending = new Map<string, Promise<{ audioDataUrl: string; cached: boolean }>>();
  let totalBytes = 0;
  return async (params: { ownerId: string; text: string; voice: string; language: string; credential: string }) => {
    if (!params.credential) throw new GatewayManagedError(503, 'GATEWAY_AUTH_MISSING', 'Gateway narration is unavailable. Browser speech remains available.');
    if (!params.text.trim() || params.text.length > 1800) throw new GatewayManagedError(400, 'NARRATION_LENGTH', 'Narration requires 1–1800 characters per chunk.');
    const key = params.ownerId + ':' + narrationCacheKey(params.text, params.voice, params.language);
    for (const [id, entry] of cache) if (entry.expires < Date.now()) { totalBytes -= entry.bytes; cache.delete(id); }
    const hit = cache.get(key);
    if (hit) return { audioDataUrl: hit.audio, cached: true };
    if (pending.has(key)) return pending.get(key)!;
    const work = (async () => {
      const response = await fetchFn('https://ai-gateway.vercel.sh/v4/ai/speech-model', {
        method: 'POST', headers: { Authorization: `Bearer ${params.credential}`, 'Content-Type': 'application/json',
          'ai-gateway-protocol-version': '0.0.1', 'ai-speech-model-specification-version': '4', 'ai-model-id': ZINE_SPEECH_MODEL },
        body: JSON.stringify({ text: params.text, voice: params.voice, outputFormat: 'wav', instructions: ZINE_SPEECH_INSTRUCTIONS }),
        signal: AbortSignal.timeout(40_000),
      });
      if (!response.ok) throw await gatewayFailure(response);
      const body = await response.json();
      const audio = body?.audio;
      if (typeof audio !== 'string' || audio.length > 8_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(audio)) {
        throw new GatewayManagedError(502, 'GATEWAY_AUDIO_INVALID', 'The speech provider returned invalid audio.');
      }
      const bytes = Buffer.from(audio, 'base64');
      if (bytes.length < 44 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE') {
        throw new GatewayManagedError(502, 'GATEWAY_AUDIO_INVALID', 'The speech provider did not return a WAV recording.');
      }
      const audioDataUrl = 'data:audio/wav;base64,' + audio;
      const size = audioDataUrl.length;
      while (cache.size && totalBytes + size > 12_000_000) {
        const oldest = cache.keys().next().value!;
        totalBytes -= cache.get(oldest)!.bytes; cache.delete(oldest);
      }
      if (size <= 12_000_000) { cache.set(key, { audio: audioDataUrl, bytes: size, expires: Date.now() + 15 * 60_000 }); totalBytes += size; }
      console.info(`[Mimi Narration] provider=vercel-ai-gateway model=${ZINE_SPEECH_MODEL}`);
      return { audioDataUrl, cached: false };
    })();
    pending.set(key, work);
    try { return await work; } finally { pending.delete(key); }
  };
}

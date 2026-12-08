import { GatewayManagedError, gatewayFailure, isGatewayBackupError } from './gatewayManagedProvider';

export const GATEWAY_EMBEDDING_ENDPOINTS = new Set(['/api/gemini/embeddings', '/api/gemini/semantic-match']);
export const GATEWAY_EMBEDDING_MODEL = 'google/gemini-embedding-2';
export const GATEWAY_EMBEDDING_DIMENSIONS = 3072;

// Deliberately text-only until a documented multimodal Gateway wire format is verified.
// Each input remains one embedding item; do not concatenate a query with its candidates.
export function gatewayEmbeddingInputs(request: any): string[] {
  if (request.model !== 'gemini-embedding-2' || request.config && Object.keys(request.config).length) {
    throw new GatewayManagedError(422, 'GATEWAY_EMBEDDING_UNSUPPORTED', 'Embedding model/options have no verified Gateway mapping. No substitute model was used.');
  }
  const inputs = Array.isArray(request.contents) ? request.contents : [request.contents];
  if (!inputs.length || inputs.length > 33) throw new GatewayManagedError(422, 'GATEWAY_EMBEDDING_INPUT', 'Provide 1–33 embedding inputs.');
  return inputs.map((input: any) => {
    if (typeof input === 'string' && input.trim()) return input;
    if (!Array.isArray(input?.parts) || !input.parts.length || input.parts.some((part: any) =>
      typeof part?.text !== 'string' || Object.keys(part).some(key => key !== 'text'))) {
      throw new GatewayManagedError(422, 'GATEWAY_EMBEDDING_UNSUPPORTED', 'Gateway embedding backup currently supports text only. Image/audio inputs were not dropped or replaced with descriptions.');
    }
    const text = input.parts.map((part: any) => part.text).join('\n');
    if (!text.trim()) throw new GatewayManagedError(422, 'GATEWAY_EMBEDDING_INPUT', 'Empty embedding input.');
    return text;
  });
}

export function createGatewayEmbeddingClient(options: {
  getGemini: () => any; baseline: boolean; credential: string; preferGateway?: boolean; fetchFn?: typeof fetch;
  isAborted?: () => boolean;
  onRouting?: (receipt: { provider: 'vercel-ai-gateway'; model: string; fallback: boolean; dimensions: number }) => void;
}) {
  let useGateway = options.baseline || Boolean(options.preferGateway);
  let terminalError: GatewayManagedError | undefined;
  return async (request: any) => {
    if (options.isAborted?.()) throw new GatewayManagedError(499, 'REQUEST_CANCELLED', 'Embedding request was cancelled.');
    if (!useGateway) {
      try { return await options.getGemini().models.embedContent(request); }
      catch (error) { if (!isGatewayBackupError(error)) throw error; useGateway = true; }
    }
    if (options.isAborted?.()) throw new GatewayManagedError(499, 'REQUEST_CANCELLED', 'Embedding request was cancelled.');
    if (terminalError) throw terminalError;
    const input = gatewayEmbeddingInputs(request);
    if (!options.credential) throw new GatewayManagedError(503, 'GATEWAY_AUTH_MISSING', 'Gateway embedding authentication is unavailable.');
    let response: Response;
    try {
      response = await (options.fetchFn || fetch)('https://ai-gateway.vercel.sh/v1/embeddings', {
        method: 'POST', headers: { Authorization: `Bearer ${options.credential}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: GATEWAY_EMBEDDING_MODEL, input, dimensions: GATEWAY_EMBEDDING_DIMENSIONS, encoding_format: 'float' }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch { throw new GatewayManagedError(503, 'GATEWAY_UNAVAILABLE', 'Embedding backup is unavailable.'); }
    if (!response.ok) { terminalError = await gatewayFailure(response); throw terminalError; }
    let data: any;
    try { data = await response.json(); } catch { throw new GatewayManagedError(502, 'GATEWAY_EMBEDDING_INVALID', 'Embedding backup returned invalid JSON.'); }
    if (data.model && data.model !== GATEWAY_EMBEDDING_MODEL && data.model !== 'gemini-embedding-2') {
      throw new GatewayManagedError(502, 'GATEWAY_EMBEDDING_MODEL_MISMATCH', 'Embedding backup returned a different model. Vectors were rejected.');
    }
    const ordered = new Array(input.length);
    if (!Array.isArray(data.data) || data.data.length !== input.length) throw new GatewayManagedError(502, 'GATEWAY_EMBEDDING_INVALID', 'Embedding backup returned an incomplete batch.');
    for (const item of data.data) {
      const values = item.embedding;
      if (!Number.isInteger(item.index) || item.index < 0 || item.index >= input.length || ordered[item.index] ||
        !Array.isArray(values) || values.length !== GATEWAY_EMBEDDING_DIMENSIONS || values.some(v => typeof v !== 'number' || !Number.isFinite(v)) ||
        !values.some(v => v !== 0)) {
        throw new GatewayManagedError(502, 'GATEWAY_EMBEDDING_INVALID', 'Embedding backup returned invalid dimensions, values or indices. Vectors were rejected.');
      }
      ordered[item.index] = { values };
    }
    options.onRouting?.({ provider: 'vercel-ai-gateway', model: GATEWAY_EMBEDDING_MODEL, fallback: !options.baseline && !options.preferGateway, dimensions: GATEWAY_EMBEDDING_DIMENSIONS });
    console.info(`[Mimi Embeddings] provider=vercel-ai-gateway model=${GATEWAY_EMBEDDING_MODEL} dimensions=${GATEWAY_EMBEDDING_DIMENSIONS}`);
    return { embeddings: ordered, usageMetadata: { promptTokenCount: data.usage?.prompt_tokens || data.usage?.total_tokens || 0,
      totalTokenCount: data.usage?.total_tokens || 0 }, mimiEmbeddingModel: GATEWAY_EMBEDDING_MODEL };
  };
}

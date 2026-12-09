// Server-only AI Gateway adapter. No native Gemini base-URL substitution and no Groq calls.
export const GATEWAY_ENDPOINTS = new Set(['/api/gemini/zine', '/api/gemini/chat', '/api/gemini/archivist-oracle', '/api/gemini/fast-spark']);
// Phase one deliberately excludes research agents/tools, embeddings, decisions, realtime,
// music/video/transcription and image-generation routes handled by separate adapters.
export const GATEWAY_PHASE_ONE_ENDPOINTS = new Set([
  '/api/gemini/enrich-specialized-plates', '/api/gemini/tailor-commencer',
  '/api/gemini/brand-dossier', '/api/gemini/task-intelligence',
  '/api/gemini/analyze-media', '/api/gemini/idiolect-synthesize', '/api/gemini/loom-compile',
  '/api/gemini/season-report', '/api/gemini/seasonal-synthesis',
  '/api/gemini/taste-manifesto', '/api/gemini/clinical-audit',
  '/api/gemini/analyze-document', '/api/gemini/darkroom-read',
  '/api/gemini/treatment-coherence', '/api/gemini/mirror-reading',
  '/api/edit/generate', '/api/zines/regenerate-text',
  '/api/translate/batch', '/api/query/interpret',
]);
export const GATEWAY_IMAGE_ENDPOINTS = new Set(['/api/gemini/generate-image', '/api/zines/regenerate-image']);
export const GATEWAY_BASELINE_IMAGE_MODEL = 'google/gemini-3.1-flash-image-preview';
export const GATEWAY_BASELINE_MODEL = 'google/gemini-3.8-flash';

export class GatewayManagedError extends Error {
  constructor(public status: number, public code: string, message: string, public confirmedNoInference = false) { super(message); }
}
export interface GatewayRoutingReceipt {
  provider: 'vercel-ai-gateway'; model: string; fallback: boolean;
  reason: 'baseline' | 'paid_gateway_primary' | 'gemini_unavailable';
  modality?: 'image';
}

export function isGatewayBackupError(error: any) {
  const status = Number(error?.status || error?.code || error?.error?.code);
  return [402, 408, 429, 500, 502, 503, 504].includes(status) ||
    ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN'].includes(error?.code) ||
    error?.name === 'TimeoutError' || (error instanceof TypeError && /fetch failed/i.test(error.message));
}

export function gatewayJsonSchema(schema: any): any {
  if (!schema || typeof schema !== 'object') return schema;
  const result: any = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === 'type') result.type = String(value).toLowerCase();
    else if (key === 'properties') result.properties = Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, gatewayJsonSchema(v)]));
    else if (key === 'items') result.items = gatewayJsonSchema(value);
    else if (['required', 'enum', 'description', 'minimum', 'maximum', 'minItems', 'maxItems'].includes(key)) result[key] = value;
  }
  return result;
}

export function matchesGatewaySchema(value: any, schema: any): boolean {
  if (!schema) return true;
  const type = String(schema.type || '').toLowerCase();
  if (type === 'object') {
    return Boolean(value && typeof value === 'object' && !Array.isArray(value)) &&
      !(schema.required || []).some((key: string) => !(key in value)) &&
      Object.entries(schema.properties || {}).every(([key, child]) => !(key in value) || matchesGatewaySchema(value[key], child));
  }
  if (type === 'array') return Array.isArray(value) && value.every(item => matchesGatewaySchema(item, schema.items)) &&
    (schema.minItems === undefined || value.length >= schema.minItems) && (schema.maxItems === undefined || value.length <= schema.maxItems);
  if (type === 'string' && typeof value !== 'string') return false;
  if (type === 'boolean' && typeof value !== 'boolean') return false;
  if (['number', 'integer'].includes(type) && (typeof value !== 'number' || !Number.isFinite(value))) return false;
  if (type === 'integer' && !Number.isInteger(value)) return false;
  return (!schema.enum || schema.enum.includes(value)) && (schema.minimum === undefined || value >= schema.minimum) &&
    (schema.maximum === undefined || value <= schema.maximum);
}

function contentParts(value: any): any[] {
  if (typeof value === 'string') return [{ type: 'text', text: value }];
  const parts = Array.isArray(value) ? value : value?.parts;
  if (!Array.isArray(parts)) throw new GatewayManagedError(422, 'GATEWAY_UNSUPPORTED_INPUT', 'Unsupported input representation. No context was removed.');
  return parts.map((part: any) => {
    if (typeof part === 'string') return { type: 'text', text: part };
    if (typeof part?.text === 'string' && Object.keys(part).every(k => k === 'text')) return { type: 'text', text: part.text };
    if (part?.inlineData?.data && part.inlineData.mimeType) {
      const { data, mimeType } = part.inlineData;
      if (['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(mimeType)) {
        return { type: 'image_url', image_url: { url: `data:${mimeType};base64,${data}` } };
      }
      if (mimeType === 'application/pdf') return { type: 'file', file: { filename: 'reference.pdf', file_data: `data:${mimeType};base64,${data}` } };
    }
    throw new GatewayManagedError(422, 'GATEWAY_UNSUPPORTED_INPUT', 'This Gateway route supports text, PNG/JPEG/WebP/GIF images, and PDF files. Convert other documents to text or PDF; no unsupported content was sent or silently removed.');
  });
}

export function gatewayMessages(request: any) {
  const config = request.config || {};
  if (config.tools?.length || config.imageConfig || config.speechConfig || config.cachedContent ||
      config.responseModalities?.some((m: string) => m !== 'TEXT')) {
    throw new GatewayManagedError(422, 'GATEWAY_UNSUPPORTED_INPUT', 'This route does not translate Gemini-native tools, cached file references, or non-text output. Those capabilities remain on direct Gemini.');
  }
  const messages: any[] = [];
  if (config.systemInstruction) {
    const systemParts = contentParts(config.systemInstruction);
    if (systemParts.some(p => p.type !== 'text')) throw new GatewayManagedError(422, 'GATEWAY_UNSUPPORTED_INPUT', 'System instructions must be text.');
    messages.push({ role: 'system', content: systemParts.map(p => p.text).join('\n') });
  }
  const contents = request.contents;
  if (typeof contents === 'string') messages.push({ role: 'user', content: contents });
  else for (const content of Array.isArray(contents) ? contents : [contents]) {
    messages.push({ role: content?.role === 'model' ? 'assistant' : 'user', content: contentParts(content) });
  }
  return messages;
}

export async function gatewayFailure(response: Response) {
  const upstreamStatus = response.status;
  // Only enum-like, known codes are logged, never upstream messages or arbitrary data.
  const allowed = new Set(['insufficient_credits', 'insufficient_quota', 'rate_limit_exceeded', 'model_not_found',
    'invalid_api_key', 'invalid_request_error', 'context_length_exceeded', 'budget_exceeded']);
  let providerCode = 'unknown';
  try { const body = await response.json(); const code = body?.error?.code || body?.error?.type; if (allowed.has(code)) providerCode = code; } catch { /* no raw bodies */ }
  const code = upstreamStatus === 402 ? 'GATEWAY_CREDITS_OR_BUDGET' : upstreamStatus === 429 ? 'GATEWAY_RATE_LIMITED' :
    upstreamStatus === 404 ? 'GATEWAY_MODEL_UNAVAILABLE' :
    upstreamStatus === 401 || upstreamStatus === 403 ? 'GATEWAY_AUTH_FAILED' : upstreamStatus === 413 ? 'GATEWAY_INPUT_LIMIT' :
    upstreamStatus === 400 || upstreamStatus === 422 ? 'GATEWAY_REQUEST_REJECTED' : 'GATEWAY_UNAVAILABLE';
  console.warn('[Mimi Gateway] request failed', JSON.stringify({ upstreamStatus, providerCode, code }));
  const message = code === 'GATEWAY_CREDITS_OR_BUDGET' ? 'AI Gateway has no usable credits, the selected model requires paid credits, or the project spending budget is exhausted. No credits were purchased automatically.' :
    code === 'GATEWAY_RATE_LIMITED' ? 'AI Gateway rate limit reached. Try again later.' :
    code === 'GATEWAY_AUTH_FAILED' ? 'AI Gateway could not authenticate this deployment. Check its Vercel OIDC configuration.' :
    code === 'GATEWAY_MODEL_UNAVAILABLE' ? 'The selected model was not found by AI Gateway. Check the model catalog and access for this project.' :
    code === 'GATEWAY_INPUT_LIMIT' ? 'AI Gateway rejected the input size. No context was truncated.' :
    code === 'GATEWAY_REQUEST_REJECTED' ? 'AI Gateway rejected this request format or context. Check model input compatibility.' : 'AI Gateway is unavailable. Try again later.';
  return new GatewayManagedError(upstreamStatus === 429 ? 429 : 502, code, `${message} [upstream HTTP ${upstreamStatus}; ${providerCode}]`, [401, 402, 403, 404, 413, 429].includes(upstreamStatus));
}

export async function selectGatewayImageModel(credential: string, pro: boolean, fetchFn: typeof fetch = fetch): Promise<string> {
  const response = await fetchFn('https://ai-gateway.vercel.sh/v1/models', {
    headers: { Authorization: `Bearer ${credential}` }, signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw await gatewayFailure(response);
  const catalog = await response.json();
  const ids = new Set(Array.isArray(catalog?.data) ? catalog.data.map((item: any) => item.id) : []);
  // Never select an arbitrary catalog entry or silently downgrade Studio/Pro quality.
  const candidates = pro ? ['google/gemini-3-pro-image'] :
    ['google/gemini-nano-banana-2.1', GATEWAY_BASELINE_IMAGE_MODEL, 'google/gemini-2.5-flash-image'];
  const model = candidates.find(id => ids.has(id));
  if (!model) throw new GatewayManagedError(502, 'GATEWAY_IMAGE_MODEL_UNAVAILABLE',
    'No compatible Gemini image model is listed for this Gateway request. No substitute or placeholder was generated.');
  console.info(`[Mimi Gateway] selected image model=${model}`);
  return model;
}

export function createGatewayManagedClient(options: {
  getGemini: () => any; baseline: boolean; credential: string; preferGateway?: boolean; imageRoute?: boolean;
  fetchFn?: typeof fetch; isAborted?: () => boolean;
  onRouting?: (receipt: GatewayRoutingReceipt) => void;
}) {
  let useGateway = options.baseline || Boolean(options.preferGateway);
  let terminalError: GatewayManagedError | undefined;
  return { models: { generateContent: async (request: any) => {
    if (options.isAborted?.()) throw new GatewayManagedError(499, 'REQUEST_CANCELLED', 'Generation was cancelled.');
    // Keep premium's native request and multimodal/tool behavior untouched when healthy.
    if (!useGateway) {
      try { return await options.getGemini().models.generateContent(request); }
      catch (error) { if (!isGatewayBackupError(error)) throw error; useGateway = true; }
    }
    if (terminalError) throw terminalError;
    const imageOutput = Boolean(options.imageRoute && request.config?.imageConfig);
    const messageRequest = imageOutput ? { ...request, config: { ...request.config, imageConfig: undefined } } : request;
    const messages = gatewayMessages(messageRequest);
    if (!options.credential) throw new GatewayManagedError(503, 'GATEWAY_AUTH_MISSING', 'No Gateway credential is available for this deployment. No alternative provider was used.');
    const model = imageOutput
      ? await selectGatewayImageModel(options.credential, request.model === 'gemini-3-pro-image', options.fetchFn || fetch)
      : options.baseline ? GATEWAY_BASELINE_MODEL : `google/${request.model}`;
    if (!['google/gemini-3.8-flash', 'google/gemini-3.1-flash-lite', 'google/gemini-4-hydrogen', 'google/gemini-4-argon', 'google/gemini-3-pro-image', 'google/gemini-nano-banana-2.1', 'google/gemini-2.5-flash-image', GATEWAY_BASELINE_IMAGE_MODEL].includes(model)) {
      throw new GatewayManagedError(422, 'GATEWAY_MODEL_UNSUPPORTED', 'This direct Gemini model has no configured Gateway mapping.');
    }
    const config = request.config || {};
    const thinkingLevel = String(config.thinkingConfig?.thinkingLevel || 'low').toLowerCase();
    const providerThinking = imageOutput ? { imageConfig: { ...config.imageConfig } } : { thinkingConfig: { thinkingLevel } };
    const payload: any = { model, messages, max_tokens: config.maxOutputTokens || 16384,
      providerOptions: { google: providerThinking, vertex: providerThinking } };
    if (imageOutput) payload.modalities = ['text', 'image'];
    if (typeof config.temperature === 'number') payload.temperature = config.temperature;
    if (config.responseMimeType === 'application/json') payload.response_format = config.responseSchema
      ? { type: 'json_schema', json_schema: { name: 'mimi_content', schema: gatewayJsonSchema(config.responseSchema), strict: false } }
      : { type: 'json_object' };
    // Full prompt and all supported media are forwarded. No arbitrary byte guard or truncation.
    let response: Response;
    try {
      response = await (options.fetchFn || fetch)('https://ai-gateway.vercel.sh/v1/chat/completions', {
        method: 'POST', headers: { Authorization: `Bearer ${options.credential}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(55_000),
      });
    } catch {
      terminalError = new GatewayManagedError(503, 'GATEWAY_UNAVAILABLE', 'AI Gateway did not respond in time. No alternative paid request was started.');
      throw terminalError;
    }
    if (!response.ok) { terminalError = await gatewayFailure(response); throw terminalError; }
    let data: any;
    try { data = await response.json(); } catch { throw new GatewayManagedError(502, 'GATEWAY_INVALID_OUTPUT', 'AI Gateway returned an invalid response.'); }
    const choice = data?.choices?.[0]; const text = choice?.message?.content;
    if (imageOutput) {
      const url = choice?.message?.images?.[0]?.image_url?.url;
      const image = typeof url === 'string' ? url.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/) : null;
      if (choice?.message?.refusal || choice?.finish_reason !== 'stop' || !image) {
        throw new GatewayManagedError(502, 'GATEWAY_IMAGE_MISSING', 'The Gateway image model did not return a complete inline image. No placeholder was substituted.');
      }
      const receipt: GatewayRoutingReceipt = { provider: 'vercel-ai-gateway', model, fallback: !options.baseline && !options.preferGateway,
        reason: options.baseline ? 'baseline' : options.preferGateway ? 'paid_gateway_primary' : 'gemini_unavailable', modality: 'image' };
      options.onRouting?.(receipt);
      console.info(`[Mimi Gateway] model=${model} route=${receipt.reason} modality=image`);
      return { mimiRouting: receipt, text: typeof text === 'string' ? text : '',
        usageMetadata: { promptTokenCount: data.usage?.prompt_tokens || 0, candidatesTokenCount: data.usage?.completion_tokens || 0,
          totalTokenCount: data.usage?.total_tokens || 0 },
        candidates: [{ content: { role: 'model', parts: [{ inlineData: { mimeType: image[1], data: image[2] } }] } }] };
    }

    if (choice?.message?.refusal || choice?.finish_reason !== 'stop' || typeof text !== 'string' || !text.trim()) {
      throw new GatewayManagedError(502, 'GATEWAY_INVALID_OUTPUT', 'AI Gateway did not return a complete answer.');
    }
    if (config.responseMimeType === 'application/json') {
      try { if (!matchesGatewaySchema(JSON.parse(text), config.responseSchema)) throw new Error('schema'); }
      catch { throw new GatewayManagedError(502, 'GATEWAY_INVALID_OUTPUT', 'AI Gateway did not return the required structured content.'); }
    }
    const receipt: GatewayRoutingReceipt = { provider: 'vercel-ai-gateway', model, fallback: !options.baseline && !options.preferGateway, reason: options.baseline ? 'baseline' : options.preferGateway ? 'paid_gateway_primary' : 'gemini_unavailable' };
    options.onRouting?.(receipt);
    console.info(`[Mimi Gateway] model=${model} route=${receipt.reason}`);
    return { text, mimiRouting: receipt, usageMetadata: { promptTokenCount: data.usage?.prompt_tokens || 0,
      candidatesTokenCount: data.usage?.completion_tokens || 0, totalTokenCount: data.usage?.total_tokens || 0 },
      candidates: [{ content: { role: 'model', parts: [{ text }] } }] };
  } } };
}

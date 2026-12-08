// Server-only managed text routing. This module never accepts a client API key.
export const GROQ_TEXT_MODEL = 'groq/openai/gpt-oss-20b';
export const GROQ_TEXT_ENDPOINTS = new Set([
  '/api/gemini/zine', '/api/gemini/chat', '/api/gemini/fast-spark',
]);

export class GroqTextError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

// Only fixed classifications and tightly constrained request identifiers leave this module.
export async function classifyGroqFailure(response: Response) {
  const status = response.status;
  let providerCode = 'unknown';
  const allowedCodes = new Set([
    'invalid_api_key', 'model_not_found', 'model_decommissioned', 'model_permission_blocked',
    'rate_limit_exceeded', 'json_validate_failed', 'context_length_exceeded',
    'invalid_request_error', 'insufficient_quota', 'insufficient_balance',
  ]);
  try {
    const body = await response.json();
    const candidate = body?.error?.code || body?.error?.type;
    if (allowedCodes.has(candidate)) providerCode = candidate;
  } catch { /* Non-JSON errors are classified by status only. Never log raw content. */ }
  const rawRequestId = response.headers.get('x-request-id') || '';
  const requestId = /^req_[a-zA-Z0-9_-]{1,100}$/.test(rawRequestId) ? rawRequestId : undefined;
  const code = status === 401 ? 'GROQ_AUTH_FAILED' : status === 403 ? 'GROQ_ACCESS_DENIED' :
    status === 429 ? 'GROQ_RATE_LIMITED' : status === 402 ? 'GROQ_BILLING_REQUIRED' :
    status === 413 && providerCode === 'rate_limit_exceeded' ? 'GROQ_TOKEN_LIMIT' :
    status === 413 ? 'GROQ_REQUEST_TOO_LARGE' : status === 404 ? 'GROQ_MODEL_UNAVAILABLE' :
    status === 400 || status === 422 ? 'GROQ_REQUEST_REJECTED' : 'GROQ_UNAVAILABLE';
  const detail = code === 'GROQ_AUTH_FAILED' ? 'Groq rejected the API key. Check GROQ_API_KEY in the deployment environment.' :
    code === 'GROQ_ACCESS_DENIED' ? 'Groq denied access. Check the account and model permissions.' :
    code === 'GROQ_RATE_LIMITED' ? 'The Groq text allowance is temporarily exhausted. Try again later; no additional paid fallback was started.' :
    code === 'GROQ_BILLING_REQUIRED' ? 'Groq requires account billing attention. No credits were purchased or paid fallback started.' :
    code === 'GROQ_TOKEN_LIMIT' ? 'This request exceeds the Groq account token allowance. Reduce selected context or use Gemini when credits are available.' :
    code === 'GROQ_REQUEST_TOO_LARGE' ? 'The text request exceeds Groq’s size limit. Reduce the supplied context.' :
    code === 'GROQ_MODEL_UNAVAILABLE' ? 'The configured Groq model is unavailable for this account.' :
    code === 'GROQ_REQUEST_REJECTED' ? 'Groq rejected the text request format or content constraints.' :
    'Groq text generation is unavailable. Try again later.';
  console.warn('[Mimi Text] Groq request failed', JSON.stringify({ provider: 'groq', model: GROQ_TEXT_MODEL,
    upstreamStatus: status, providerCode, requestId, code }));
  // Authentication is server configuration, not the signed-in user's application login.
  const httpStatus = status === 429 ? 429 : 502;
  return new GroqTextError(httpStatus, code, `${detail} [${code}; upstream HTTP ${status}; ${providerCode}]`);
}

export function isTextBackupError(error: any): boolean {
  const status = Number(error?.status || error?.code || error?.error?.code);
  // Never route safety refusals, invalid requests, or invalid credentials to a second provider.
  return [402, 408, 429, 500, 502, 503, 504].includes(status) ||
    ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN'].includes(error?.code) ||
    error?.name === 'TimeoutError' || (error instanceof TypeError && /fetch failed/i.test(error.message));
}

function textContent(value: any): string {
  if (typeof value === 'string') return value;
  const parts = Array.isArray(value) ? value : value?.parts;
  if (!Array.isArray(parts)) throw new GroqTextError(422, 'GROQ_TEXT_ONLY', 'This backup supports text only. Keep Gemini available for media and tools.');
  return parts.map((part: any) => {
    if (typeof part === 'string') return part;
    if (typeof part?.text !== 'string' || Object.keys(part).some(k => k !== 'text')) {
      throw new GroqTextError(422, 'GROQ_TEXT_ONLY', 'This backup supports text only. Media inputs were not sent to Groq.');
    }
    return part.text;
  }).join('\n');
}

export function toGroqMessages(request: any) {
  const config = request.config || {};
  if (config.tools?.length || config.imageConfig || config.speechConfig || config.cachedContent ||
      config.responseModalities?.some((m: string) => m !== 'TEXT')) {
    throw new GroqTextError(422, 'GROQ_TEXT_ONLY', 'Gemini tools, cached context, and non-text output are not supported by the text backup.');
  }
  const messages: Array<{ role: string; content: string }> = [];
  if (config.systemInstruction) messages.push({ role: 'system', content: textContent(config.systemInstruction) });
  const contents = request.contents;
  if (typeof contents === 'string') messages.push({ role: 'user', content: contents });
  else for (const content of Array.isArray(contents) ? contents : [contents]) {
    messages.push({ role: content?.role === 'model' ? 'assistant' : 'user', content: textContent(content) });
  }
  return messages;
}

// Gemini's schema uses uppercase type names. Preserve optional fields and validate locally;
// Groq best-effort schema mode does not guarantee all required fields are present.
export function toJsonSchema(schema: any): any {
  if (!schema || typeof schema !== 'object') return schema;
  const result: any = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === 'type') result.type = String(value).toLowerCase();
    else if (key === 'properties') result.properties = Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, toJsonSchema(v)]));
    else if (key === 'items') result.items = toJsonSchema(value);
    else if (['required', 'enum', 'description', 'minimum', 'maximum', 'minItems', 'maxItems'].includes(key)) result[key] = value;
  }
  return result;
}

export function matchesTextSchema(value: any, schema: any): boolean {
  if (!schema) return true;
  const type = String(schema.type || '').toLowerCase();
  if (type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    if ((schema.required || []).some((key: string) => !(key in value))) return false;
    return Object.entries(schema.properties || {}).every(([key, child]) => !(key in value) || matchesTextSchema(value[key], child));
  }
  if (type === 'array') return Array.isArray(value) && value.every(item => matchesTextSchema(item, schema.items)) &&
    (schema.minItems === undefined || value.length >= schema.minItems) &&
    (schema.maxItems === undefined || value.length <= schema.maxItems);
  if (type === 'string' && typeof value !== 'string') return false;
  if (type === 'boolean' && typeof value !== 'boolean') return false;
  if (['number', 'integer'].includes(type) && (typeof value !== 'number' || !Number.isFinite(value))) return false;
  if (type === 'integer' && !Number.isInteger(value)) return false;
  if (schema.enum && !schema.enum.includes(value)) return false;
  return (schema.minimum === undefined || value >= schema.minimum) && (schema.maximum === undefined || value <= schema.maximum);
}

export interface TextRoutingReceipt {
  provider: 'groq';
  model: string;
  fallback: boolean;
  reason: 'baseline' | 'gemini_unavailable';
  edition?: 'compact';
}

export function createManagedTextClient(options: {
  getGemini: () => any;
  baseline: boolean;
  apiKey: string;
  fetchFn?: typeof fetch;
  isAborted?: () => boolean;
  onRouting?: (receipt: TextRoutingReceipt) => void;
}) {
  let useBackup = options.baseline;
  let terminalGroqError: GroqTextError | undefined;
  const fetchFn = options.fetchFn || fetch;
  return { models: { generateContent: async (request: any) => {
    if (options.isAborted?.()) throw new GroqTextError(499, 'REQUEST_CANCELLED', 'Generation was cancelled.');
    // Validate *before* sending anything to Groq. Premium incompatible requests retain Gemini.
    const { mimiGroqRequest, ...originalFields } = request;
    const geminiRequest = mimiGroqRequest ? originalFields : request;
    const groqRequest = mimiGroqRequest || geminiRequest;
    let messages;
    try {
      // Do not let an alternate text prompt conceal unsupported original media/tools.
      toGroqMessages(geminiRequest);
      messages = toGroqMessages(groqRequest);
    }
    catch (error) {
      if (options.baseline) throw error;
      return options.getGemini().models.generateContent(geminiRequest);
    }
    if (!useBackup) {
      try { return await options.getGemini().models.generateContent(geminiRequest); }
      catch (error) {
        if (!isTextBackupError(error)) throw error;
        useBackup = true; // Per-request only: do not change another account's Gemini preference.
      }
    }
    if (terminalGroqError) throw terminalGroqError;
    if (options.isAborted?.()) throw new GroqTextError(499, 'REQUEST_CANCELLED', 'Generation was cancelled.');
    const config = groqRequest.config || {};
    const payload: any = {
      model: GROQ_TEXT_MODEL.slice('groq/'.length), messages,
      max_completion_tokens: Math.min(Number(config.maxOutputTokens) || 4096, 8192),
      reasoning_effort: 'low', include_reasoning: false,
    };
    if (config.responseMimeType === 'application/json') {
      payload.messages = [{ role: 'system', content: 'Return only the requested JSON object. Do not invent verified citations.' }, ...messages];
      payload.response_format = config.responseSchema
        ? { type: 'json_schema', json_schema: { name: 'mimi_text', strict: false, schema: toJsonSchema(config.responseSchema) } }
        : { type: 'json_object' };
    }
    assertGroqRequestBudget(payload);
    let response: Response;
    try {
      response = await fetchFn('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST', headers: { Authorization: `Bearer ${options.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(25_000),
      });
    } catch {
      terminalGroqError = new GroqTextError(503, 'GROQ_UNAVAILABLE', 'The baseline text provider is unavailable. Try again later; no paid fallback was started.');
      throw terminalGroqError;
    }
    if (!response.ok) {
      terminalGroqError = await classifyGroqFailure(response);
      throw terminalGroqError;
    }
    let data: any;
    try { data = await response.json(); } catch { throw new GroqTextError(502, 'GROQ_INVALID_OUTPUT', 'The text provider returned an invalid response.'); }
    const choice = data?.choices?.[0];
    const text = choice?.message?.content;
    if (choice?.message?.refusal || choice?.finish_reason !== 'stop' || typeof text !== 'string' || !text.trim()) {
      throw new GroqTextError(502, 'GROQ_INVALID_OUTPUT', 'The text provider did not return a complete answer.');
    }
    if (config.responseMimeType === 'application/json') {
      try {
        if (!matchesTextSchema(JSON.parse(text), config.responseSchema)) throw new Error('schema');
      } catch { throw new GroqTextError(502, 'GROQ_INVALID_OUTPUT', 'The text provider did not return the required structured content.'); }
    }
    const receipt: TextRoutingReceipt = { provider: 'groq', model: GROQ_TEXT_MODEL, fallback: !options.baseline,
      reason: options.baseline ? 'baseline' : 'gemini_unavailable',
      ...(mimiGroqRequest ? { edition: 'compact' as const } : {}) };
    options.onRouting?.(receipt);
    console.info(`[Mimi Text] provider=groq model=${GROQ_TEXT_MODEL} route=${receipt.reason}`);
    return {
      text, mimiRouting: receipt,
      usageMetadata: { promptTokenCount: data.usage?.prompt_tokens || 0, candidatesTokenCount: data.usage?.completion_tokens || 0,
        totalTokenCount: data.usage?.total_tokens || 0 },
      candidates: [{ content: { role: 'model', parts: [{ text }] } }],
    };
  } } };
}

export function assertGroqRequestBudget(payload: unknown) {
  // Conservative UTF-8 guard, not a tokenizer or a promise about an account's quota.
  // Never slice prompts, strip attachments or silently omit user constraints to fit.
  if (Buffer.byteLength(JSON.stringify(payload), 'utf8') > 10_000) {
    throw new GroqTextError(422, 'GROQ_CONTEXT_TOO_LARGE',
      'This context is too large for the compact Groq text route. Shorten the inquiry or reduce selected context, or restore Gemini credits. Nothing was silently removed.');
  }
}

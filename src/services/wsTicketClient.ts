import { getAuthenticatedBearerHeaders } from './commerceClient';
import { readIsolatedGeminiByokKey } from './geminiService';

export type ClientWsTargetPath = '/live' | '/live-translate';

export interface RequestWsTicketResult {
  ticket: string;
  targetPath: ClientWsTargetPath;
  expiresAt: string;
  ttlSeconds: number;
}

/**
 * Requests a short-lived, single-use, server-issued WebSocket ticket over HTTPS.
 * Authentication tokens and BYOK keys are sent exclusively via request headers,
 * never appended to WebSocket URL query strings.
 */
export async function requestRealtimeWsTicket(params: {
  targetPath: ClientWsTargetPath;
  targetLang?: string;
}): Promise<RequestWsTicketResult> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders) {
    throw new Error('Sign in with a verified cloud account before starting a live audio session.');
  }

  const byok = readIsolatedGeminiByokKey();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...authHeaders,
  };
  if (byok) {
    headers['x-gemini-api-key'] = byok;
    headers['x-mimi-funding-mode'] = 'byok';
  }

  const response = await fetch('/api/realtime/ws-ticket', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      targetPath: params.targetPath,
      ...(params.targetLang ? { targetLang: params.targetLang } : {}),
    }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ticket) {
    throw new Error(
      payload?.error ||
        `Unable to authorize live audio session (HTTP ${response.status}).`
    );
  }

  return payload as RequestWsTicketResult;
}
